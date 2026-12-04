/** La brique dans le catalogue des composants : où vont les fichiers produits, avec les réglages par défaut. */
import { valeurParDefaut } from "@commun/schema";
import type { SectionCatalogue } from "@interface/hote";
import { SECTION_SORTIE } from "../commun/reglages";
import { ApercuSortie, BlocDestination, Destination } from "./Destination";

const SORTIE = valeurParDefaut(SECTION_SORTIE);

function Contenu() {
  return (
    <>
      <h3>Dans l'en-tête</h3>
      <div className="rangee">
        <Destination sortie={SORTIE} onClick={() => {}} />
      </div>
      <h3>Dans une fiche, puis dans les réglages</h3>
      <div className="encart">
        <BlocDestination sortie={SORTIE} etiquette="RADIO" prereglage="Interview" onReglages={() => {}} />
      </div>
      <div className="colonne">
        <ApercuSortie sortie={SORTIE} etiquette="RADIO" prereglage="Interview" />
      </div>
    </>
  );
}

export const CATALOGUE_FICHIERS: SectionCatalogue = {
  titre: "Fichiers",
  source: "src/briques/fichiers",
  description:
    "Entrées (dossiers parcourus, refus motivés) et sorties sûres : modèle de nom, suffixe plutôt qu'écrasement, écriture dans un temporaire puis renommage, espace disque vérifié, temporaires nettoyés après un arrêt brutal.",
  Contenu,
};
