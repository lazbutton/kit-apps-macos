/** Types de la brique écoute, partagés par le principal et l'interface. */

/** Forme d'onde d'un fichier audio : sa durée et ses crêtes (de 0 à 1, 1000 au plus). */
export interface FormeOnde {
  /** En secondes. */
  duree: number;
  pics: number[];
}

/**
 * Un fichier à écouter, tel que l'interface le reçoit du principal. L'app peut l'étendre (origine, taille…) :
 * le lecteur ne lit que ces champs.
 */
export interface PisteAudio {
  /** Chemin absolu : ce qui identifie la piste. */
  chemin: string;
  /** Son adresse apercu:// (brique apercus : urlApercu(chemin)). */
  url: string;
  /** Nom affiché (le nom du fichier, d'ordinaire). */
  nom: string;
  /** « WAV », « MP3 »… (formatAudio(chemin).libelle). */
  format?: string;
  /** Date de modification (ms) : un fichier réécrit sous le même nom a une nouvelle forme d'onde. */
  modifie?: number;
}
