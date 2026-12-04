/** Canaux de la brique dossier surveillé (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { EtatSurveillance } from "./types";

export interface RequetesSurveillance {
  "surveillance:etat": () => { etat: EtatSurveillance };
  /** `prereglageId` : le préréglage appliqué aux fichiers qui arrivent ; `existants` : traiter aussi ceux déjà là. */
  "surveillance:demarrer": (dossier: string, prereglageId: string, options: { existants: "traiter" | "ignorer" }) => { etat: EtatSurveillance };
  "surveillance:arreter": () => { etat: EtatSurveillance };
}

export interface EvenementsSurveillance {
  "surveillance:etat": EtatSurveillance;
}

export const REQUETES_SURVEILLANCE = {
  "surveillance:etat": true,
  "surveillance:demarrer": true,
  "surveillance:arreter": true,
} as const satisfies Record<keyof RequetesSurveillance, true>;

export const EVENEMENTS_SURVEILLANCE = { "surveillance:etat": true } as const satisfies Record<keyof EvenementsSurveillance, true>;
