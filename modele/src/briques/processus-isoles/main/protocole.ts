/**
 * Messages entre le processus principal et un processus de traitement isolé (utilityProcess).
 * Tout ce qui passe doit être clonable (pas de fonction, pas de classe) : les erreurs voyagent sérialisées.
 */
import type { Travail } from "@briques/file-de-travaux/commun/types";
import type { ResultatTravail } from "@briques/file-de-travaux/main/travaux";
import type { ErreurSerialisee } from "@principal/erreurs";

/** Principal → processus de traitement. */
export type VersTravailleur =
  /** `donnees` : ce que l'app joint au travail (préréglage, réglages…), clonable. */
  | { type: "travail"; travail: Travail; donnees: unknown }
  | { type: "annuler"; id: string }
  | { type: "reponse"; n: number; valeur?: unknown; erreur?: ErreurSerialisee };

/** Méthodes du contexte relayées vers la file du principal. */
export type AppelContexte = "etape" | "progression" | "info" | "resume" | "journal" | "battement";

/**
 * Services du principal appelés par le traitement (réservation des noms, registre des temporaires).
 * `reserver` : dossier, base, extension, politique, sources du travail (jamais rendues comme sortie).
 */
export type MethodeDistante = "reserver" | "liberer" | "noterTemporaire" | "oublierTemporaire";

/** Processus de traitement → principal. */
export type DepuisTravailleur =
  | { type: "pret" }
  | { type: "contexte"; id: string; appel: AppelContexte; args: unknown[] }
  | { type: "requete"; n: number; methode: MethodeDistante; args: unknown[] }
  | { type: "processus"; id: string; pid: number; present: boolean }
  | { type: "fin"; id: string; resultat: ResultatTravail }
  | { type: "echec"; id: string; erreur: ErreurSerialisee };

/** Une extrémité de la liaison, quelle que soit sa nature (utilityProcess, canal en mémoire des tests). */
export interface Canal<Entrant, Sortant> {
  envoyer(message: Sortant): void;
  recevoir(fn: (message: Entrant) => void): void;
}
