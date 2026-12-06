/**
 * Contrat IPC : les canaux entre l'interface et le processus principal, la seule porte entre eux.
 * Il réunit les canaux du cœur (ci-dessous) et ceux de l'app, qui comprennent ceux des briques qu'elle
 * branche (src/app/commun/contrat.ts). Le pont (src/preload) refuse tout canal absent du contrat.
 *
 * Une brique déclare son propre contrat (src/briques/<brique>/commun/contrat.ts) et l'utilise avec
 * gererDe / emettreDe dans le principal, appelerDe / ecouterDe dans l'interface : elle se compile et se
 * teste même quand aucune app ne la branche.
 *
 * Ajouter un canal à l'app : sa signature dans RequetesApp (ou EvenementsApp) et son nom dans REQUETES_APP
 * (ou EVENEMENTS_APP) de src/app/commun/contrat.ts ; gerer(…) dans src/app/main ; appeler(…) dans
 * l'interface.
 */
import { EVENEMENTS_APP, REQUETES_APP, type EvenementsApp, type RequetesApp } from "@app/commun/contrat";
import type { Reglages } from "@app/commun/reglages";
import type { Partiel } from "./schema";
import type { ActionMenu, ElementMenu, InfosApp, PositionMenu } from "./types";

/** Forme d'un ensemble de requêtes : canal → (arguments) → résultat. */
// any : la seule façon d'accepter toutes les signatures de fonction dans une contrainte
export type FormeRequetes<R> = { [K in keyof R]: (...args: any[]) => unknown };

/** Réponse d'une requête telle que l'interface la reçoit : { ok: true, …résultat } ou { ok: false, erreur }. */
export type Reponse<T> = (T extends void ? { ok: true } : T & { ok: true }) | { ok: false; erreur: string };
export type Succes<T> = Extract<Reponse<T>, { ok: true }>;

/** Requêtes du cœur : interface → principal. */
export interface RequetesCoeur {
  "app:infos": () => { infos: InfosApp };
  /** L'interface est prête : le principal lui transmet les fichiers ouverts entre-temps. */
  "app:pret": () => void;
  /** Texte de diagnostic (versions, réglages, état de l'app, fin du journal) pour un signalement. */
  "app:diagnostic": () => { texte: string };
  /** Recharge l'interface (écran d'erreur) ; le principal et ses travaux ne sont pas touchés. */
  "app:recharger": () => void;
  /** Commandes de la barre de menus (celles du cœur et de l'app), aplaties pour la palette de commandes (⌘K). */
  "app:commandes": () => { commandes: CommandeMenu[] };
  /** Exécute une commande de menu faite par le principal (CommandeMenu.principal) : Aide › Afficher le journal… */
  "app:commande": (action: string) => void;
  "reglages:lire": () => { reglages: Reglages };
  "reglages:ecrire": (maj: Partiel<Reglages>) => { reglages: Reglages };
  "dialogue:choisir": (options: { nature: "fichiers" | "dossier" | "fichier"; titre?: string }) => { chemins: string[] };
  "systeme:montrer": (chemin: string) => void;
  "systeme:apercu": (chemin: string) => void;
  "systeme:copier": (texte: string) => void;
  "systeme:lien": (url: string) => void;
  /** Menu natif ; `position` : son coin haut gauche (pixels de la page), sinon sous le pointeur. */
  "systeme:menu": (elements: ElementMenu[], position?: PositionMenu) => { choix: string | null };
  "journal:montrer": () => void;
  /** Erreur de l'interface (exception de rendu, erreur ou promesse non rattrapées…) : consignée au journal. */
  "journal:erreur-interface": (erreur: ErreurInterface) => void;
}

/**
 * Erreur de l'interface envoyée au journal du principal. origine : rendu (attrapée par la limite d'erreur),
 * exception ou promesse (non rattrapées, window « error » et « unhandledrejection »), appel (requête restée
 * sans réponse du principal), chargement (le code de l'interface, celui de l'app compris, n'a pas pu se
 * charger). Tailles bornées par LIMITES_ERREUR_INTERFACE.
 */
export interface ErreurInterface {
  origine: "rendu" | "exception" | "promesse" | "appel" | "chargement";
  message: string;
  /** Pile d'appels et, pour une erreur de rendu, pile des composants. */
  pile?: string;
}

// src/renderer/composants/filet.ts en garde une copie (vérifiée par son test) : il ne doit pas charger ce
// fichier, qui charge le contrat de l'app.
export const LIMITES_ERREUR_INTERFACE = { message: 2000, pile: 16_000 } as const;

/**
 * Une commande de la barre de menus, telle que la palette de commandes la reçoit (app:commandes) : construite
 * par le principal depuis les mêmes entrées que les menus (src/main/modele-menus.ts).
 */
export interface CommandeMenu {
  /** Action transmise à l'interface (événement « menu »), ou opération du principal si `principal`. */
  action: string;
  libelle: string;
  /** Où elle se trouve dans la barre de menus : ["Fichier"], ["Présentation"]. */
  chemin: string[];
  /** Accélérateur d'Electron (« CmdOrCtrl+Shift+O ») ; symbolesRaccourci() de @commun/raccourcis le dit « ⇧⌘O ». */
  raccourci?: string;
  /** Faite par le principal (Aide › Afficher le journal) : l'interface la demande par app:commande. */
  principal?: boolean;
}

/** Événements du cœur : principal → interface. */
export interface EvenementsCoeur {
  "reglages:maj": Reglages;
  /** Fichiers ouverts depuis le Finder ou déposés sur l'icône du Dock. */
  "fichiers:ouverts": string[];
  /** Action de la barre de menus. */
  menu: ActionMenu;
}

export const REQUETES_COEUR = {
  "app:infos": true,
  "app:pret": true,
  "app:diagnostic": true,
  "app:recharger": true,
  "app:commandes": true,
  "app:commande": true,
  "reglages:lire": true,
  "reglages:ecrire": true,
  "dialogue:choisir": true,
  "systeme:montrer": true,
  "systeme:apercu": true,
  "systeme:copier": true,
  "systeme:lien": true,
  "systeme:menu": true,
  "journal:montrer": true,
  "journal:erreur-interface": true,
} as const satisfies Record<keyof RequetesCoeur, true>;

export const EVENEMENTS_COEUR = {
  "reglages:maj": true,
  "fichiers:ouverts": true,
  menu: true,
} as const satisfies Record<keyof EvenementsCoeur, true>;

/** Le contrat complet : le cœur, l'app et les briques qu'elle branche. */
export interface Requetes extends RequetesCoeur, RequetesApp {}
export interface Evenements extends EvenementsCoeur, EvenementsApp {}

export type CanalRequete = keyof Requetes & string;
export type CanalEvenement = keyof Evenements & string;
export type ReponseDe<K extends CanalRequete> = Reponse<ReturnType<Requetes[K]>>;

/** Canaux autorisés par le pont. */
export const REQUETES: Record<CanalRequete, true> = { ...REQUETES_COEUR, ...REQUETES_APP };
export const EVENEMENTS: Record<CanalEvenement, true> = { ...EVENEMENTS_COEUR, ...EVENEMENTS_APP };

/** API exposée par le pont sous window.api. */
export interface Api {
  appeler<K extends CanalRequete>(canal: K, ...args: Parameters<Requetes[K]>): Promise<ReponseDe<K>>;
  ecouter<K extends CanalEvenement>(canal: K, fn: (donnee: Evenements[K]) => void): () => void;
  /** Chemin d'un fichier déposé (webUtils.getPathForFile : File.path n'existe plus). */
  cheminDe(fichier: File): string;
}
