/**
 * Processus principal : cycle de vie de l'app, fenêtre, menus, fichiers ouverts depuis le Finder ou le
 * Dock, notifications. La logique métier est dans services.ts (sans Electron) et traitement/.
 *
 * Variables d'environnement (outils de développement) :
 *   KIT_CAPTURE=chemin.png  capture de la fenêtre puis sortie (données dans un dossier temporaire)
 *   KIT_CAPTURE_SCRIPT=js   script exécuté dans l'interface avant la capture
 *   KIT_CAPTURE_ATTENTE=ms  délai avant la capture (1200 par défaut)
 *   KIT_CAPTURE_TAILLE=LxH  taille de la fenêtre (1280x800 par défaut)
 *   KIT_VUE=catalogue       ouvre le catalogue des composants
 *   KIT_DEMO=1              ajoute des fichiers d'exemple à la file
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app, BrowserWindow, dialog, nativeTheme, session } from "electron";
import { enregistrerCanaux } from "./canaux";
import { preparerDemo } from "./demo";
import { creerFenetre } from "./fenetre";
import { emettre } from "./ipc";
import { initialiserJournal, journal } from "./journal";
import { installerMenus } from "./menus";
import { Secrets } from "./secrets";
import { creerServices, type Services } from "./services";
import { majDock, notifierFinDeLot } from "./systeme";

const capture = process.env.KIT_CAPTURE;
const demo = process.env.KIT_DEMO === "1";

// Une capture ne touche ni aux réglages ni aux préréglages de l'utilisateur.
if (capture) app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "kit-capture-")));
nativeTheme.themeSource = "dark";

let fenetre: BrowserWindow | null = null;
let services: Services | null = null;
let interfacePrete = false;
let quitterConfirme = false;
let demoLancee = false;
const fichiersEnAttente: string[] = [];

function transmettreFichiers(chemins: string[]): void {
  if (!chemins.length) return;
  if (interfacePrete && fenetre && !fenetre.isDestroyed()) emettre("fichiers:ouverts", chemins);
  else fichiersEnAttente.push(...chemins);
}

const cheminsDeLigneDeCommande = (argv: string[]) =>
  argv.slice(1).filter((a) => !a.startsWith("-") && path.isAbsolute(a) && fs.existsSync(a) && !a.endsWith(".app"));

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
  fenetre = f;
}

async function lancerDemo(s: Services): Promise<void> {
  const { dossier, fichiers } = await preparerDemo();
  journal.info(`démonstration : ${dossier}`);
  for (const f of fichiers) await s.ajouterFichiers([f.chemin], s.prereglages.lireOuPremier(f.prereglage).id, "manuel");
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

  app.whenReady().then(async () => {
    initialiserJournal(capture ? path.join(app.getPath("userData"), "journal") : app.getPath("logs"), { console: !app.isPackaged });
    journal.info(`démarrage ${app.getName()} ${app.getVersion()} (Electron ${process.versions.electron})`);

    // Aucune permission web (caméra, micro, notifications du navigateur…) : l'interface n'en a pas besoin.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, rappel) => rappel(false));

    const icone = path.join(app.getAppPath(), "build", "icon.png");
    if (app.dock && !app.isPackaged && fs.existsSync(icone)) app.dock.setIcon(icone);

    const dock = () => s && majDock(s.file.enAttente() + s.file.enCours(), s.file.avancementLot(), fenetre);
    const s = creerServices(app.getPath("userData"), {
      surMaj: (t) => {
        emettre("travaux:maj", t);
        dock();
      },
      surRetrait: (ids) => {
        emettre("travaux:retires", ids);
        dock();
      },
      surFinDeLot: (bilan) => {
        emettre("lot:termine", bilan);
        if (s.reglages.lire().traitement.notifier) notifierFinDeLot(bilan, fenetre);
        dock();
      },
      surSurveillance: (etat) => emettre("surveillance:etat", etat),
      surPrereglages: (liste) => emettre("prereglages:maj", liste),
      surReglages: (r) => emettre("reglages:maj", r),
    });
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
    if (!capture) await s.reprendreSurveillance();
  });

  // Quitter pendant un traitement : confirmation, puis annulation propre (fichiers temporaires supprimés).
  app.on("before-quit", (e) => {
    const s = services;
    if (!s || quitterConfirme || capture) return;
    const restants = s.file.enAttente() + s.file.enCours();
    if (!restants) return;
    e.preventDefault();
    void (async () => {
      const options = {
        type: "warning" as const,
        buttons: ["Quitter", "Annuler"],
        defaultId: 1,
        cancelId: 1,
        message: "Des fichiers sont en cours de traitement.",
        detail: "Les travaux en cours seront annulés ; les fichiers déjà produits sont conservés.",
      };
      const { response } = fenetre ? await dialog.showMessageBox(fenetre, options) : await dialog.showMessageBox(options);
      if (response !== 0) return;
      quitterConfirme = true;
      s.file.annulerTout();
      await Promise.race([s.file.attendreFin(), new Promise((r) => setTimeout(r, 3000))]);
      app.quit();
    })();
  });

  app.on("will-quit", () => {
    // La surveillance reprendra au prochain lancement : on ferme l'observateur sans effacer son état.
    services?.etat.enregistrer();
    services?.memoire.enregistrer();
    void services?.surveillance.liberer();
  });

  app.on("activate", () => {
    if (!fenetre && services) ouvrirFenetre(services);
  });

  app.on("window-all-closed", () => app.quit());
}

// Une seule instance : un second lancement transmet ses fichiers à la première.
if (capture || app.requestSingleInstanceLock()) demarrer();
else app.quit();
