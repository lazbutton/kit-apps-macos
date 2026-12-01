/** Toasts : messages éphémères en bas à droite (erreur 12 s, sinon 4,5 s ; au plus quatre à la fois). */
import { creerMagasin } from "./magasin";

export type TypeToast = "info" | "ok" | "attention" | "erreur";

export interface Toast {
  id: number;
  texte: string;
  detail?: string;
  type: TypeToast;
  action?: { libelle: string; fn: () => void };
}

export const toasts = creerMagasin<Toast[]>([]);
let compteur = 0;

export function fermerToast(id: number): void {
  toasts.ecrire((liste) => liste.filter((t) => t.id !== id));
}

export function toast(texte: string, type: TypeToast = "info", options: Pick<Toast, "detail" | "action"> = {}): void {
  const id = ++compteur;
  toasts.ecrire((liste) => [...liste.slice(-3), { id, texte, type, ...options }]);
  setTimeout(() => fermerToast(id), type === "erreur" ? 12_000 : 4_500);
}
