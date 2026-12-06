/**
 * ⚠ PROPRE À L'APP — état de l'interface : la bibliothèque reçue du principal, ce qu'on regarde (vue,
 * recherche, tri), le son choisi, et les actions (suivre un dossier, actualiser, Finder). Le lecteur (brique
 * écoute) tient toujours le son choisi, prêt à partir (Espace) : un WAV est préchargé, un AIFF n'est
 * converti qu'à la première écoute (parcourir la liste ne remplit pas le disque).
 */
import { useMemo } from "react";
import type { Bibliotheque, Son } from "@app/commun/types";
import { charger, lecteur } from "@briques/ecoute/renderer/etat";
import { appeler, ecouter } from "@interface/api";
import { reglages } from "@interface/etat/coeur";
import { creerMagasin, creerMagasinMemorise, useMagasin } from "@interface/etat/magasin";
import { toast } from "@interface/etat/toasts";

export const bibliotheque = creerMagasin<Bibliotheque>({ dossiers: [], sons: [], analyse: false, analyseeLe: 0 });

/** Ce que montre la zone principale : tous les sons, ou ceux d'un dossier suivi. */
export type Vue = { type: "tous" } | { type: "dossier"; chemin: string };
export const vue = creerMagasinMemorise<{ v: Vue }>("vue", { v: { type: "tous" } });
export const choisirVue = (v: Vue): void => vue.ecrire({ v });

export const recherche = creerMagasin("");
export const tri = creerMagasinMemorise<{ par: "date" | "nom" }>("tri", { par: "date" });

/** Son choisi (son chemin), mémorisé d'un lancement à l'autre. */
export const selection = creerMagasinMemorise<{ id: string | null }>("selection", { id: null });
export const choisir = (id: string | null): void => selection.ecrire({ id });

export const sonDe = (id: string | null): Son | undefined => (id ? bibliotheque.lire().sons.find((s) => s.chemin === id) : undefined);

export function useSonChoisi(): Son | undefined {
  const { id } = useMagasin(selection);
  const b = useMagasin(bibliotheque);
  return useMemo(() => b.sons.find((s) => s.chemin === id), [b, id]);
}

// ------------------------------------------------------------------ sons montrés

const sansAccents = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function sonsDeLaVue(b: Bibliotheque, v: Vue): Son[] {
  return v.type === "dossier" ? b.sons.filter((s) => s.racine === v.chemin) : b.sons;
}

/** Recherche (tous les mots, sans accents, dans le nom et le dossier) et tri. */
export function filtrerEtTrier(sons: readonly Son[], texte: string, par: "date" | "nom"): Son[] {
  const mots = sansAccents(texte).split(/\s+/).filter(Boolean);
  const trouves = mots.length ? sons.filter((s) => mots.every((m) => sansAccents(`${s.nom} ${s.dossier}`).includes(m))) : [...sons];
  return trouves.sort((a, b) => (par === "nom" ? a.nom.localeCompare(b.nom, "fr", { numeric: true }) : b.modifie - a.modifie));
}

export function useSonsVisibles(): Son[] {
  const b = useMagasin(bibliotheque);
  const { v } = useMagasin(vue);
  const texte = useMagasin(recherche);
  const { par } = useMagasin(tri);
  return useMemo(() => filtrerEtTrier(sonsDeLaVue(b, v), texte, par), [b, v, texte, par]);
}

export function libelleVue(v: Vue, b: Bibliotheque): string {
  return v.type === "dossier" ? (b.dossiers.find((d) => d.chemin === v.chemin)?.nom ?? "Dossier") : "Tous les sons";
}

// ------------------------------------------------------------------ lecteur

/**
 * Le son choisi change : pendant une écoute (et si l'écoute en continu est active), on le fait entendre ;
 * sinon le lecteur le tient, prêt à partir, sans interrompre une écoute en cours. Le tenir ne convertit
 * rien : la brique attend la première écoute pour les formats que Chromium ne lit pas.
 */
export function surChoix(): void {
  const s = sonDe(selection.lire().id);
  const e = lecteur.lire();
  if (!s || e.cle === s.chemin) return;
  if (e.enLecture) {
    if (reglages.lire()?.ecoute.continue ?? true) charger(s, { cle: s.chemin, lire: true });
    return;
  }
  charger(s, { cle: s.chemin });
}

// ------------------------------------------------------------------ actions

export async function chargerBibliotheque(): Promise<void> {
  const r = await appeler("bibliotheque:lire");
  if (r) bibliotheque.ecrire(r.bibliotheque);
}

export function brancherBibliotheque(): () => void {
  return ecouter("bibliotheque:maj", (b) => bibliotheque.ecrire(b));
}

export async function suivreDossier(chemin?: string): Promise<void> {
  let dossier = chemin;
  if (!dossier) {
    const r = await appeler("dialogue:choisir", { nature: "dossier", titre: "Suivre un dossier de sons" });
    dossier = r?.chemins[0];
  }
  if (!dossier) return;
  const r = await appeler("bibliotheque:ajouter", dossier);
  if (!r) return;
  bibliotheque.ecrire(r.bibliotheque);
  const d = r.bibliotheque.dossiers.find((x) => x.chemin === dossier);
  const n = r.bibliotheque.sons.filter((s) => s.racine === dossier).length;
  toast(n ? `${n} son${n > 1 ? "s" : ""} trouvé${n > 1 ? "s" : ""} dans « ${d?.nom} ».` : `Aucun son dans « ${d?.nom} » pour l'instant.`, n ? "ok" : "info");
}

/** Dossiers glissés depuis le Finder ou déposés sur l'icône du Dock : chacun est suivi. */
export async function deposer(chemins: string[]): Promise<void> {
  for (const c of chemins) await suivreDossier(c);
}

export async function nePlusSuivre(chemin: string): Promise<void> {
  const r = await appeler("bibliotheque:retirer", chemin);
  if (!r) return;
  bibliotheque.ecrire(r.bibliotheque);
  const { v } = vue.lire();
  if (v.type === "dossier" && v.chemin === chemin) choisirVue({ type: "tous" });
}

export async function actualiser(): Promise<void> {
  const r = await appeler("bibliotheque:actualiser");
  if (r) bibliotheque.ecrire(r.bibliotheque);
}

export const montrerDansFinder = (chemin: string): void => void appeler("systeme:montrer", chemin);
