/**
 * Processus principal : cycle de vie de l'app, fenêtre, menus, fichiers ouverts depuis le Finder ou le
 * Dock, notifications, veille. La logique métier est dans services.ts (sans Electron) ; chaque traitement
 * tourne dans un processus isolé (travailleurs/).
 *
 * Solidité :
 *  - une exception imprévue dans le principal est consignée au journal sans fermer l'app ;
 *  - si l'interface plante, elle est rechargée ; la file, gardée par le principal, ne perd rien ;
 *  - fermeture : les travaux en cours sont arrêtés proprement et reprendront au prochain lancement ;
 *  - pendant un lot, le Mac ne se met pas en veille (réglage).
 *
 * Variables d'environnement (outils de développement) :
 *   KIT_CAPTURE=chemin.png  capture de la fenêtre puis sortie (données dans un dossier temporaire)
 *   KIT_CAPTURE_SCRIPT=js   script exécuté dans l'interface avant la capture
 *   KIT_CAPTURE_ATTENTE=ms  délai avant la capture (1200 par défaut)
 *   KIT_CAPTURE_TAILLE=LxH  taille de la fenêtre (1280x800 par défaut)
 *   KIT_VUE=catalogue       ouvre le catalogue des composants
 *   KIT_DEMO=1              ajoute des fichiers d'exemple à la file
 *   KIT_DONNEES=dossier     dossier de données imposé, gardé même pour une capture (essais d'arrêt
 *                           brutal et de reprise : voir AGENTS.md)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app, BrowserWindow, dialog, nativeTheme, powerMonitor, powerSaveBlocker, session } from "electron";
import { enregistrerCanaux } from "./canaux";
import { preparerDemo } from "./demo";
import { creerFenetre } from "./fenetre";
import { emettre, emettreTravail } from "./ipc";
import { initialiserJournal, journal } from "./journal";
import { installerMenus } from "./menus";
import { Secrets } from "./secrets";
import { creerServices, type Services } from "./services";
import { majDock, notifierFinDeLot } from "./systeme";
import { lanceurElectron } from "./travailleurs/lanceur";

const capture = process.env.KIT_CAPTURE;
const demo = process.env.KIT_DEMO === "1";
const donnees = process.env.KIT_DONNEES;

// Une capture ne touche ni aux réglages ni aux préréglages de l'utilisateur.
if (donnees) app.setPath("userData", path.resolve(donnees));
else if (capture) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "kit-capture-")));
nativeTheme.themeSource = "dark";

// Filet de sécurité : une erreur imprévue est consignée, l'app continue (la file est intacte).
process.on("uncaughtException", (e) => journal.erreur("exception non rattrapée dans le principal", e));
process.on("unhandledRejection", (e) => journal.erreur("promesse rejetée sans traitement dans le principal", e));

let fenetre: BrowserWindow | null = null;
let services: Services | null = null;
let interfacePrete = false;
let demoLancee = false;
let fermeture: "aucune" | "en-cours" | "terminee" = "aucune";
let arretSysteme = false;
let blocageVeille: number | null = null;
const rechargements: number[] = [];
const fichiersEnAttente: string[] = [];

function transmettreFichiers(chemins: string[]): void {
  if (!chemins.length) return;
  if (interfacePrete && fenetre && !fenetre.isDestroyed()) emettre("fichiers:ouverts", chemins);
  else fichiersEnAttente.push(...chemins);
}

const cheminsDeLigneDeCommande = (argv: string[]) =>
  argv.slice(1).filter((a) => !a.startsWith("-") && path.isAbsolute(a) && fs.existsSync(a) && !a.endsWith(".app"));

/** Empêche la mise en veille du Mac tant que des travaux attendent ou tournent (réglage). */
function majVeille(s: Services): void {
  const occupe = s.file.enCours() + (s.file.estEnPause() ? 0 : s.file.enAttente()) > 0;
  const voulu = occupe && s.reglages.lire().traitement.veille;
  if (voulu && blocageVeille === null) {
    blocageVeille = powerSaveBlocker.start("prevent-app-suspension");
    journal.info("mise en veille suspendue pendant le lot");
  } else if (!voulu && blocageVeille !== null) {
    powerSaveBlocker.stop(blocageVeille);
    blocageVeille = null;
  }
}

