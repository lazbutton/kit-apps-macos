/** Types du dossier surveillé, partagés par le principal et l'interface. */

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
