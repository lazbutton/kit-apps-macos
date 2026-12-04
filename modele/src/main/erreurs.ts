/**
 * Erreurs de l'app : message utile en français, code stable (affiché, cité dans un diagnostic, testé) et
 * caractère passager (une file de travaux retente alors automatiquement). expliquer() traduit les erreurs
 * du système (ENOENT, EACCES, ENOSPC…) en phrases qui nomment le fichier et disent quoi faire.
 *
 *   throw new ErreurApp("Le fichier n'est pas un enregistrement audio.", "FORMAT");
 *   throw new ErreurApp("Serveur indisponible.", "RESEAU", { transitoire: true });
 */
import path from "node:path";

export class ErreurApp extends Error {
  readonly code: string;
  readonly transitoire: boolean;

  constructor(message: string, code: string, options: { transitoire?: boolean; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = "ErreurApp";
    this.code = code;
    this.transitoire = options.transitoire ?? false;
  }
}

/** Erreur d'annulation (AbortError) : un travail arrêté par l'utilisateur n'est pas « en erreur ». */
export function erreurAnnulation(): Error {
  const e = new Error("Opération annulée");
  e.name = "AbortError";
  return e;
}

export const estAnnulation = (e: unknown): boolean => e instanceof Error && e.name === "AbortError";

export interface Explication {
  message: string;
  code: string;
  transitoire: boolean;
}

const nomDe = (chemin: unknown) => (typeof chemin === "string" && chemin ? ` « ${path.basename(chemin)} »` : "");

/** Codes système (errno) qui méritent une nouvelle tentative : volume réseau, fichier occupé… */
const PASSAGERS = new Set(["EBUSY", "EAGAIN", "EMFILE", "ENFILE", "ETIMEDOUT", "ECONNRESET", "ENETDOWN", "ENETUNREACH", "EHOSTUNREACH", "ESTALE", "EIO"]);

/** Transforme n'importe quelle erreur en message utile, code stable et caractère passager. */
export function expliquer(e: unknown): Explication {
  if (e instanceof ErreurApp) return { message: e.message, code: e.code, transitoire: e.transitoire };
  const err = e as NodeJS.ErrnoException & { transitoire?: boolean };
  const code = typeof err?.code === "string" ? err.code : "";
  const fichier = nomDe(err?.path ?? (err as { dest?: string } | undefined)?.dest);
  const messages: Record<string, string> = {
    ENOENT: `Fichier ou dossier introuvable${fichier} : il a été déplacé, renommé ou supprimé.`,
    EACCES: `Accès refusé${fichier}. Vérifiez les droits du dossier, ou autorisez l'app dans Réglages Système › Confidentialité et sécurité › Fichiers et dossiers.`,
    EPERM: `Opération interdite${fichier}. macOS protège peut-être ce dossier : autorisez l'app dans Réglages Système › Confidentialité et sécurité.`,
    ENOSPC: `Disque plein${fichier} : libérez de la place ou choisissez un autre dossier de sortie.`,
    EDQUOT: `Quota d'espace dépassé${fichier} : libérez de la place ou choisissez un autre dossier de sortie.`,
    EROFS: `Volume en lecture seule${fichier} : choisissez un autre dossier de sortie.`,
    EBUSY: `Fichier occupé par une autre app${fichier}.`,
    EMFILE: "Trop de fichiers ouverts en même temps.",
    ENFILE: "Trop de fichiers ouverts sur le système.",
    ENAMETOOLONG: `Nom de fichier trop long${fichier} : raccourcissez le modèle de nom dans les réglages.`,
    EISDIR: `Un dossier a été trouvé à la place d'un fichier${fichier}.`,
    ENOTDIR: `Un fichier a été trouvé à la place d'un dossier${fichier}.`,
    EEXIST: `Le fichier existe déjà${fichier}.`,
    ETIMEDOUT: "Le volume ne répond pas (délai dépassé).",
    ECONNRESET: "La connexion au volume réseau a été coupée.",
    ENETDOWN: "Réseau indisponible.",
    ENETUNREACH: "Réseau injoignable.",
    EHOSTUNREACH: "Serveur injoignable.",
    ESTALE: "Le volume réseau a été remonté : le fichier n'est plus accessible.",
    EIO: `Erreur de lecture ou d'écriture sur le disque${fichier}.`,
  };
  if (messages[code]) return { message: messages[code], code, transitoire: PASSAGERS.has(code) };
  if (err instanceof Error && err.name === "AbortError") return { message: "Opération annulée.", code: "ANNULE", transitoire: false };
  const message = err instanceof Error ? err.message : String(e);
  return { message: message || "Erreur inconnue.", code: code || "ERREUR", transitoire: err?.transitoire === true };
}

/** Forme transportable d'une erreur (entre le processus de traitement et le principal). */
export interface ErreurSerialisee {
  message: string;
  nom: string;
  code?: string;
  transitoire?: boolean;
  /** Fichier en cause (erreurs système) : le message expliqué le nomme. */
  chemin?: string;
  pile?: string;
}

export function serialiser(e: unknown): ErreurSerialisee {
  const err = e as Error & { code?: unknown; transitoire?: unknown; path?: unknown; dest?: unknown };
  const chemin = typeof err?.path === "string" ? err.path : typeof err?.dest === "string" ? err.dest : undefined;
  return {
    message: err instanceof Error ? err.message : String(e),
    nom: err instanceof Error ? err.name : "Error",
    code: typeof err?.code === "string" ? err.code : undefined,
    transitoire: err?.transitoire === true ? true : undefined,
    chemin,
    pile: err instanceof Error ? err.stack : undefined,
  };
}

export function deserialiser(s: ErreurSerialisee): Error {
  if (s.nom === "ErreurApp" && s.code) return new ErreurApp(s.message, s.code, { transitoire: s.transitoire });
  const e = new Error(s.message) as Error & { code?: string; transitoire?: boolean; path?: string };
  e.name = s.nom;
  if (s.code) e.code = s.code;
  if (s.transitoire) e.transitoire = true;
  if (s.chemin) e.path = s.chemin;
  if (s.pile) e.stack = s.pile;
  return e;
}
