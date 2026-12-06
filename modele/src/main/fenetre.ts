/**
 * Fenêtre principale : barre de titre intégrée (feux tricolores), thème sombre, sécurité stricte
 * (contextIsolation, sandbox, sans Node, interface servie par app://interface/ et non en file://), position
 * mémorisée, et mode capture pour vérifier l'interface.
 */
import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow, screen, shell } from "electron";
import { URL_INTERFACE } from "./adresse-interface";
import type { MagasinEtat } from "./etat";
import { journal } from "./journal";

export interface OptionsFenetre {
  etat: MagasinEtat;
  /** Mode capture (npm run capture) : fenêtre cachée, image PNG écrite puis sortie. */
  capture?: { sortie: string; script?: string; attente: number; largeur: number; hauteur: number };
  /** Paramètres passés à l'interface dans l'URL (?vue=catalogue). */
  requete?: Record<string, string>;
}

/** Taille par défaut et minimale : à adapter à l'app (une petite fenêtre d'outil, un grand espace de travail…). */
const TAILLE = { largeur: 1240, hauteur: 780, minLargeur: 820, minHauteur: 560 };

interface Bornes {
  x?: number;
  y?: number;
  largeur: number;
  hauteur: number;
  maximisee?: boolean;
}

function positionValide(f: Bornes): boolean {
  if (f.x === undefined || f.y === undefined) return false;
  const zone = screen.getDisplayMatching({ x: f.x, y: f.y, width: f.largeur, height: f.hauteur }).workArea;
  return f.x >= zone.x - 40 && f.y >= zone.y - 40 && f.x + 80 <= zone.x + zone.width && f.y + 80 <= zone.y + zone.height;
}

export function creerFenetre(options: OptionsFenetre): BrowserWindow {
  const { etat, capture } = options;
  const memo = capture ? undefined : etat.lire<Bornes>("fenetre");
  const largeur = capture?.largeur ?? Math.max(TAILLE.minLargeur, memo?.largeur ?? TAILLE.largeur);
  const hauteur = capture?.hauteur ?? Math.max(TAILLE.minHauteur, memo?.hauteur ?? TAILLE.hauteur);

  const fenetre = new BrowserWindow({
    width: largeur,
    height: hauteur,
    ...(memo && positionValide(memo) ? { x: memo.x, y: memo.y } : {}),
    minWidth: TAILLE.minLargeur,
    minHeight: TAILLE.minHauteur,
    show: false,
    backgroundColor: "#080808",
    title: app.getName(),
    titleBarStyle: "hiddenInset",
    // centrés dans la bande de --h-entete (60 px) : 30 − 8, les boutons des feux mesurant 16 px de haut
    trafficLightPosition: { x: 18, y: 22 },
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Aucune navigation ni nouvelle fenêtre : les liens https s'ouvrent dans le navigateur.
  fenetre.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  fenetre.webContents.on("will-navigate", (e) => e.preventDefault());

  if (!capture) {
    if (memo?.maximisee) fenetre.maximize();
    fenetre.once("ready-to-show", () => fenetre.show());
    const memoriser = () => {
      if (fenetre.isDestroyed() || fenetre.isMinimized() || fenetre.isFullScreen()) return;
      const b = fenetre.getNormalBounds();
      etat.ecrire("fenetre", { x: b.x, y: b.y, largeur: b.width, hauteur: b.height, maximisee: fenetre.isMaximized() } satisfies Bornes);
    };
    fenetre.on("resize", memoriser);
    fenetre.on("move", memoriser);
  }

  // l'interface construite, par app://interface/ (protocoles.ts) qui ne sert que son dossier (en file://, elle
  // pourrait lire tout le disque) ; en npm run dev, le serveur de développement
  const requete = new URLSearchParams(options.requete).toString();
  const dev = process.env.ELECTRON_RENDERER_URL;
  const adresse = !app.isPackaged && dev ? dev : URL_INTERFACE;
  void fenetre.loadURL(requete ? `${adresse}?${requete}` : adresse);

  if (capture) {
    fenetre.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        try {
          if (capture.script) await fenetre.webContents.executeJavaScript(capture.script);
        } catch (e) {
          journal.erreur("script de capture", e);
        }
        setTimeout(async () => {
          const image = await fenetre.webContents.capturePage();
          fs.writeFileSync(capture.sortie, image.toPNG());
          console.log(`Capture : ${capture.sortie} (${image.getSize().width} × ${image.getSize().height})`);
          // sortie normale : les services se ferment (processus de traitement arrêtés, file enregistrée)
          app.quit();
        }, capture.attente);
      }, 700);
    });
  }
  return fenetre;
}
