/**
 * Dossier surveillé dans l'interface : son état (dossier, préréglage, fichiers confiés, problème en cours).
 * chargerSurveillance() le lit, brancherSurveillance() le suit (ModuleApp.charger et ModuleApp.brancher) ;
 * le dialogue de surveillance s'ouvre par dialogueSurveillance.ecrire(true).
 */
import { appelerDe, ecouterDe } from "@interface/api";
import { creerMagasin } from "@interface/etat/magasin";
import type { EvenementsSurveillance, RequetesSurveillance } from "../commun/contrat";
import type { EtatSurveillance } from "../commun/types";

/** Requêtes de la brique (canaux « surveillance:… »). */
export const appelerSurveillance = appelerDe<RequetesSurveillance>();
const ecouter = ecouterDe<EvenementsSurveillance>();

export const surveillance = creerMagasin<EtatSurveillance>({ active: false, dossier: null, prereglageId: null, traites: 0, mode: null, erreur: null });

/** Dialogue « Dossier surveillé » ouvert. */
export const dialogueSurveillance = creerMagasin(false);

export async function chargerSurveillance(): Promise<void> {
  const r = await appelerSurveillance("surveillance:etat");
  if (r) surveillance.ecrire(r.etat);
}

export function brancherSurveillance(): () => void {
  return ecouter("surveillance:etat", (e) => surveillance.ecrire(e));
}

export const arreterSurveillance = () => appelerSurveillance("surveillance:arreter");
