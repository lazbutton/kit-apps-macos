/**
 * ⚠ PROPRE À L'APP — canaux IPC de l'app : les siens et ceux de la brique écoute. Le cœur les ajoute aux
 * siens (src/commun/contrat.ts) ; le pont refuse tout canal absent.
 */
import { REQUETES_ECOUTE, type RequetesEcoute } from "@briques/ecoute/commun/contrat";
import type { Bibliotheque } from "./types";

export interface RequetesApp extends RequetesEcoute {
  /** État de la bibliothèque (dossiers suivis, sons trouvés). */
  "bibliotheque:lire": () => { bibliotheque: Bibliotheque };
  /** Suit un dossier de plus et l'analyse. */
  "bibliotheque:ajouter": (chemin: string) => { bibliotheque: Bibliotheque };
  /** Ne suit plus ce dossier (rien n'est supprimé sur le disque). */
  "bibliotheque:retirer": (chemin: string) => { bibliotheque: Bibliotheque };
  /** Relit les dossiers suivis. */
  "bibliotheque:actualiser": () => { bibliotheque: Bibliotheque };
}

export interface EvenementsApp {
  /** La bibliothèque a changé (analyse commencée ou finie, dossier ajouté ou retiré). */
  "bibliotheque:maj": Bibliotheque;
}

export const REQUETES_APP = {
  ...REQUETES_ECOUTE,
  "bibliotheque:lire": true,
  "bibliotheque:ajouter": true,
  "bibliotheque:retirer": true,
  "bibliotheque:actualiser": true,
} as const satisfies Record<keyof RequetesApp, true>;

export const EVENEMENTS_APP = {
  "bibliotheque:maj": true,
} as const satisfies Record<keyof EvenementsApp, true>;