function ouvrirFenetre(s: Services): void {
  const [largeur, hauteur] = (process.env.KIT_CAPTURE_TAILLE ?? "1280x800").split("x").map(Number);
  const f = creerFenetre({
    etat: s.etat,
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
  // L'interface a planté : on la recharge (trois fois par minute au plus) ; la file n'a rien perdu.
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

async function lancerDemo(s: Services): Promise<void> {
  const { dossier, fichiers } = await preparerDemo();
  journal.info(`démonstration : ${dossier}`);
  for (const f of fichiers) {
    await s.ajouterFichiers([f.chemin], s.prereglages.lireOuPremier(f.prereglage).id, "manuel");
    if (f.disparait) await fs.promises.rm(f.chemin, { force: true });
  }
}

/** Demande avant de quitter si des fichiers sont en cours de traitement (pas lors d'un arrêt du Mac). */
async function confirmerFermeture(s: Services): Promise<boolean> {
  if (arretSysteme || capture || s.file.enCours() === 0) return true;
  const reprise = s.reglages.lire().avance.reprendre;
  const options = {
    type: "warning" as const,
    buttons: ["Quitter", "Annuler"],
    defaultId: 1,
    cancelId: 1,
    message: "Des fichiers sont en cours de traitement.",
    detail: reprise
      ? "Ils seront interrompus et reprendront au prochain lancement. Les fichiers déjà produits sont conservés."
      : "Ils seront interrompus (la reprise au lancement est désactivée dans les réglages). Les fichiers déjà produits sont conservés.",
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
    // pendant la fermeture, les processus de traitement sont arrêtés volontairement
    if (details.reason !== "clean-exit" && fermeture === "aucune") {
      journal.attention(`processus ${details.type} arrêté (${details.reason}, code ${details.exitCode})`);
    }
  });

  app.whenReady().then(async () => {
    initialiserJournal(capture || donnees ? path.join(app.getPath("userData"), "journal") : app.getPath("logs"), { console: !app.isPackaged });
    journal.info(`démarrage ${app.getName()} ${app.getVersion()} (Electron ${process.versions.electron}, macOS ${process.getSystemVersion()})`);

    // Aucune permission web (caméra, micro, notifications du navigateur…) : l'interface n'en a pas besoin.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, rappel) => rappel(false));
    powerMonitor.on("shutdown", () => {
      arretSysteme = true;
    });

    const icone = path.join(app.getAppPath(), "build", "icon.png");
    if (app.dock && !app.isPackaged && fs.existsSync(icone)) app.dock.setIcon(icone);

    let minuterieDock: NodeJS.Timeout | undefined;
    const majSysteme = () => {
      minuterieDock ??= setTimeout(() => {
        minuterieDock = undefined;
        if (!services) return;
        majDock(services.file.enAttente() + services.file.enCours(), services.file.avancementLot(), fenetre);
        majVeille(services);
      }, 200);
    };
    const s = creerServices(
      app.getPath("userData"),
      {
        surMaj: (t) => {
          emettreTravail(t);
          majSysteme();
        },
        surRetrait: (ids) => {
          emettre("travaux:retires", ids);
          majSysteme();
        },
        surEtatFile: (etat) => {
          emettre("file:etat", etat);
          majSysteme();
        },
        surFinDeLot: (bilan) => {
          emettre("lot:termine", bilan);
          if (s.reglages.lire().traitement.notifier) notifierFinDeLot(bilan, fenetre);
          majSysteme();
        },
        surSurveillance: (etat) => emettre("surveillance:etat", etat),
        surPrereglages: (liste) => emettre("prereglages:maj", liste),
        surReglages: (r) => {
          emettre("reglages:maj", r);
          majSysteme();
        },
      },
      { lanceur: lanceurElectron, persister: !capture || !!donnees, gardien: true },
    );
    services = s;

    enregistrerCanaux({
      services: s,
      secrets: new Secrets(path.join(app.getPath("userData"), "secrets.json")),
      fenetre: () => fenetre,
      demo,
      surPret: () => {
        interfacePrete = true;
        const chemins = fichiersEnAttente.splice(0);
        if (chemins.length) emettre("fichiers:ouverts", chemins);
        if (demo && !demoLancee) {
          demoLancee = true;
          void lancerDemo(s);
        }
      },
    });
    installerMenus({ dev: !app.isPackaged });

    ouvrirFenetre(s);
    transmettreFichiers(cheminsDeLigneDeCommande(process.argv));
    majSysteme();
    if (!capture) await s.reprendreSurveillance();
  });

  // Fermeture en deux temps : on retient la sortie, on arrête proprement (file gardée, temporaires
  // supprimés, surveillance mémorisée), puis on quitte vraiment.
  app.on("before-quit", (e) => {
    const s = services;
    if (fermeture === "terminee" || !s) return;
    e.preventDefault();
    if (fermeture === "en-cours") return;
    void (async () => {
      if (!(await confirmerFermeture(s))) return;
      fermeture = "en-cours";
      try {
        await s.fermer();
      } catch (err) {
        journal.erreur("fermeture", err);
      }
      if (blocageVeille !== null) powerSaveBlocker.stop(blocageVeille);
      journal.info("fermeture");
      fermeture = "terminee";
      app.quit();
    })();
  });

  app.on("activate", () => {
    if (!fenetre && services) ouvrirFenetre(services);
  });

  app.on("window-all-closed", () => app.quit());
}

// Une seule instance : un second lancement transmet ses fichiers à la première.
if (capture || app.requestSingleInstanceLock()) demarrer();
else app.quit();
