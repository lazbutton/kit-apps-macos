/**
 * État du cœur dans l'interface : informations sur l'app, réglages, vue affichée (l'app ou le catalogue),
 * panneaux affichés et leur largeur, palette de commandes, dialogue des réglages. Les briques et l'app ont
 * leurs propres magasins.
 */
import type { Reglages } from "@app/commun/reglages";
import type { InfosApp } from "@commun/types";
import { appeler, ecouter } from "../api";
import { creerMagasin, creerMagasinMemorise } from "./magasin";
import { toast } from "./toasts";

export const infos = creerMagasin<InfosApp | null>(null);
export const reglages = creerMagasin<Reglages | null>(null);

/** L'app, ou le catalogue des composants et des briques (Présentation › Catalogue, npm run capture -- --catalogue). */
export const vue = creerMagasin<"app" | "catalogue">(new URLSearchParams(location.search).get("vue") === "catalogue" ? "catalogue" : "app");

/** Panneaux affichés, mémorisés : barre latérale (⌃⌘S) et inspecteur (⌘I), pour les apps qui en ont. */
export const panneaux = creerMagasinMemorise("panneaux", { barre: true, inspecteur: true });

/**
 * Largeurs choisies en glissant le bord d'un panneau (ou ← → sur son séparateur), mémorisées ; null : celle
 * du design system (--l-barre, --l-inspecteur). Relues avec largeurValide() : la mémoire peut être abîmée.
 */
export const largeurs = creerMagasinMemorise<{ barre: number | null; inspecteur: number | null }>("largeurs", { barre: null, inspecteur: null });

/** Palette de commandes ouverte (Présentation › Commandes…, ⌘K). */
export const palette = creerMagasin(false);

/**
 * Ouvre ou ferme la palette de commandes. Elle ne s'ouvre pas par-dessus un dialogue (réglages,
 * confirmation) : Échap et le focus lui appartiennent.
 */
export function basculerPalette(ouvrir?: boolean): void {
  palette.ecrire((ouverte) => {
    const voulu = ouvrir ?? !ouverte;
    if (voulu && !ouverte && document.querySelector('[aria-modal="true"]')) return ouverte;
    return voulu;
  });
}

/** Dialogue des réglages ouvert (⌘,). */
export const dialogueReglages = creerMagasin(false);

export const ouvrirReglages = (): void => dialogueReglages.ecrire(true);

export function basculerBarre(afficher?: boolean): void {
  panneaux.ecrire((p) => ({ ...p, barre: afficher ?? !p.barre }));
}

export function basculerInspecteur(afficher?: boolean): void {
  panneaux.ecrire((p) => ({ ...p, inspecteur: afficher ?? !p.inspecteur }));
}

export async function chargerCoeur(): Promise<void> {
  const [i, r] = await Promise.all([appeler("app:infos"), appeler("reglages:lire")]);
  if (i) infos.ecrire(i.infos);
  if (r) reglages.ecrire(r.reglages);
}

export function brancherCoeur(): () => void {
  return ecouter("reglages:maj", (r) => reglages.ecrire(r));
}

/** Aide › Copier le diagnostic : versions, réglages, état de l'app et fin du journal, sans secret. */
export async function copierDiagnostic(): Promise<void> {
  const r = await appeler("app:diagnostic");
  if (r && (await appeler("systeme:copier", r.texte))) toast("Diagnostic copié dans le presse-papiers.", "ok", { detail: "Il ne contient ni secret ni contenu de fichier." });
}
