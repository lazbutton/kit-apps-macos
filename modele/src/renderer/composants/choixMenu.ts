/**
 * Logique du bouton à menu (BoutonMenu.tsx), sans DOM : options d'un choix → éléments du menu natif (la
 * valeur courante cochée), élément choisi → option, et place du menu sous le bouton. Testée par
 * choixMenu.test.ts.
 */
import type { ElementMenu, PositionMenu } from "@commun/types";

export interface OptionMenu<V extends string | number> {
  valeur: V;
  libelle: string;
  desactive?: boolean;
}

/** Les options d'un choix en éléments de menu : la valeur courante cochée, les autres décochées (coche vide). */
export function elementsDuChoix<V extends string | number>(options: readonly OptionMenu<V>[], valeur: V | null | undefined): ElementMenu[] {
  return options.map((o, i) => ({ id: String(i), libelle: o.libelle, coche: o.valeur === valeur, actif: !o.desactive }));
}

/** L'option qui correspond à l'élément choisi dans le menu (null : menu fermé sans choix). */
export function optionChoisie<V extends string | number>(options: readonly OptionMenu<V>[], choix: string | null): OptionMenu<V> | null {
  if (choix === null || !/^\d+$/.test(choix)) return null;
  return options[Number(choix)] ?? null;
}

/** Place du menu : son coin haut gauche sous le bord gauche du bouton, `ecart` px plus bas (pixels de la page). */
export function positionSous(rect: { left: number; bottom: number }, ecart = 4): PositionMenu {
  return { x: Math.round(rect.left), y: Math.round(rect.bottom + ecart) };
}
