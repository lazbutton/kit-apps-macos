/** Canaux de la brique outils externes : l'état des outils, affiché dans les réglages. */
import { gererDe } from "@principal/ipc";
import type { RequetesOutils } from "../commun/contrat";
import type { Outils } from "./binaires";

export function brancherCanauxOutils<N extends string>(outils: Outils<N>, personnalises: () => Partial<Record<string, string>>): void {
  const gerer = gererDe<RequetesOutils>();
  gerer("outils:etat", () => ({ outils: outils.etats(personnalises()) }));
}
