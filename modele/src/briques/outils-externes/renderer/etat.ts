/**
 * État des outils externes, pour les réglages : chaque champ de chemin d'outil (`binaire` dans le schéma)
 * dit où l'outil a été trouvé, ou pourquoi il manque.
 *
 *   moduleApp.reglages.outils = etatOutils
 */
import { appelerDe } from "@interface/api";
import type { RequetesOutils } from "../commun/contrat";
import type { EtatBinaire } from "../commun/types";

const appeler = appelerDe<RequetesOutils>();

export async function etatOutils(): Promise<EtatBinaire[]> {
  return (await appeler("outils:etat"))?.outils ?? [];
}
