/** Canaux de la brique outils externes (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { EtatBinaire } from "./types";

export interface RequetesOutils {
  /** État de chaque outil déclaré : trouvé où (réglages, embarqué, système), ou pourquoi pas. */
  "outils:etat": () => { outils: EtatBinaire[] };
}

export const REQUETES_OUTILS = { "outils:etat": true } as const satisfies Record<keyof RequetesOutils, true>;
