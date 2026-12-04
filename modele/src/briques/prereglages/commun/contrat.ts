/** Canaux de la brique préréglages (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { Prereglage } from "./prereglage";

export interface RequetesPrereglages {
  "prereglages:lister": () => { prereglages: Prereglage[] };
  "prereglages:enregistrer": (prereglage: Prereglage) => { prereglage: Prereglage };
  "prereglages:dupliquer": (id: string) => { prereglage: Prereglage };
  "prereglages:supprimer": (id: string) => void;
}

export interface EvenementsPrereglages {
  "prereglages:maj": Prereglage[];
}

export const REQUETES_PREREGLAGES = {
  "prereglages:lister": true,
  "prereglages:enregistrer": true,
  "prereglages:dupliquer": true,
  "prereglages:supprimer": true,
} as const satisfies Record<keyof RequetesPrereglages, true>;

export const EVENEMENTS_PREREGLAGES = { "prereglages:maj": true } as const satisfies Record<keyof EvenementsPrereglages, true>;
