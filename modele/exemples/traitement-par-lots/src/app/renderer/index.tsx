/**
 * ⚠ PROPRE À L'APP — interface de l'exemple « traitement par lots », telle que le cœur la reçoit (voir
 * src/renderer/hote.ts) : elle charge l'état des briques qu'elle branche et s'y abonne, traite ses actions
 * de menu, reçoit les fichiers ouverts depuis le Finder et complète le dialogue des réglages.
 */
import type { ReglagesSortie } from "@briques/fichiers/commun/reglages";
import { ApercuSortie } from "@briques/fichiers/renderer/Destination";
import { brancherTravaux, chargerTravaux, selection } from "@briques/file-de-travaux/renderer/etat";
import { etatOutils } from "@briques/outils-externes/renderer/etat";
import { brancherPrereglages, chargerPrereglages, choixPrereglage, usePrereglageActif } from "@briques/prereglages/renderer/etat";
import { SectionSecrets } from "@briques/secrets/renderer/SectionSecrets";
import { brancherSurveillance, chargerSurveillance } from "@briques/surveillance/renderer/etat";
import { SECRETS } from "@app/commun/traitement";
import type { ModuleApp } from "@interface/hote";
import { App } from "./App";
import { CATALOGUE_APP } from "./catalogue";
import { ajouterFichiers, surAction } from "./etat";

/** Dans les réglages, sous « Fichiers produits » : un exemple de nom avec le préréglage actif. */
function ApercuReglages({ sortie }: { sortie: ReglagesSortie }) {
  const p = usePrereglageActif();
  return p ? <ApercuSortie sortie={sortie} etiquette={p.etiquette} prereglage={p.nom} /> : null;
}

export const moduleApp: ModuleApp = {
  App,
  charger: async () => {
    await Promise.all([chargerPrereglages(), chargerTravaux(), chargerSurveillance()]);
  },
  brancher: () => {
    const arrets = [
      brancherPrereglages(),
      brancherTravaux(),
      brancherSurveillance(),
      // choisir un préréglage (même celui qui l'était) referme le rapport ouvert : l'inspecteur le montre
      choixPrereglage.abonner(() => selection.ecrire(null)),
    ];
    return () => arrets.forEach((arreter) => arreter());
  },
  surAction,
  surFichiersOuverts: (chemins) => void ajouterFichiers(chemins),
  reglages: {
    apres: (r) => ({ sortie: <ApercuReglages sortie={r.sortie} /> }),
    sections: <SectionSecrets declarations={SECRETS} />,
    outils: etatOutils,
  },
  catalogue: CATALOGUE_APP,
};
