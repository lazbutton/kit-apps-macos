/**
 * Clés React stables pour les éléments d'une liste éditée (FormulaireSchema) : retirer un élément du milieu
 * ne doit pas donner son état (groupe replié, saisie en cours, focus) à son voisin, comme le ferait key={i}.
 * Sans DOM ; testé par clesListe.test.ts.
 */

export interface MemoCles {
  elements: readonly unknown[];
  cles: readonly number[];
}

let derniere = 0;
/** Une clé jamais donnée. */
export const nouvelleCle = (): number => ++derniere;

/**
 * Clés des nouveaux éléments, en trois temps :
 *  1. un élément identique (même référence ou même valeur simple) resté à sa place garde sa clé ;
 *  2. un élément identique déplacé reprend la clé de sa première occurrence encore libre (retrait, ordre changé) ;
 *  3. un élément modifié reprend la clé de sa place si elle est libre ; sinon, une clé neuve.
 * Le premier temps empêche une valeur simple modifiée (« mp » devenu « mp3 ») de voler la clé d'un élément égal
 * plus loin dans la liste, qui serait alors démonté. Pour des valeurs simples répétées, l'appariement est au
 * mieux (deux « x » sont indiscernables) ; une liste d'objets est toujours suivie exactement.
 */
export function reconcilierCles(avant: MemoCles | null, elements: readonly unknown[], creer: () => number = nouvelleCle): number[] {
  const anciens = avant?.elements ?? [];
  const anciennes = avant?.cles ?? [];
  const pris = new Set<number>();
  const libre = (i: number) => i < anciens.length && anciennes[i] !== undefined && !pris.has(i);
  const cles: (number | undefined)[] = elements.map((e, j) => {
    if (!libre(j) || !Object.is(anciens[j], e)) return undefined;
    pris.add(j);
    return anciennes[j];
  });
  elements.forEach((e, j) => {
    if (cles[j] !== undefined) return;
    for (let i = 0; i < anciens.length; i++) {
      if (libre(i) && Object.is(anciens[i], e)) {
        pris.add(i);
        cles[j] = anciennes[i];
        return;
      }
    }
  });
  return cles.map((c, j) => {
    if (c !== undefined) return c;
    if (libre(j)) {
      pris.add(j);
      return anciennes[j];
    }
    return creer();
  });
}
