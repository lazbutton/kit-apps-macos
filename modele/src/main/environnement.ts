/** Ce que reçoit la fonction de traitement de l'app, qu'elle tourne dans le principal ou dans un processus isolé. */
import type { Prereglage } from "@commun/prereglage";
import type { Reglages } from "@commun/reglages";
import type { NomBinaire } from "@commun/traitement";
import type { SortiesTraitement } from "./fichiers";
import type { ContexteTravail, ResultatTravail } from "./travaux";

export interface Environnement {
  reglages: Reglages;
  /** Réservation des noms de sortie et écriture atomique (voir fichiers.ts). */
  sorties: SortiesTraitement;
  /** Chemin d'un outil externe (lève une erreur explicite s'il est introuvable). */
  binaire: (nom: NomBinaire) => string;
}

export type FonctionTraitement = (ctx: ContexteTravail, prereglage: Prereglage, env: Environnement) => Promise<ResultatTravail>;
