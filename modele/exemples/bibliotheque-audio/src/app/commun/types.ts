/**
 * ⚠ PROPRE À L'APP — données partagées par le principal et l'interface : les dossiers suivis et les sons
 * qu'on y trouve.
 */
import type { PisteAudio } from "@briques/ecoute/commun/types";

/** Un fichier audio trouvé dans un dossier suivi : une piste que le lecteur sait écouter, et de quoi le décrire. */
export interface Son extends PisteAudio {
  format: string;
  /** Octets. */
  taille: number;
  modifie: number;
  /** Le dossier suivi où il a été trouvé. */
  racine: string;
  /** Son dossier, relatif au dossier suivi (« » à la racine, « Prises/Mardi »). */
  dossier: string;
}

export interface DossierSuivi {
  chemin: string;
  nom: string;
  /** Le dossier est introuvable ou illisible (disque débranché…) : dit en clair. */
  erreur?: string;
}

export interface Bibliotheque {
  dossiers: DossierSuivi[];
  sons: Son[];
  /** Une analyse est en cours. */
  analyse: boolean;
  /** Fin de la dernière analyse (ms), 0 avant la première. */
  analyseeLe: number;
  /** Aucun dossier suivi : un dossier à proposer (~/Music), s'il existe. */
  suggestion?: string;
}
