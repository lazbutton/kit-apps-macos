/**
 * ⚠ PROPRE À L'APP — canaux IPC de l'app : les siens et ceux des briques qu'elle branche. Le cœur les
 * ajoute aux siens (src/commun/contrat.ts) ; le pont refuse tout canal absent.
 *
 * Ajouter un canal : sa signature dans RequetesApp (ou EvenementsApp) et son nom dans REQUETES_APP (ou
 * EVENEMENTS_APP) ; gerer(…) dans src/app/main ; appeler(…) dans l'interface.
 *
 *   export interface RequetesApp { "notes:lister": () => { notes: Note[] } }
 *   export const REQUETES_APP = { "notes:lister": true } as const satisfies Record<keyof RequetesApp, true>;
 *
 * Brancher une brique : ajouter son interface à `extends` et sa liste aux objets, par exemple
 *   export interface RequetesApp extends RequetesTravaux { … }
 *   export const REQUETES_APP = { ...REQUETES_TRAVAUX, … }
 * (exemple complet : exemples/traitement-par-lots/src/app/commun/contrat.ts).
 */

export interface RequetesApp {}

export interface EvenementsApp {}

export const REQUETES_APP = {} as const satisfies Record<keyof RequetesApp, true>;

export const EVENEMENTS_APP = {} as const satisfies Record<keyof EvenementsApp, true>;
