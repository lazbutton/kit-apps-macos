/**
 * Tri d'un tableau (Tableau.tsx), en logique pure (testée) : comparaison à la française, sans tenir compte
 * des accents ni de la casse, nombres dans le texte rangés comme des nombres (« piste 2 » avant
 * « piste 10 ») ; tri stable (deux valeurs égales gardent leur ordre, dans les deux sens) ; valeurs vides
 * toujours à la fin.
 */

export type Sens = "croissant" | "decroissant";

/** Le tri d'un tableau : la clé de la colonne et le sens. */
export interface Tri {
  colonne: string;
  sens: Sens;
}

/** Ce sur quoi une colonne se trie : un texte, un nombre (taille, date en millisecondes), rien. */
export type ValeurTri = string | number | null | undefined;

const COLLATEUR = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

const estVide = (v: ValeurTri): v is null | undefined | "" => v === null || v === undefined || v === "" || (typeof v === "number" && Number.isNaN(v));

/** Compare deux valeurs non vides : nombres entre eux, sinon textes à la française. */
export function comparerValeurs(a: ValeurTri, b: ValeurTri): number {
  if (estVide(a) || estVide(b)) return estVide(a) === estVide(b) ? 0 : estVide(a) ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a === b ? 0 : a < b ? -1 : 1;
  return COLLATEUR.compare(String(a), String(b));
}

/** Les éléments triés selon `valeur`, dans le sens demandé ; stable ; vides à la fin dans les deux sens. */
export function trier<T>(elements: readonly T[], valeur: (element: T) => ValeurTri, sens: Sens): T[] {
  const signe = sens === "croissant" ? 1 : -1;
  return elements
    .map((element, rang) => ({ element, rang, v: valeur(element) }))
    .sort((x, y) => {
      const vx = estVide(x.v);
      const vy = estVide(y.v);
      if (vx || vy) return vx === vy ? x.rang - y.rang : vx ? 1 : -1;
      return signe * comparerValeurs(x.v, y.v) || x.rang - y.rang;
    })
    .map((d) => d.element);
}

/** Clic sur le titre d'une colonne : la même colonne inverse le sens ; une autre commence par `sensInitial`. */
export function triSuivant(tri: Tri | null | undefined, colonne: string, sensInitial: Sens = "croissant"): Tri {
  if (tri?.colonne === colonne) return { colonne, sens: tri.sens === "croissant" ? "decroissant" : "croissant" };
  return { colonne, sens: sensInitial };
}

/** Un tri relu (mémorisé) n'est gardé que s'il vise une colonne triable du tableau. */
export function triValide(tri: unknown, triables: readonly string[]): tri is Tri {
  if (!tri || typeof tri !== "object") return false;
  const t = tri as Partial<Tri>;
  return typeof t.colonne === "string" && triables.includes(t.colonne) && (t.sens === "croissant" || t.sens === "decroissant");
}

/** aria-sort du titre d'une colonne (rien sur les colonnes qui ne trient pas le tableau). */
export function ariaSort(tri: Tri | null | undefined, colonne: string): "ascending" | "descending" | undefined {
  if (tri?.colonne !== colonne) return undefined;
  return tri.sens === "croissant" ? "ascending" : "descending";
}
