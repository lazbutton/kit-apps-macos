/** La brique dans le catalogue des composants : la fiche d'un préréglage intégré factice (lecture seule). */
import type { SchemaObjet, Valeur } from "@commun/schema";
import type { SectionCatalogue } from "@interface/hote";
import type { Prereglage } from "../commun/prereglage";
import { FichePrereglage } from "./FichePrereglage";

const SCHEMA = {
  type: "objet",
  libelle: "Préréglage",
  champs: {
    cible: { type: "nombre", libelle: "Cible", defaut: -23, min: -40, max: -5, pas: 0.5, unite: "LUFS" },
    formats: {
      type: "liste",
      libelle: "Formats produits",
      min: 1,
      max: 3,
      defaut: [{ format: "wav" }],
      libelleAjout: "Ajouter un format",
      element: {
        type: "objet",
        libelle: "Format",
        champs: {
          format: {
            type: "choix",
            libelle: "Format",
            defaut: "wav",
            affichage: "segment",
            options: [
              { valeur: "wav", libelle: "WAV" },
              { valeur: "mp3", libelle: "MP3" },
            ],
          },
        },
      },
    },
  },
} as const satisfies SchemaObjet;

const EXEMPLE: Prereglage<Valeur<typeof SCHEMA>> = {
  id: "interview",
  nom: "Interview",
  description: "Parole, gain linéaire à −23 LUFS, aucune compression.",
  etiquette: "RADIO",
  integre: true,
  ordre: 1,
  cible: -23,
  formats: [{ format: "wav" }, { format: "mp3" }],
};

function Contenu() {
  return (
    <>
      <h3>Fiche d'un préréglage intégré (dans l'inspecteur)</h3>
      <div className="encart">
        <FichePrereglage prereglage={EXEMPLE} schema={SCHEMA} />
      </div>
    </>
  );
}

export const CATALOGUE_PREREGLAGES: SectionCatalogue = {
  titre: "Préréglages",
  source: "src/briques/prereglages",
  description:
    "Des « modes » nommés que l'utilisateur choisit, duplique et modifie : intégrés (lecture seule) ou personnels, paramètres décrits par un schéma de l'app. Aussi : SelecteurPrereglage pour l'en-tête.",
  Contenu,
};
