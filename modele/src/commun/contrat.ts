/**
 * Contrat entre l'interface et le processus principal : la seule liste des canaux IPC.
 *
 * Ajouter un canal :
 *  1. déclarer sa signature dans Requetes (interface → principal) ou Evenements (principal → interface),
 *     et l'ajouter dans REQUETES / EVENEMENTS (TypeScript signale l'oubli) ;
 *  2. l'implémenter dans src/main/canaux.ts avec gerer("domaine:action", …) ;
 *  3. l'appeler dans l'interface : appeler("domaine:action", …) (src/renderer/api.ts).
 * Le pont (src/preload) n'a pas à changer.
 */
import type { Partiel } from "./schema";
import type { Prereglage } from "./prereglage";
import type { Reglages } from "./reglages";
import type {
  ActionMenu,
  BilanLot,
  ElementMenu,
  EtatBinaire,
  EtatSecret,
  EtatSurveillance,
  InfosApp,
  Refus,
  Travail,
} from "./types";

/** Requêtes : interface → principal. Le principal répond { ok: true, …résultat } ou { ok: false, erreur }. */
export interface Requetes {
  "app:infos": () => { infos: InfosApp };
  /** L'interface est prête à recevoir les fichiers ouverts depuis le Finder ou le Dock. */
  "app:pret": () => void;

  "reglages:lire": () => { reglages: Reglages; secrets: Record<string, EtatSecret> };
  "reglages:ecrire": (maj: Partiel<Reglages>) => { reglages: Reglages };
  "secret:enregistrer": (nom: string, valeur: string) => { secrets: Record<string, EtatSecret> };
  "secret:effacer": (nom: string) => { secrets: Record<string, EtatSecret> };
  "binaires:etat": () => { binaires: EtatBinaire[] };

  "prereglages:lister": () => { prereglages: Prereglage[] };
  "prereglages:enregistrer": (prereglage: Prereglage) => { prereglage: Prereglage };
  "prereglages:dupliquer": (id: string) => { prereglage: Prereglage };
  "prereglages:supprimer": (id: string) => void;

  "travaux:lister": () => { travaux: Travail[] };
  /** Fichiers ou dossiers (parcourus) à traiter avec un préréglage. */
  "travaux:ajouter": (chemins: string[], prereglageId: string) => { ajoutes: string[]; refus: Refus[] };
  "travaux:annuler": (id: string) => void;
  "travaux:annulerTout": () => void;
  /** Relance un travail, éventuellement avec un autre préréglage ; renvoie l'id du nouveau travail. */
  "travaux:relancer": (id: string, prereglageId?: string) => { id: string };
  "travaux:retirer": (ids: string[]) => void;
  /** Retire de la liste les travaux terminés. */
  "travaux:nettoyer": () => void;

  "surveillance:etat": () => { etat: EtatSurveillance };
  "surveillance:demarrer": (dossier: string, prereglageId: string) => { etat: EtatSurveillance };
  "surveillance:arreter": () => { etat: EtatSurveillance };

  "dialogue:choisir": (options: { nature: "fichiers" | "dossier" | "fichier"; titre?: string }) => { chemins: string[] };
  "systeme:montrer": (chemin: string) => void;
  "systeme:apercu": (chemin: string) => void;
  "systeme:copier": (texte: string) => void;
  "systeme:lien": (url: string) => void;
  "systeme:menu": (elements: ElementMenu[]) => { choix: string | null };
  "journal:montrer": () => void;
}

/** Événements : principal → interface. */
export interface Evenements {
  "travaux:maj": Travail;
  "travaux:retires": string[];
  "lot:termine": BilanLot;
  "surveillance:etat": EtatSurveillance;
  "prereglages:maj": Prereglage[];
  "reglages:maj": Reglages;
  "fichiers:ouverts": string[];
  menu: ActionMenu;
}

export type CanalRequete = keyof Requetes;
export type CanalEvenement = keyof Evenements;

/** Résultat d'une requête tel que l'interface le reçoit. */
export type Reponse<T> = (T extends void ? { ok: true } : T & { ok: true }) | { ok: false; erreur: string };
export type ReponseDe<K extends CanalRequete> = Reponse<ReturnType<Requetes[K]>>;

/** API exposée par le pont sous window.api. */
export interface Api {
  appeler<K extends CanalRequete>(canal: K, ...args: Parameters<Requetes[K]>): Promise<ReponseDe<K>>;
  ecouter<K extends CanalEvenement>(canal: K, fn: (donnee: Evenements[K]) => void): () => void;
  /** Chemin d'un fichier déposé (webUtils.getPathForFile : File.path n'existe plus). */
  cheminDe(fichier: File): string;
}

/** Listes des canaux autorisés (le pont refuse les autres). */
export const REQUETES = {
  "app:infos": true,
  "app:pret": true,
  "reglages:lire": true,
  "reglages:ecrire": true,
  "secret:enregistrer": true,
  "secret:effacer": true,
  "binaires:etat": true,
  "prereglages:lister": true,
  "prereglages:enregistrer": true,
  "prereglages:dupliquer": true,
  "prereglages:supprimer": true,
  "travaux:lister": true,
  "travaux:ajouter": true,
  "travaux:annuler": true,
  "travaux:annulerTout": true,
  "travaux:relancer": true,
  "travaux:retirer": true,
  "travaux:nettoyer": true,
  "surveillance:etat": true,
  "surveillance:demarrer": true,
  "surveillance:arreter": true,
  "dialogue:choisir": true,
  "systeme:montrer": true,
  "systeme:apercu": true,
  "systeme:copier": true,
  "systeme:lien": true,
  "systeme:menu": true,
  "journal:montrer": true,
} as const satisfies Record<CanalRequete, true>;

export const EVENEMENTS = {
  "travaux:maj": true,
  "travaux:retires": true,
  "lot:termine": true,
  "surveillance:etat": true,
  "prereglages:maj": true,
  "reglages:maj": true,
  "fichiers:ouverts": true,
  menu: true,
} as const satisfies Record<CanalEvenement, true>;
