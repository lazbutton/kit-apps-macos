/** Types du cœur, partagés par le principal, le pont et l'interface. Chaque brique a les siens. */

/** Élément de menu contextuel natif (systeme:menu). */
export interface ElementMenu {
  id?: string;
  libelle?: string;
  separateur?: boolean;
  actif?: boolean;
  coche?: boolean;
  sousMenu?: ElementMenu[];
}

/**
 * Où ouvrir un menu natif (systeme:menu) : son coin haut gauche, en pixels de la page depuis le coin haut gauche
 * de la fenêtre (getBoundingClientRect). Sans position : sous le pointeur.
 */
export interface PositionMenu {
  x: number;
  y: number;
}

/**
 * Action de la barre de menus, transmise à l'interface (événement « menu »). Le cœur traite les siennes
 * (reglages, catalogue, diagnostic, barre-laterale, inspecteur) ; les autres vont à l'app.
 */
export type ActionMenu = string;

/** Niveau d'un message ou d'un contrôle : conforme, information, à vérifier, erreur. */
export type Niveau = "ok" | "info" | "attention" | "erreur";

export interface InfosApp {
  nom: string;
  version: string;
  electron: string;
  dev: boolean;
  demo: boolean;
  donnees: string;
  journal: string;
  dossierPerso: string;
}
