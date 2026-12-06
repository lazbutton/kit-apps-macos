/**
 * Toasts : messages éphémères en bas à droite, au plus quatre à la fois (le plus ancien qui n'est pas
 * gardé part ; un toast gardé, persistant ou épinglé, ne part qu'à sa fermeture).
 *
 *   toast("Réglages enregistrés.", "ok");
 *   toast("2 éléments ignorés", "attention", { detail: "notes.txt : format non pris en charge" });
 *   toast("Préréglage supprimé.", "info", { action: { libelle: "Annuler", fn: retablir } });
 *   const id = toast("Connexion au serveur perdue.", "erreur", { duree: null });   // jusqu'à fermeture
 *   fermerToast(id);
 *
 * Durée : 12 s pour une erreur, sinon 4,5 s ; `duree` (ms) la change, null le garde jusqu'à ce qu'on le
 * ferme. Le temps ne s'écoule pas tant que la souris ou le focus sont sur la pile (Toasts.tsx appelle
 * suspendreToasts / reprendreToasts) ; un clic sur le texte d'un toast, ou le focus clavier qui y entre,
 * l'épingle : il reste jusqu'à fermeture.
 */
import { creerMagasin } from "./magasin";
import { creerMinuteries } from "./minuteries";

export type TypeToast = "info" | "ok" | "attention" | "erreur";

export interface Toast {
  id: number;
  texte: string;
  detail?: string;
  type: TypeToast;
  action?: { libelle: string; fn: () => void };
  /** Durée d'affichage en ms ; null : jusqu'à fermeture. */
  duree: number | null;
  /** Gardé par un clic sur son texte : plus de minuterie. */
  epingle: boolean;
}

export interface OptionsToast {
  /** Une seconde ligne, atténuée. */
  detail?: string;
  /** Au plus une action (« Annuler », « Afficher ») : un clic l'exécute et ferme le toast. */
  action?: { libelle: string; fn: () => void };
  /** Durée en ms (12 000 pour une erreur, 4 500 sinon) ; null (ou Infinity) : jusqu'à ce qu'on le ferme. */
  duree?: number | null;
}

export const DUREE_ERREUR = 12_000;
export const DUREE_TOAST = 4_500;
const AU_PLUS = 4;

export const toasts = creerMagasin<readonly Toast[]>([]);
const minuteries = creerMinuteries((id) => fermerToast(id));
let compteur = 0;

/** Affiche un toast ; renvoie son identifiant (pour fermerToast). */
export function toast(texte: string, type: TypeToast = "info", options: OptionsToast = {}): number {
  const id = ++compteur;
  const d = options.duree;
  // absente ou NaN : la durée du type ; null ou Infinity : jusqu'à fermeture
  const duree = d === undefined || Number.isNaN(d) ? (type === "erreur" ? DUREE_ERREUR : DUREE_TOAST) : d === null || d === Infinity ? null : Math.max(0, d);
  const avant = toasts.lire();
  const partis = new Set(aChasser(avant, AU_PLUS - 1));
  for (const t of avant) if (partis.has(t.id)) minuteries.retirer(t.id);
  toasts.ecrire([...avant.filter((t) => !partis.has(t.id)), { id, texte, type, detail: options.detail, action: options.action, duree, epingle: false }]);
  minuteries.armer(id, duree);
  return id;
}

/** Gardé jusqu'à fermeture : persistant (duree null) ou épinglé ; jamais chassé par un nouveau toast. */
export const estGarde = (t: Pick<Toast, "duree" | "epingle">): boolean => t.duree === null || t.epingle;

/**
 * Les toasts à chasser pour qu'il n'en reste que `place` : les plus anciens parmi ceux qui ne sont pas
 * gardés. Si les gardés dépassent à eux seuls, la pile dépasse : un toast gardé ne part qu'à sa fermeture.
 */
export function aChasser(liste: readonly Toast[], place: number): number[] {
  let enTrop = liste.length - place;
  const ids: number[] = [];
  for (const t of liste) {
    if (enTrop <= 0) break;
    if (estGarde(t)) continue;
    ids.push(t.id);
    enTrop--;
  }
  return ids;
}

/**
 * Où mettre le focus quand le toast `id`, qui l'avait, vient de partir : le toast qui le suivait dans la
 * pile (`avant` : identifiants dans l'ordre affiché), sinon celui qui le précédait ; null : la pile est
 * vide, le focus revient où il était avant d'y entrer.
 */
export function voisinDe(avant: readonly number[], apres: readonly number[], id: number): number | null {
  const restants = new Set(apres);
  const i = avant.indexOf(id);
  if (i < 0) return null;
  for (let j = i + 1; j < avant.length; j++) if (restants.has(avant[j])) return avant[j];
  for (let j = i - 1; j >= 0; j--) if (restants.has(avant[j])) return avant[j];
  return null;
}

/** L'ordre affiché : les messages, puis les erreurs (en bas, dans leur région assertive). */
export const ordreAffiche = (liste: readonly Toast[]): Toast[] => [...liste.filter((t) => t.type !== "erreur"), ...liste.filter((t) => t.type === "erreur")];

export function fermerToast(id: number): void {
  minuteries.retirer(id);
  toasts.ecrire((liste) => (liste.some((t) => t.id === id) ? liste.filter((t) => t.id !== id) : liste));
}

/** Garde le toast jusqu'à ce qu'on le ferme (un clic sur son texte, le focus clavier qui y entre). */
export function epinglerToast(id: number): void {
  minuteries.retirer(id);
  toasts.ecrire((liste) => (liste.some((t) => t.id === id && !t.epingle) ? liste.map((t) => (t.id === id ? { ...t, epingle: true } : t)) : liste));
}

/** Le temps des toasts ne s'écoule plus (souris ou focus sur la pile). */
export function suspendreToasts(): void {
  minuteries.suspendre();
}

/** Le temps reprend, chaque toast avec ce qui lui restait (au moins une seconde). */
export function reprendreToasts(): void {
  minuteries.reprendre();
}

/** Temps restant d'un toast en ms (null : il reste jusqu'à fermeture, ou il est parti). */
export function tempsRestant(id: number): number | null {
  return minuteries.restant(id);
}
