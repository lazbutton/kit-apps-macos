/**
 * Journal de l'app : ~/Library/Logs/<Nom>/journal.log (« <Nom> (dev) » depuis le projet ; menu Aide › Afficher
 * le journal).
 * Une ligne par événement, horodatée. Ne jamais y écrire de secret. Au-delà de 5 Mo, le fichier devient
 * journal.log.1 (l'ancien est remplacé), au lancement comme en cours de route (app ouverte des mois).
 */
import fs from "node:fs";
import path from "node:path";

type NiveauJournal = "info" | "attention" | "erreur";

let fd: number | null = null;
let fichier: string | null = null;
let console_ = false;
let taille = 0;
let tailleMax = 5_000_000;

/** Ouvre le journal en ajout, après l'avoir fait tourner s'il est trop gros. */
function ouvrir(): void {
  if (!fichier) return;
  try {
    if (fs.statSync(fichier).size > tailleMax) fs.renameSync(fichier, `${fichier}.1`);
  } catch {
    // premier lancement : pas encore de journal
  }
  try {
    fd = fs.openSync(fichier, "a");
    taille = fs.fstatSync(fd).size;
  } catch {
    fd = null; // journal inaccessible : l'app continue sans
  }
}

function fermer(): void {
  if (fd === null) return;
  try {
    fs.closeSync(fd);
  } catch {
    // déjà fermé
  }
  fd = null;
}

export function initialiserJournal(dossier: string, options: { console?: boolean; tailleMax?: number } = {}): string {
  fs.mkdirSync(dossier, { recursive: true });
  fichier = path.join(dossier, "journal.log");
  tailleMax = options.tailleMax ?? 5_000_000;
  fermer();
  ouvrir();
  console_ = options.console ?? true;
  return fichier;
}

export const cheminJournal = (): string | null => fichier;

function formater(details: unknown): string {
  if (details instanceof Error) return details.stack ?? details.message;
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

function ecrire(niveau: NiveauJournal, message: string, details?: unknown): void {
  const ligne = `${new Date().toISOString()} ${niveau.padEnd(9)} ${message}${details === undefined ? "" : ` ${formater(details)}`}`;
  if (fd !== null) {
    try {
      // écriture immédiate : les dernières lignes avant un plantage sont celles qui comptent
      taille += fs.writeSync(fd, `${ligne}\n`);
      if (taille > tailleMax) {
        fermer();
        ouvrir();
      }
    } catch {
      // disque plein, journal supprimé : l'app continue sans journal plutôt que d'échouer
    }
  }
  if (console_) (niveau === "erreur" ? console.error : console.log)(ligne);
}

export const journal = {
  info: (message: string, details?: unknown) => ecrire("info", message, details),
  attention: (message: string, details?: unknown) => ecrire("attention", message, details),
  erreur: (message: string, details?: unknown) => ecrire("erreur", message, details),
};

/** Message d'erreur lisible, sans pile. */
export function messageErreur(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
