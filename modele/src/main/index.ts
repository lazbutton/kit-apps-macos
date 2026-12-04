/**
 * Processus principal (cœur) : cycle de vie, fenêtre, menus, canaux du cœur, fichiers ouverts depuis le
 * Finder ou le Dock, veille, Dock, fermeture. L'app (src/app/main) s'y branche par creerApp : voir hote.ts.
 *
 * Solidité :
 *  - une exception imprévue dans le principal est consignée au journal sans fermer l'app ;
 *  - si l'interface plante, elle est rechargée (trois fois par minute au plus) ;
 *  - fermeture en deux temps : confirmation si l'app travaille (pas à l'extinction du Mac), puis
 *    crochets.fermer() pour tout arrêter et enregistrer proprement ;
 *  - tant que l'app le demande (activite().garderEveille), le Mac ne se met pas en veille.
 *
 * Variables d'environnement (outils de développement) :
 *   KIT_CAPTURE=chemin.png  capture de la fenêtre puis sortie (données dans un dossier temporaire)
 *   KIT_CAPTURE_SCRIPT=js   script exécuté dans l'interface avant la capture
 *   KIT_CAPTURE_ATTENTE=ms  délai avant la capture (1200 par défaut)
 *   KIT_CAPTURE_TAILLE=LxH  taille de la fenêtre (1280x800 par défaut)
 *   KIT_VUE=catalogue       ouvre le catalogue des composants et des briques
 *   KIT_DEMO=1              démonstration (l'app décide de ce qu'elle montre)
 *   KIT_DONNEES=dossier     dossier de données imposé, gardé même pour une capture (essais de reprise)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app, BrowserWindow, dialog, nativeTheme, powerMonitor, powerSaveBlocker, session } from "electron";
import { creerApp } from "@app/main";
import { brancherCanauxCoeur } from "./canaux";
import { texteDiagnostic } from "./diagnostic";
import { MagasinEtat } from "./etat";
import { creerFenetre } from "./fenetre";
import type { ContexteApp, CrochetsApp } from "./hote";
import { emettre, gerer } from "./ipc";
import { initialiserJournal, journal } from "./journal";
import { installerMenus } from "./menus";
import { MagasinReglages } from "./reglages";
import { majDock, notifier } from "./systeme";

const capture = process.env.KIT_CAPTURE;
const demo = process.env.KIT_DEMO === "1";
const donnees = process.env.KIT_DONNEES;

// Une capture ne touche ni aux réglages ni aux données de l'utilisateur.
if (donnees) app.setPath("userData", path.resolve(donnees));
else if (capture) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "kit-capture-")));
nativeTheme.themeSource = "dark";

// Filet de sécurité : une erreur imprévue est consignée, l'app continue.
process.on("uncaughtException", (e) => journal.erreur("exception non rattrapée dans le principal", e));
process.on("unhandledRejection", (e) => journal.erreur("promesse rejetée sans traitement dans le principal", e));

let fenetre: BrowserWindow | null = null;
let crochets: CrochetsApp = {};
let pret = false;
let interfacePrete = false;
let fermeture: "aucune" | "en-cours" | "terminee" = "aucune";
let arretSysteme = false;
let blocageVeille: number | null = null;
let etatApp: MagasinEtat | null = null;
const rechargements: number[] = [];
const fichiersEnAttente: string[] = [];

function transmettreFichiers(chemins: string[]): void {
  if (!chemins.length) return;
  if (interfacePrete && fenetre && !fenetre.isDestroyed()) emettre("fichiers:ouverts", chemins);
  else fichiersEnAttente.push(...chemins);
}

const cheminsDeLigneDeCommande = (argv: string[]) =>
  argv.slice(1).filter((a) => !a.startsWith("-") && path.isAbsolute(a) && fs.existsSync(a) && !a.endsWith(".app"));

/** Relit l'activité de l'app : pastille et barre du Dock, mise en veille empêchée ou non. */
let minuterieActivite: NodeJS.Timeout | undefined;
function signalerActivite(): void {
  minuterieActivite ??= setTimeout(() => {
    minuterieActivite = undefined;
    const a = crochets.activite?.();
    majDock(a?.pastille ?? "", a?.avancement ?? null, fenetre);
    const voulu = !!a?.garderEveille;
    if (voulu && blocageVeille === null) {
      blocageVeille = powerSaveBlocker.start("prevent-app-suspension");
      journal.info("mise en veille suspendue");
    } else if (!voulu && blocageVeille !== null) {
      powerSaveBlocker.stop(blocageVeille);
      blocageVeille = null;
    }
  }, 200);
}

function ouvrirFenetre(etat: MagasinEtat): void {
  const [largeur, hauteur] = (process.env.KIT_CAPTURE_TAILLE ?? "1280x800").split("x").map(Number);
  const f = creerFenetre({
    etat,
    capture: capture
      ? {
          sortie: path.resolve(capture),
          script: process.env.KIT_CAPTURE_SCRIPT,
          attente: Number(process.env.KIT_CAPTURE_ATTENTE ?? 1200),
          largeur: largeur || 1280,
          hauteur: hauteur || 800,
        }
      : undefined,
    requete: process.env.KIT_VUE ? { vue: process.env.KIT_VUE } : undefined,
  });
  f.on("closed", () => {
    fenetre = null;
    interfacePrete = false;
  });
  // Rechargement de l'interface : les fichiers ouverts attendent qu'elle soit de nouveau prête.
  f.webContents.on("did-start-loading", () => {
    interfacePrete = false;
  });
  // L'interface a planté : on la recharge (trois fois par minute au plus) ; le principal n'a rien perdu.
  f.webContents.on("render-process-gone", (_e, details) => {
    journal.erreur(`interface arrêtée (${details.reason}, code ${details.exitCode})`);
    if (details.reason === "clean-exit" || f.isDestroyed()) return;
    const maintenant = Date.now();
    rechargements.push(maintenant);
    while (rechargements.length && maintenant - rechargements[0] > 60_000) rechargements.shift();
    if (rechargements.length <= 3) setTimeout(() => !f.isDestroyed() && f.webContents.reload(), 500);
  });
  f.webContents.on("unresponsive", () => journal.attention("l'interface ne répond plus"));
  fenetre = f;
}

