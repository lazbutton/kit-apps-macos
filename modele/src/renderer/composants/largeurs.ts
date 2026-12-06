/**
 * Largeur des panneaux qu'on redimensionne (barre latérale, inspecteur) : bornes, glissé, clavier, valeur
 * relue de la mémoire. Logique pure (ni DOM ni React) : testée par vitest ; Disposition.tsx mesure, ce
 * fichier calcule. Les bornes viennent des jetons (--l-barre-min…), lus par Disposition.
 */

export interface Bornes {
  min: number;
  max: number;
}

/** Même seuil que la règle @media de disposition.css : sous cette largeur de fenêtre, l'inspecteur fait au plus --l-inspecteur-etroit. */
export const FENETRE_ETROITE = "(max-width: 1100px)";

/** Pas du clavier (← →), et avec Maj. */
export const PAS_CLAVIER = 8;
export const PAS_CLAVIER_MAJ = 32;

/**
 * Bornes d'un panneau : celles du design system, sans prendre à la zone principale plus que ce qu'elle a
 * au-dessus de sa largeur minimale (`placeCentre`, négative si elle est déjà en dessous : le panneau peut
 * alors rétrécir, pas grandir).
 */
export function bornesPanneau(o: { min: number; max: number; courante: number; placeCentre: number }): Bornes {
  const max = Math.min(o.max, Math.max(o.min, o.courante + Math.max(0, o.placeCentre)));
  return { min: o.min, max: Math.max(o.min, max) };
}

export const borner = (largeur: number, b: Bornes): number => Math.round(Math.min(b.max, Math.max(b.min, largeur)));

/**
 * Largeur pendant un glissé : `sens` vaut 1 quand le bord tiré est à droite du panneau (barre latérale :
 * tirer vers la droite l'élargit), -1 quand il est à gauche (inspecteur).
 */
export function largeurGlissee(depart: number, deplacement: number, sens: 1 | -1, b: Bornes): number {
  return borner(depart + sens * deplacement, b);
}

/**
 * Touche sur le séparateur (motif « window splitter » de WAI-ARIA) : ← → déplacent le bord de 8 px (32 avec
 * Maj), Début et Fin vont aux bornes, Entrée revient à la largeur par défaut ("defaut") ; null : touche
 * sans effet.
 */
export function largeurAuClavier(touche: string, maj: boolean, courante: number, sens: 1 | -1, b: Bornes): number | "defaut" | null {
  const pas = maj ? PAS_CLAVIER_MAJ : PAS_CLAVIER;
  switch (touche) {
    case "ArrowRight":
      return borner(courante + sens * pas, b);
    case "ArrowLeft":
      return borner(courante - sens * pas, b);
    case "Home":
      return b.min;
    case "End":
      return b.max;
    case "Enter":
      return "defaut";
    default:
      return null;
  }
}

/**
 * Ce qu'un geste (touche, glissé) écrit dans la mémoire, d'après la largeur qu'il donne et celle qu'on voyait :
 * null pour la largeur par défaut, rien (undefined) quand il ne change pas ce qu'on voit — une borne déjà
 * atteinte, une fenêtre étroite où l'inspecteur est déjà à son maximum : la largeur choisie dans une
 * grande fenêtre (plus large que ce qui est affiché) n'est pas perdue pour autant.
 */
export function largeurAMemoriser(nouvelle: number | "defaut", affichee: number): number | null | undefined {
  if (nouvelle === "defaut") return null;
  return Math.round(nouvelle) === Math.round(affichee) ? undefined : Math.round(nouvelle);
}

/** Largeur relue de la mémoire (localStorage, donc peut-être abîmée) : un nombre de pixels plausible, sinon null (largeur par défaut). */
export function largeurValide(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 && v < 10_000 ? Math.round(v) : null;
}
