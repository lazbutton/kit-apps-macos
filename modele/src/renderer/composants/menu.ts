import type { ElementMenu, PositionMenu } from "@commun/types";
import { appeler } from "../api";
import { positionSous } from "./choixMenu";

/**
 * Menu contextuel natif de macOS ; renvoie l'id de l'élément choisi, ou null. Sans `position`, il s'ouvre sous
 * le pointeur (clic droit) ; avec, à cet endroit (voir `sousElement`, pour un bouton qui ouvre un menu).
 */
export async function ouvrirMenu(elements: ElementMenu[], position?: PositionMenu): Promise<string | null> {
  const r = position ? await appeler("systeme:menu", elements, position) : await appeler("systeme:menu", elements);
  return r?.choix ?? null;
}

/** Position d'un menu ouvert sous un élément (bouton), aligné sur son bord gauche : au clic comme au clavier. */
export const sousElement = (element: Element): PositionMenu => positionSous(element.getBoundingClientRect());

export const SEPARATEUR: ElementMenu = { separateur: true };
