/**
 * Ce qui lie le cœur et l'app dans le processus principal. Le cœur gère la fenêtre, les menus, l'IPC, les
 * réglages, l'état mémorisé, le journal et le cycle de vie ; il appelle creerApp (src/app/main/index.ts)
 * avec un ContexteApp, et l'app lui rend ses crochets (CrochetsApp), tous facultatifs.
 */
import type { BrowserWindow } from "electron";
import type { Evenements, Requetes } from "@commun/contrat";
import type { MagasinEtat } from "./etat";
import type { Emettre, Gerer } from "./ipc";
import type { MagasinReglages } from "./reglages";

export interface ContexteApp {
  /** Dossier des données de l'app (~/Library/Application Support/<Nom>/ ; « <Nom> (dev) » depuis le projet). */
  donnees: string;
  /** Réglages de l'app (schéma de src/app/commun/reglages.ts), lus et écrits par le cœur. */
  reglages: MagasinReglages;
  /** Mémoire de l'app entre deux lancements (clés libres, écrite sur disque). */
  etat: MagasinEtat;
  /** Inscrit le gestionnaire d'une requête de l'interface (voir src/commun/contrat.ts). */
  gerer: Gerer<Requetes>;
  /** Envoie un événement à l'interface. */
  emettre: Emettre<Evenements>;
  /** La fenêtre principale (null quand elle est fermée). */
  fenetre: () => BrowserWindow | null;
  /** L'activité a changé (travaux, surveillance…) : le cœur relit activite() pour le Dock et la veille. */
  signalerActivite: () => void;
  /** Notification macOS, seulement quand la fenêtre n'est pas au premier plan. */
  notifier: (titre: string, corps: string) => void;
  /** Garder l'état sur disque (faux pour une capture sans KIT_DONNEES : rien de l'utilisateur n'est touché). */
  persister: boolean;
  /** Outils de développement : capture de la fenêtre, démonstration (KIT_DEMO=1). */
  capture: boolean;
  demo: boolean;
}

/** Ce que l'app est en train de faire : le cœur en tire la confirmation de fermeture, le Dock, la veille. */
export interface ActiviteApp {
  /** Travail en cours : quitter demande confirmation avec ce détail ; null : rien en cours. */
  enCours: string | null;
  /** Empêcher la mise en veille du Mac (l'écran peut s'éteindre). */
  garderEveille?: boolean;
  /** Pastille de l'icône du Dock (« 3 ») et avancement de 0 à 1 dans sa barre (null : aucune barre). */
  pastille?: string;
  avancement?: number | null;
}

/**
 * Élément d'un menu de l'app : l'action est transmise à l'interface (moduleApp.surAction), depuis le menu
 * comme depuis la palette de commandes (⌘K), où chaque entrée figure aussi. `raccourci` : accélérateur
 * d'Electron (« CmdOrCtrl+Shift+O ») ; un raccourci déjà pris (⌘K commandes, ⌘, réglages, ⌘I inspecteur…)
 * est signalé au journal au lancement (modele-menus.ts). "-" : séparateur.
 */
export type EntreeMenu = { libelle: string; raccourci?: string; action: string } | "-";

export interface MenusApp {
  /** En tête du menu Fichier (« Ajouter des fichiers… ⌘O »). */
  fichier?: EntreeMenu[];
  /** Menus propres à l'app, entre Édition et Présentation (« Traitement »…). */
  menus?: { titre: string; elements: EntreeMenu[] }[];
  /** En tête du menu Présentation (filtres…). */
  presentation?: EntreeMenu[];
  /** Panneaux que l'app affiche : leurs commandes (⌃⌘S, ⌘I) apparaissent dans Présentation. */
  panneaux?: { barre?: boolean; inspecteur?: boolean };
}

export interface CrochetsApp {
  menus?: MenusApp;
  /** L'interface est chargée et abonnée (moment de lancer une démonstration…). */
  surPret?: () => void;
  activite?: () => ActiviteApp;
  /** Ce chemin peut-il être montré dans le Finder ou en coup d'œil ? Sans ce crochet : tout chemin existant. */
  cheminConnu?: (chemin: string) => boolean;
  /** Lignes ajoutées au diagnostic (Aide › Copier le diagnostic) : état de la file, des outils… */
  diagnostic?: () => string;
  /** Fermeture de l'app : arrêter proprement et tout enregistrer (8 s au plus : au-delà, le cœur quitte quand même). */
  fermer?: () => Promise<void>;
}

export type CreerApp = (ctx: ContexteApp) => CrochetsApp | Promise<CrochetsApp>;
