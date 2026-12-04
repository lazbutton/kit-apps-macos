/** Canaux de la brique écoute (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { FormeOnde } from "./types";

export interface RequetesEcoute {
  /** Forme d'onde d'un fichier que l'app connaît (calculée une fois, puis gardée en cache). */
  "ecoute:forme": (chemin: string) => { forme: FormeOnde };
}

export const REQUETES_ECOUTE = {
  "ecoute:forme": true,
} as const satisfies Record<keyof RequetesEcoute, true>;
