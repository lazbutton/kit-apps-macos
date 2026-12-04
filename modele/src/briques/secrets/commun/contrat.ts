/** Canaux de la brique secrets (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { EtatSecret } from "./types";

export interface RequetesSecrets {
  /** État de chaque secret déclaré : présent ou non, valeur masquée (jamais en clair). */
  "secrets:lire": () => { secrets: Record<string, EtatSecret> };
  "secret:enregistrer": (nom: string, valeur: string) => { secrets: Record<string, EtatSecret> };
  "secret:effacer": (nom: string) => { secrets: Record<string, EtatSecret> };
}

export const REQUETES_SECRETS = {
  "secrets:lire": true,
  "secret:enregistrer": true,
  "secret:effacer": true,
} as const satisfies Record<keyof RequetesSecrets, true>;
