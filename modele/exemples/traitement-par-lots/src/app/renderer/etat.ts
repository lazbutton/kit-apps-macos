/**
 * ⚠ PROPRE À L'APP — ce qui relie les briques entre elles dans l'interface de l'exemple : les fichiers
 * ajoutés partent avec le préréglage actif, et chaque action des menus de l'app (src/app/main/index.ts)
 * mène à la bonne brique.
 */
import { confirmerAnnulerTout } from "@briques/file-de-travaux/renderer/confirmations";
import {
  afficherSorties,
  ajouterTravaux,
  basculerPause,
  choisirFiltre,
  relancerEchecs,
  retirerTermines,
  type Filtre,
} from "@briques/file-de-travaux/renderer/etat";
import { dupliquerPrereglage, prereglageActifId } from "@briques/prereglages/renderer/etat";
import { dialogueSurveillance } from "@briques/surveillance/renderer/etat";
import { appeler } from "@interface/api";

/** Ajoute des fichiers ou des dossiers à la file avec le préréglage actif. */
export async function ajouterFichiers(chemins: string[]): Promise<void> {
  await ajouterTravaux(chemins, prereglageActifId());
}

export async function choisirEtAjouter(): Promise<void> {
  const r = await appeler("dialogue:choisir", { nature: "fichiers", titre: "Ajouter des fichiers" });
  if (r?.chemins.length) await ajouterFichiers(r.chemins);
}

export const ouvrirSurveillance = (): void => dialogueSurveillance.ecrire(true);

/** Actions des menus de l'app. */
export function surAction(action: string): void {
  if (action.startsWith("filtre:")) {
    choisirFiltre(action.slice(7) as Filtre);
    return;
  }
  switch (action) {
    case "ajouter":
      void choisirEtAjouter();
      break;
    case "surveiller":
      ouvrirSurveillance();
      break;
    case "nouveau-prereglage":
      void dupliquerPrereglage();
      break;
    case "pause":
      void basculerPause();
      break;
    case "relancer-echecs":
      void relancerEchecs();
      break;
    case "sorties":
      void afficherSorties();
      break;
    case "annuler-tout":
      // comme le bouton de la carte du lot : l'alerte dit combien de travaux seront annulés
      void confirmerAnnulerTout();
      break;
    case "nettoyer":
      void retirerTermines();
      break;
  }
}
