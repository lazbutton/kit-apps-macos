/**
 * Journal de l'app : ~/Library/Logs/<Nom>/journal.log (menu Aide › Afficher le journal).
 * Une ligne par événement, horodatée. Ne jamais y écrire de secret.
 */
import fs from "node:fs";
import path from "node:path";

type NiveauJournal = "info" | "attention" | "erreur";

let flux: fs.WriteStream | null = null;
let fichier: string | null = null;
let console_ = false;

export function initialiserJournal(dossier: string, options: { console?: boolean } = {}): string {
  fs.mkdirSync(dossier, { recursive: true });
  fichier = path.join(dossier, "journal.log");
  try {
    if (fs.statSync(fichier).size > 5_000_000) fs.renameSync(fichier, `${fichier}.1`);
  } catch {
    // premier lancement : pas encore de journal
  }
  flux?.end();
  flux = fs.createWriteStream(fichier, { flags: "a" });
  flux.on("error", () => {
    flux = null;
  });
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
  flux?.write(`${ligne}\n`);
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
