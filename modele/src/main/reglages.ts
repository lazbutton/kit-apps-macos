/**
 * Réglages : userData/reglages.json (droits 600), validés par SCHEMA_REGLAGES.
 * Un fichier abîmé ou incomplet est réparé avec les valeurs par défaut (et signalé dans le journal) ;
 * une mise à jour invalide venant de l'interface est refusée avec un message en français.
 */
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_REGLAGES, type Reglages } from "@commun/reglages";
import { fusionner, valeurParDefaut, valider, type Partiel } from "@commun/schema";
import { journal } from "./journal";

/** Écriture atomique : fichier temporaire puis renommage (jamais de JSON à moitié écrit). */
export function ecrireJson(fichier: string, donnees: unknown, mode = 0o600): void {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const temporaire = `${fichier}.${process.pid}.tmp`;
  fs.writeFileSync(temporaire, `${JSON.stringify(donnees, null, 2)}\n`, { mode });
  fs.renameSync(temporaire, fichier);
}

export function lireJson(fichier: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(fichier, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") journal.attention(`fichier illisible, valeurs par défaut : ${fichier}`, e);
    return undefined;
  }
}

export class MagasinReglages {
  private cache: Reglages | null = null;
  private abonnes = new Set<(r: Reglages) => void>();

  constructor(private fichier: string) {}

  lire(): Reglages {
    if (!this.cache) {
      const brut = lireJson(this.fichier);
      const { valeur, erreurs } = valider(SCHEMA_REGLAGES, brut ?? valeurParDefaut(SCHEMA_REGLAGES));
      if (erreurs.length) journal.attention("réglages réparés", erreurs);
      this.cache = valeur;
    }
    return this.cache;
  }

  ecrire(maj: Partiel<Reglages>): Reglages {
    const { valeur, erreurs } = valider(SCHEMA_REGLAGES, fusionner(this.lire(), maj));
    if (erreurs.length) throw new Error(`Réglages refusés : ${erreurs.join(" ; ")}`);
    ecrireJson(this.fichier, valeur);
    this.cache = valeur;
    for (const fn of this.abonnes) fn(valeur);
    return valeur;
  }

  /** Change les réglages en mémoire seulement (outil en ligne de commande, tests). */
  surcharger(maj: Partiel<Reglages>): Reglages {
    const { valeur, erreurs } = valider(SCHEMA_REGLAGES, fusionner(this.lire(), maj));
    if (erreurs.length) throw new Error(`Réglages refusés : ${erreurs.join(" ; ")}`);
    this.cache = valeur;
    return valeur;
  }

  surChangement(fn: (r: Reglages) => void): () => void {
    this.abonnes.add(fn);
    return () => this.abonnes.delete(fn);
  }
}
