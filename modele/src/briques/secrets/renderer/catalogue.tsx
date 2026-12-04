/** La brique dans le catalogue des composants : deux secrets factices, l'un enregistré, l'autre non. */
import type { SectionCatalogue } from "@interface/hote";
import { ChampSecret } from "./SectionSecrets";

function Contenu() {
  return (
    <div className="colonne">
      <ChampSecret declaration={{ nom: "cle_api", libelle: "Clé d'API" }} etat={{ present: true, masque: "sk-ant-…a1b2" }} onChange={() => {}} />
      <ChampSecret declaration={{ nom: "jeton", libelle: "Jeton du service", aide: "Créé dans votre compte, rubrique Développeurs." }} onChange={() => {}} />
    </div>
  );
}

export const CATALOGUE_SECRETS: SectionCatalogue = {
  titre: "Secrets",
  source: "src/briques/secrets",
  description: "Clés d'API et jetons chiffrés par le trousseau macOS, saisis dans les réglages, jamais renvoyés en clair à l'interface ni écrits dans le journal.",
  Contenu,
};
