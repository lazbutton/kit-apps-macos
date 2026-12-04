/**
 * Réglages des outils externes : un chemin personnalisé par outil déclaré (vide : détection automatique).
 * L'app place la section dans son schéma : `binaires: sectionOutils(BINAIRES)`.
 */
import type { SchemaChemin } from "@commun/schema";
import type { DeclarationBinaire } from "./types";

export function sectionOutils<N extends string>(declarations: Record<N, DeclarationBinaire>) {
  const champs = Object.fromEntries(
    Object.entries<DeclarationBinaire>(declarations).map(([nom, b]) => [
      nom,
      { type: "chemin", nature: "fichier", libelle: b.libelle, defaut: "", binaire: nom, aide: "Vide : détection automatique." } satisfies SchemaChemin,
    ]),
  ) as Record<N, SchemaChemin>;
  return { type: "objet", libelle: "Outils externes", champs } as const;
}
