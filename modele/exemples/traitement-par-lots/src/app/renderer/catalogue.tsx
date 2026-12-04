/** ⚠ PROPRE À L'APP — ses vues dans le catalogue des composants (avec les données de l'app en cours). */
import { CadreDepot } from "@interface/composants/Depot";
import type { SectionCatalogue } from "@interface/hote";
import { AccueilFile, EnTeteCentre } from "./vues/Centre";

export const CATALOGUE_APP: SectionCatalogue[] = [
  {
    titre: "En-tête du centre",
    source: "src/app/renderer/vues/Centre.tsx",
    description: "Ce qui arrivera aux fichiers ajoutés : le préréglage actif et la destination.",
    Contenu: () => (
      <div className="rangee">
        <EnTeteCentre />
      </div>
    ),
  },
  {
    titre: "Accueil de la file vide",
    source: "src/app/renderer/vues/Centre.tsx",
    Contenu: () => (
      <div className="encart">
        <CadreDepot>
          <AccueilFile />
        </CadreDepot>
      </div>
    ),
  },
];
