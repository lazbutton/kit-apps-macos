/**
 * Fil d'Ariane (FilAriane.tsx) : quels segments replier quand le fil ne tient pas dans sa place. Logique pure
 * (ni React ni DOM), testée par vitest.
 *
 * Le premier segment (la racine) et le dernier (où l'on est) restent toujours ; on replie ceux du milieu en
 * partant de la racine, dans un bouton « … » qui les propose en menu, jusqu'à ce que le fil tienne. S'il ne
 * tient toujours pas, tout le milieu est replié et le dernier segment se tronque (points de suspension).
 */

/** Une marge pour les arrondis des mesures (getBoundingClientRect donne des fractions de pixel). */
const TOLERANCE = 0.5;

/**
 * Les segments à replier, de `debut` à `fin` compris, ou null si tout tient (ou s'il n'y a rien à replier).
 * `largeurs[i]` : la largeur du segment i, son séparateur compris ; `largeurPlis` : celle du bouton « … »,
 * son séparateur compris ; `disponible` : la place du fil.
 */
export function segmentsCaches(largeurs: readonly number[], largeurPlis: number, disponible: number): { debut: number; fin: number } | null {
  const n = largeurs.length;
  const total = largeurs.reduce((s, l) => s + l, 0);
  if (total <= disponible + TOLERANCE || n < 3) return null;
  // replier 1, puis 1 et 2, … : la racine, le « … » et ce qui reste à droite
  let reste = total - largeurs[0];
  for (let fin = 1; fin <= n - 2; fin++) {
    reste -= largeurs[fin];
    if (largeurs[0] + largeurPlis + reste <= disponible + TOLERANCE) return { debut: 1, fin };
  }
  return { debut: 1, fin: n - 2 };
}

/** Les segments qui restent affichés, dans l'ordre : leur index, ou "plis" à la place des segments repliés. */
export function segmentsAffiches(nombre: number, caches: { debut: number; fin: number } | null): (number | "plis")[] {
  const sortie: (number | "plis")[] = [];
  for (let i = 0; i < nombre; i++) {
    if (caches && i >= caches.debut && i <= caches.fin) {
      if (i === caches.debut) sortie.push("plis");
    } else {
      sortie.push(i);
    }
  }
  return sortie;
}
