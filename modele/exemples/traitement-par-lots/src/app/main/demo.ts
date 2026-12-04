/**
 * Démonstration (npm run demo, npm run capture -- --demo) : crée des fichiers d'exemple dans un dossier
 * temporaire, dont des cas limites (fichier vide, nom avec espaces, accents et apostrophe, fichier déjà
 * compressé, source supprimée avant d'être traitée), puis les confie à la file. Les sorties restent dans
 * ce dossier temporaire.
 */
import { randomBytes } from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const TEXTE =
  "Le traitement ne modifie jamais la source : il mesure, produit dans un fichier temporaire, " +
  "renomme le résultat puis vérifie ce qu'il a produit. ";

export interface FichierDemo {
  chemin: string;
  prereglage: string;
  /** Supprimé juste après l'ajout à la file : montre une erreur (source introuvable). */
  disparait?: boolean;
}

export async function preparerDemo(): Promise<{ dossier: string; fichiers: FichierDemo[] }> {
  const dossier = await fsp.mkdtemp(path.join(os.tmpdir(), "kit-demo-"));
  const texte = (octets: number) => Buffer.from(TEXTE.repeat(Math.ceil(octets / TEXTE.length)).slice(0, octets));
  const modeles: Array<[string, Buffer, string, boolean?]> = [
    ["Entretien du 26 novembre.txt", texte(24_000_000), "demonstration"],
    ["Notes de l'émission — brouillon.md", texte(9_000_000), "demonstration"],
    ["Interview déplacée.txt", texte(1_000_000), "copie", true],
    ["Photo d'archive.raw", randomBytes(16_000_000), "copie-archive"],
    ["Déjà compressé.zip", randomBytes(3_000_000), "archive"],
    ["Fichier vide.txt", Buffer.alloc(0), "copie"],
    ["Générique de fin.txt", texte(30_000_000), "demonstration"],
  ];
  const fichiers: FichierDemo[] = [];
  for (const [nom, contenu, prereglage, disparait] of modeles) {
    const chemin = path.join(dossier, nom);
    await fsp.writeFile(chemin, contenu);
    fichiers.push({ chemin, prereglage, disparait });
  }
  return { dossier, fichiers };
}
