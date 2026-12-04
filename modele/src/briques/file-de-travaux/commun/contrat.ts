/** Canaux de la brique file de travaux (à réunir dans src/app/commun/contrat.ts quand l'app la branche). */
import type { Refus } from "@briques/fichiers/commun/types";
import type { BilanLot, EtatFile, Travail } from "./types";

export interface RequetesTravaux {
  "travaux:lister": () => { travaux: Travail[]; etat: EtatFile };
  /** Fichiers ou dossiers (parcourus) à traiter avec un préréglage. */
  "travaux:ajouter": (chemins: string[], prereglageId: string) => { ajoutes: string[]; refus: Refus[] };
  "travaux:annuler": (id: string) => void;
  "travaux:annulerTout": () => void;
  /** Relance un travail terminé à sa place, éventuellement avec un autre préréglage. */
  "travaux:relancer": (id: string, prereglageId?: string) => void;
  /** Relance tous les travaux en erreur. */
  "travaux:relancerEchecs": () => { nombre: number };
  /** Fait passer des travaux en attente avant les autres. */
  "travaux:prioriser": (ids: string[]) => void;
  "travaux:retirer": (ids: string[]) => void;
  /** Retire de la liste les travaux terminés. */
  "travaux:nettoyer": () => void;
  /** Pause : aucun travail ne démarre (ceux en cours vont au bout). */
  "file:pause": (pause: boolean) => { etat: EtatFile };
}

export interface EvenementsTravaux {
  /** Travaux modifiés, regroupés (au plus une vingtaine d'envois par seconde). */
  "travaux:maj": Travail[];
  "file:etat": EtatFile;
  "travaux:retires": string[];
  "lot:termine": BilanLot;
}

export const REQUETES_TRAVAUX = {
  "travaux:lister": true,
  "travaux:ajouter": true,
  "travaux:annuler": true,
  "travaux:annulerTout": true,
  "travaux:relancer": true,
  "travaux:relancerEchecs": true,
  "travaux:prioriser": true,
  "travaux:retirer": true,
  "travaux:nettoyer": true,
  "file:pause": true,
} as const satisfies Record<keyof RequetesTravaux, true>;

export const EVENEMENTS_TRAVAUX = {
  "travaux:maj": true,
  "file:etat": true,
  "travaux:retires": true,
  "lot:termine": true,
} as const satisfies Record<keyof EvenementsTravaux, true>;