/** Demande avant de quitter si l'app travaille (jamais lors d'un arrêt du Mac ni d'une capture). */
async function confirmerFermeture(): Promise<boolean> {
  const enCours = crochets.activite?.().enCours ?? null;
  if (arretSysteme || capture || enCours === null) return true;
  const options = {
    type: "warning" as const,
    buttons: ["Quitter", "Annuler"],
    defaultId: 1,
    cancelId: 1,
    message: "L'app est en train de travailler.",
    detail: enCours,
  };
  const { response } = fenetre && !fenetre.isDestroyed() ? await dialog.showMessageBox(fenetre, options) : await dialog.showMessageBox(options);
  return response === 0;
}

function demarrer(): void {
  // Fichiers déposés sur l'icône du Dock ou ouverts avec l'app (peut arriver avant « ready »).
  app.on("open-file", (e, chemin) => {
    e.preventDefault();
    transmettreFichiers([chemin]);
  });
  app.on("second-instance", (_e, argv) => {
    if (fenetre) {
      if (fenetre.isMinimized()) fenetre.restore();
      fenetre.focus();
    }
    transmettreFichiers(cheminsDeLigneDeCommande(argv));
  });
  app.on("child-process-gone", (_e, details) => {
    // pendant la fermeture, les processus auxiliaires sont arrêtés volontairement
    if (details.reason !== "clean-exit" && fermeture === "aucune") {
      journal.attention(`processus ${details.type} arrêté (${details.reason}, code ${details.exitCode})`);
    }
  });

  app.whenReady().then(async () => {
    const userData = app.getPath("userData");
    initialiserJournal(capture || donnees ? path.join(userData, "journal") : app.getPath("logs"), { console: !app.isPackaged });
    journal.info(`démarrage ${app.getName()} ${app.getVersion()} (Electron ${process.versions.electron}, macOS ${process.getSystemVersion()})`);

    // Aucune permission web (caméra, micro, notifications du navigateur…) : à ouvrir au cas par cas.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, rappel) => rappel(false));
    powerMonitor.on("shutdown", () => {
      arretSysteme = true;
    });

    const icone = path.join(app.getAppPath(), "build", "icon.png");
    if (app.dock && !app.isPackaged && fs.existsSync(icone)) app.dock.setIcon(icone);

    const persister = !capture || !!donnees;
    const reglages = new MagasinReglages(persister ? path.join(userData, "reglages.json") : null);
    const etat = new MagasinEtat(persister ? path.join(userData, "etat.json") : null);
    etatApp = etat;
    reglages.surChangement((r) => emettre("reglages:maj", r));

    brancherCanauxCoeur({
      reglages,
      fenetre: () => fenetre,
      demo,
      surPret: () => {
        interfacePrete = true;
        const chemins = fichiersEnAttente.splice(0);
        if (chemins.length) emettre("fichiers:ouverts", chemins);
        if (!pret) {
          pret = true;
          crochets.surPret?.();
        }
      },
      diagnostic: () => texteDiagnostic(reglages, crochets.diagnostic),
      cheminConnu: (p) => crochets.cheminConnu?.(p) ?? true,
    });

    const contexte: ContexteApp = {
      donnees: userData,
      reglages,
      etat,
      gerer,
      emettre,
      fenetre: () => fenetre,
      signalerActivite,
      notifier: (titre, corps) => notifier(titre, corps, fenetre),
      persister,
      capture: !!capture,
      demo,
    };
    try {
      crochets = await creerApp(contexte);
    } catch (e) {
      journal.erreur("l'app n'a pas pu démarrer", e);
      dialog.showErrorBox("L'app n'a pas pu démarrer", e instanceof Error ? e.message : String(e));
    }
    installerMenus({ dev: !app.isPackaged, app: crochets.menus });

    ouvrirFenetre(etat);
    transmettreFichiers(cheminsDeLigneDeCommande(process.argv));
    signalerActivite();
  });

  // Fermeture en deux temps : on retient la sortie, l'app s'arrête proprement, puis on quitte vraiment.
  app.on("before-quit", (e) => {
    if (fermeture === "terminee") return;
    e.preventDefault();
    if (fermeture === "en-cours") return;
    void (async () => {
      if (!(await confirmerFermeture())) return;
      fermeture = "en-cours";
      try {
        await crochets.fermer?.();
      } catch (err) {
        journal.erreur("fermeture", err);
      }
      etatApp?.enregistrer();
      if (blocageVeille !== null) powerSaveBlocker.stop(blocageVeille);
      journal.info("fermeture");
      fermeture = "terminee";
      app.quit();
    })();
  });

  app.on("activate", () => {
    if (!fenetre && etatApp) ouvrirFenetre(etatApp);
  });

  app.on("window-all-closed", () => app.quit());
}

// Une seule instance : un second lancement transmet ses fichiers à la première.
if (capture || app.requestSingleInstanceLock()) demarrer();
else app.quit();
