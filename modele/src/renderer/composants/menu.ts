import type { ElementMenu } from "@commun/types";
import { appeler } from "../api";

/** Menu contextuel natif de macOS ; renvoie l'id de l'élément choisi, ou null. */
export async function ouvrirMenu(elements: ElementMenu[]): Promise<string | null> {
  const r = await appeler("systeme:menu", elements);
  return r?.choix ?? null;
}

export const SEPARATEUR: ElementMenu = { separateur: true };
