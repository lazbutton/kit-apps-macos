/** Types partagés par le processus principal, le pont et l'interface. */

/** Cycle de vie d'un travail : attente → analyse → traitement → vérification → ok | attention | erreur (ou annule). */
export type EtatTravail =
  | "attente"
  | "analyse"
  | "traitement"
  | "verification"
  | "ok"
  | "attention"
  | "erreur"
  | "annule";

export type EtapeActive = "analyse" | "traitement" | "verification";

export const ETATS_ACTIFS: readonly EtatTravail[] = ["analyse", "traitement", "verification"];
export const ETATS_FINIS: readonly EtatTravail[] = ["ok", "attention", "erreur", "annule"];
export const estActif = (etat: EtatTravail): boolean => ETATS_ACTIFS.includes(etat);
export const estFini = (etat: EtatTravail): boolean => ETATS_FINIS.includes(etat);

export const LIBELLES_ETATS: Record<EtatTravail, string> = {
  attente: "En attente",
  analyse: "Analyse",
  traitement: "Traitement",
  verification: "Vérification",
  ok: "Prêt",
  attention: "À vérifier",
  erreur: "Erreur",
  annule: "Annulé",
};

/** Niveau d'un contrôle qualité. Le pire niveau donne l'état final du travail (info compte comme ok). */
export type Niveau = "ok" | "info" | "attention" | "erreur";

export interface Controle {
  id: string;
  libelle: string;
  niveau: Niveau;
  /** Valeur mesurée, déjà formatée (« −23,0 LUFS »). */
  mesure?: string;
  /** Valeur attendue (« −23 ± 0,5 »). */
  attendu?: string;
  /** Explication ou conseil (« le bruit de fond sera remonté »). */
  detail?: string;
}

export interface Info {
  libelle: string;
  valeur: string;
  /** Aussi affichée dans la ligne de la file (ex. la durée d'un fichier audio). */
  ligne?: boolean;
}

/** Comment le fichier est arrivé : bouton ou dépôt, dossier surveillé, Finder ou Dock. */
export type Origine = "manuel" | "surveillance" | "systeme";

export interface Travail {
  id: string;
  /** Chemin absolu du fichier source (jamais modifié). */
  entree: string;
  nom: string;
  taille: number;
  prereglageId: string;
  prereglageNom: string;
  origine: Origine;
  etat: EtatTravail;
  /** Détail de l'étape en cours (« Archive gzip 2/2 »). */
  etape: string | null;
  /** 0 à 1, ou null quand la durée est inconnue (barre indéterminée). */
  progression: number | null;
  /** Métadonnées affichées dans la ligne et le rapport (durée, format…). */
  infos: Info[];
  /** Ligne de résultat (mono) : « −13,9 → −23,0 LUFS · pic −9,8 dBFS ». */
  resume: string | null;
  sorties: string[];
  controles: Controle[];
  erreur: string | null;
  /** Code stable de l'erreur (ENOENT, ESPACE, INACTIVITE, ARRET_BRUTAL…). */
  codeErreur: string | null;
  /** Journal du travail : étapes, avertissements des outils, nouvelles tentatives (horodaté, borné). */
  journal: string[];
  /** Numéro de l'essai en cours ou du dernier essai (1 au premier). */
  tentative: number;
  /** Repris après une interruption (arrêt de l'app pendant le traitement). */
  reprise: boolean;
  /** Ordre de traitement et d'affichage. */
  ordre: number;
  /** Lot auquel appartient le travail (null hors lot). */
  lot: string | null;
  /** Prochaine tentative possible (attente après une erreur passagère), ou null. */
  disponibleLe: number | null;
  ajouteLe: number;
  debuteLe: number | null;
  finiLe: number | null;
}

/** État général de la file : pause et avancement du lot en cours. */
export interface EtatFile {
  enPause: boolean;
  lot: {
    id: string;
    total: number;
    termines: number;
    octets: number;
    octetsTermines: number;
    debut: number;
  } | null;
}

export interface Refus {
  chemin: string;
  raison: string;
}

export interface BilanLot {
  total: number;
  ok: number;
  attention: number;
  erreur: number;
  annule: number;
  dureeMs: number;
}

export interface EtatSurveillance {
  active: boolean;
  dossier: string | null;
  prereglageId: string | null;
  /** Fichiers confiés à la file depuis le démarrage de la surveillance. */
  traites: number;
  /** Détection : événements du système (natif) ou scrutation périodique (volumes réseau). */
  mode: "natif" | "scrutation" | null;
  /** Problème en cours (dossier introuvable, volume déconnecté…) ; la surveillance réessaie seule. */
  erreur: string | null;
}

/** Élément de menu contextuel natif (systeme:menu). */
export interface ElementMenu {
  id?: string;
  libelle?: string;
  separateur?: boolean;
  actif?: boolean;
  coche?: boolean;
  sousMenu?: ElementMenu[];
}

/** Actions déclenchées par la barre de menus et transmises à l'interface. */
export type ActionMenu =
  | "reglages"
  | "ajouter"
  | "surveiller"
  | "nouveau-prereglage"
  | "pause"
  | "relancer-echecs"
  | "annuler-tout"
  | "nettoyer"
  | "barre-laterale"
  | "inspecteur"
  | "filtre:tous"
  | "filtre:actifs"
  | "filtre:ok"
  | "filtre:attention"
  | "filtre:erreur"
  | "sorties"
  | "diagnostic"
  | "catalogue";

/** Outil externe déclaré dans src/commun/traitement.ts (BINAIRES). */
export interface DeclarationBinaire {
  libelle: string;
  /** Paquet npm qui fournit le binaire (ex. "ffmpeg-static"), à déplier de l'asar au paquetage. */
  embarque?: string;
  /** Champ de l'export du paquet qui contient le chemin (ex. "path" pour ffprobe-static). */
  champ?: string;
  /** Noms à chercher dans Homebrew, /usr/local/bin, /usr/bin et le PATH. */
  systeme?: readonly string[];
}

export interface EtatBinaire {
  nom: string;
  libelle: string;
  chemin: string | null;
  origine: "reglage" | "embarque" | "systeme" | null;
  erreur?: string;
}

export interface InfosApp {
  nom: string;
  version: string;
  electron: string;
  dev: boolean;
  demo: boolean;
  donnees: string;
  journal: string;
  dossierPerso: string;
  /** Extensions acceptées (minuscules, sans point) ; null : tous les fichiers. */
  extensions: readonly string[] | null;
  descriptionEntrees: string;
}

export interface EtatSecret {
  present: boolean;
  /** Valeur masquée (« sk-ant-…a1b2 »), jamais la valeur réelle. */
  masque: string;
}
