/**
 * Ce que reçoit une fonction de traitement qui tourne dans un processus isolé : le contexte du travail
 * (étapes, progression, journal, annulation), les données que l'app a jointes au travail (préréglage,
 * réglages…, tout ce qui est clonable) et les sorties, servies par le principal (réservation des noms,
 * registre des temporaires).
 */
import type { SortiesTraitement } from "@briques/fichiers/main/fichiers";
import type { ContexteTravail, ResultatTravail } from "@briques/file-de-travaux/main/travaux";

export interface OutilsIsoles {
  /** Réservation des noms de sortie et écriture atomique, faites par le principal. */
  sorties: SortiesTraitement;
}

export type TraitementIsole<D = unknown> = (ctx: ContexteTravail, donnees: D, outils: OutilsIsoles) => Promise<ResultatTravail>;
