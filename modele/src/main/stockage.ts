/**
 * Fichiers JSON de l'app (réglages, état, file de travaux…) : lecture tolérante, écriture atomique.
 * Un fichier n'est jamais à moitié écrit : on écrit un temporaire, on force son écriture sur le disque,
 * puis on le renomme. Un fichier illisible est mis de côté (.abime) plutôt qu'écrasé en silence.
 */
import fs from "node:fs";
import path from "node:path";
import { journal } from "./journal";

export function ecrireJson(fichier: string, donnees: unknown, mode = 0o600): void {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const temporaire = `${fichier}.${process.pid}.tmp`;
  const fd = fs.openSync(temporaire, "w", mode);
  try {
    fs.writeSync(fd, `${JSON.stringify(donnees, null, 2)}\n`);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(temporaire, fichier);
}

/** Contenu JSON d'un fichier, ou undefined s'il n'existe pas ou est illisible (copie gardée en .abime). */
export function lireJson(fichier: string): unknown {
  let texte: string;
  try {
    texte = fs.readFileSync(fichier, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") journal.attention(`fichier illisible : ${fichier}`, e);
    return undefined;
  }
  try {
    return JSON.parse(texte);
  } catch (e) {
    const copie = `${fichier}.abime`;
    try {
      fs.copyFileSync(fichier, copie);
    } catch {
      // copie impossible : le fichier reste en place
    }
    journal.attention(`fichier abîmé, valeurs par défaut (copie : ${copie})`, e);
    return undefined;
  }
}
