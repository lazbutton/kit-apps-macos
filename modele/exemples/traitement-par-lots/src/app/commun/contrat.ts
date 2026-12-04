/**
 * ⚠ PROPRE À L'APP — canaux IPC de l'app : ceux des briques qu'elle branche, et les siens. Le cœur les
 * ajoute aux siens (src/commun/contrat.ts) ; le pont refuse tout canal absent.
 *
 * Brancher une brique : ajouter son interface à `extends` et sa liste aux objets ci-dessous.
 */
import { EVENEMENTS_TRAVAUX, REQUETES_TRAVAUX, type EvenementsTravaux, type RequetesTravaux } from "@briques/file-de-travaux/commun/contrat";
import { REQUETES_OUTILS, type RequetesOutils } from "@briques/outils-externes/commun/contrat";
import { EVENEMENTS_PREREGLAGES, REQUETES_PREREGLAGES, type EvenementsPrereglages, type RequetesPrereglages } from "@briques/prereglages/commun/contrat";
import { REQUETES_SECRETS, type RequetesSecrets } from "@briques/secrets/commun/contrat";
import { EVENEMENTS_SURVEILLANCE, REQUETES_SURVEILLANCE, type EvenementsSurveillance, type RequetesSurveillance } from "@briques/surveillance/commun/contrat";

export interface RequetesApp extends RequetesTravaux, RequetesPrereglages, RequetesSurveillance, RequetesOutils, RequetesSecrets {}

export interface EvenementsApp extends EvenementsTravaux, EvenementsPrereglages, EvenementsSurveillance {}

export const REQUETES_APP = {
  ...REQUETES_TRAVAUX,
  ...REQUETES_PREREGLAGES,
  ...REQUETES_SURVEILLANCE,
  ...REQUETES_OUTILS,
  ...REQUETES_SECRETS,
} as const satisfies Record<keyof RequetesApp, true>;

export const EVENEMENTS_APP = {
  ...EVENEMENTS_TRAVAUX,
  ...EVENEMENTS_PREREGLAGES,
  ...EVENEMENTS_SURVEILLANCE,
} as const satisfies Record<keyof EvenementsApp, true>;
