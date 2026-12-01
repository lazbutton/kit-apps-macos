"use strict";
/*
 * {{NOM}} — processus principal Electron.
 *
 * - Réglages dans userData/reglages.json (droits 600) ; un secret (clé d'API…) y est chiffré par
 *   safeStorage (trousseau macOS) et ne repart jamais vers l'interface, seulement masqué.
 * - Chaque canal se déclare avec gerer() : réponse { ok: true, … } ou { ok: false, erreur }.
 * - Mode capture pour vérifier l'interface : NOM_CAPTURE=chemin.png (voir README).
 */
const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, shell, safeStorage } = require("electron");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");

const NOM = "{{NOM}}";
const DEFAUTS = { exemple_interrupteur: true, exemple_choix: "un" };
const CLES_REGLAGES = Object.keys(DEFAUTS);

app.setName(NOM);
nativeTheme.themeSource = "dark";

let fenetre = null;

// ------------------------------------------------------------------ réglages et secret

const fichierReglages = () => path.join(app.getPath("userData"), "reglages.json");

function lireReglages() {
  try {
    return { ...DEFAUTS, ...JSON.parse(fs.readFileSync(fichierReglages(), "utf8")) };
  } catch {
    return { ...DEFAUTS };
  }
}

function ecrireReglages(r) {
  fs.mkdirSync(path.dirname(fichierReglages()), { recursive: true });
  fs.writeFileSync(fichierReglages(), JSON.stringify(r, null, 2) + "\n", { mode: 0o600 });
}

async function lireSecret(r = lireReglages()) {
  if (!r.secret_chiffre) return null;
  try {
    return (await safeStorage.decryptStringAsync(Buffer.from(r.secret_chiffre, "base64"))).result;
  } catch {
    return null;
  }
}

const masquer = (c) => (!c ? "" : c.length > 12 ? `${c.slice(0, 7)}…${c.slice(-4)}` : "…");

async function reglagesPublics() {
  const r = lireReglages();
  const secret = await lireSecret(r);
  const { secret_chiffre: _, ...publics } = r;
  return { ...publics, secret_present: !!secret, secret_masque: masquer(secret) };
}

// ------------------------------------------------------------------ canaux

function gerer(canal, fn) {
  ipcMain.handle(canal, async (evt, ...args) => {
    try {
      return { ok: true, ...((await fn(evt, ...args)) || {}) };
    } catch (e) {
      return { ok: false, erreur: String(e?.message || e) };
    }
  });
}

function enregistrerCanaux() {
  gerer("reglages:lire", async () => ({ reglages: await reglagesPublics() }));

  gerer("reglages:ecrire", async (_e, maj) => {
    const r = lireReglages();
    for (const k of CLES_REGLAGES) if (maj && k in maj) r[k] = maj[k];
    ecrireReglages(r);
    return { reglages: await reglagesPublics() };
  });

  gerer("secret:enregistrer", async (_e, saisie) => {
    const secret = String(saisie || "").trim();
    if (!secret) throw new Error("valeur vide");
    if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error("trousseau macOS indisponible");
    const r = lireReglages();
    r.secret_chiffre = (await safeStorage.encryptStringAsync(secret)).toString("base64");
    ecrireReglages(r);
    return { reglages: await reglagesPublics() };
  });

  gerer("secret:effacer", async () => {
    const r = lireReglages();
    delete r.secret_chiffre;
    ecrireReglages(r);
    return { reglages: await reglagesPublics() };
  });

  // Exemple de travail long : à remplacer par le vôtre (appel d'API avec lireSecret(), processus…)
  gerer("exemple:travailler", async (evt, d) => {
    for (let i = 1; i <= 10; i++) {
      await new Promise((r) => setTimeout(r, 120));
      if (!evt.sender.isDestroyed()) evt.sender.send("exemple:progres", { fraction: i / 10 });
    }
    return { message: `Terminé : « ${String(d?.texte || "").slice(0, 60)} »` };
  });

  gerer("lien:ouvrir", (_e, url) => {
    if (/^https:\/\//.test(String(url))) shell.openExternal(url);
  });

  gerer("dialogue:choisir", async (_e, type) => {
    const res = await dialog.showOpenDialog(fenetre, { properties: [type === "dossier" ? "openDirectory" : "openFile"] });
    return { chemin: res.canceled ? null : res.filePaths[0] };
  });

  // net.fetch (réseau de Chromium) pour vos appels HTTP depuis le processus principal
  void net;
}

// ------------------------------------------------------------------ fenêtre et menus

function menus() {
  const action = (nom) => () => fenetre?.webContents.send("menu", nom);
  const sep = { type: "separator" };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: NOM,
      submenu: [
        { role: "about", label: `À propos de ${NOM}` }, sep,
        { label: "Réglages…", accelerator: "CmdOrCtrl+,", click: action("reglages") }, sep,
        { role: "hide", label: `Masquer ${NOM}` }, { role: "hideOthers", label: "Masquer les autres" },
        { role: "unhide", label: "Tout afficher" }, sep,
        { role: "quit", label: `Quitter ${NOM}` },
      ],
    },
    {
      label: "Fichier",
      submenu: [{ label: "Nouveau", accelerator: "CmdOrCtrl+N", click: action("nouveau") }, sep,
        { role: "close", label: "Fermer la fenêtre" }],
    },
    {
      label: "Édition",
      submenu: [
        { role: "undo", label: "Annuler" }, { role: "redo", label: "Rétablir" }, sep,
        { role: "cut", label: "Couper" }, { role: "copy", label: "Copier" }, { role: "paste", label: "Coller" },
        { role: "selectAll", label: "Tout sélectionner" },
      ],
    },
    {
      label: "Présentation",
      submenu: [
        { role: "reload", label: "Recharger l'interface", accelerator: "CmdOrCtrl+Alt+R" },
        { role: "toggleDevTools", label: "Outils de développement", accelerator: "CmdOrCtrl+Alt+I" }, sep,
        { role: "togglefullscreen", label: "Plein écran" },
      ],
    },
    { role: "windowMenu", label: "Fenêtre" },
  ]));
}

function creerFenetre() {
  const capture = process.env.NOM_CAPTURE;
  fenetre = new BrowserWindow({
    width: 1280, height: 820, minWidth: 960, minHeight: 640, show: false,
    backgroundColor: "#161616", title: NOM,
    titleBarStyle: "hiddenInset", trafficLightPosition: { x: 18, y: 18 },
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false,
    },
  });
  fenetre.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  fenetre.webContents.on("will-navigate", (e) => e.preventDefault());
  if (!capture) fenetre.once("ready-to-show", () => fenetre.show());
  fenetre.loadFile(path.join(__dirname, "renderer", "index.html"));
  if (capture) {
    const attente = Number(process.env.NOM_CAPTURE_ATTENTE || 2000);
    const script = process.env.NOM_CAPTURE_SCRIPT;
    fenetre.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        if (script) await fenetre.webContents.executeJavaScript(script).catch(() => {});
        setTimeout(async () => {
          await fsp.writeFile(capture, (await fenetre.webContents.capturePage()).toPNG());
          app.quit();
        }, attente);
      }, script ? 800 : 0);
    });
  }
}

app.whenReady().then(() => {
  const icone = path.join(__dirname, "icone", "icone.png");
  if (app.dock && !app.isPackaged && fs.existsSync(icone)) app.dock.setIcon(icone);
  menus();
  enregistrerCanaux();
  creerFenetre();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) creerFenetre();
  });
});

app.on("window-all-closed", () => app.quit());
