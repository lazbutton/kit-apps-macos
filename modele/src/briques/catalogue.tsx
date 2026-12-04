/**
 * Les briques dans le catalogue des composants (Présentation › Catalogue) : une section par brique, avec ce
 * qu'elle sait faire et ses composants d'interface, montrés avec des données factices. Les briques sans
 * interface y figurent aussi. Créer une brique = ajouter sa section ici (voir AGENTS.md).
 */
import type { SectionCatalogue } from "@interface/hote";
import { CATALOGUE_ECOUTE } from "./ecoute/renderer/catalogue";
import { CATALOGUE_FICHIERS } from "./fichiers/renderer/catalogue";
import { CATALOGUE_FILE_DE_TRAVAUX } from "./file-de-travaux/renderer/catalogue";
import { CATALOGUE_OUTILS_EXTERNES } from "./outils-externes/renderer/catalogue";
import { CATALOGUE_PREREGLAGES } from "./prereglages/renderer/catalogue";
import { CATALOGUE_SECRETS } from "./secrets/renderer/catalogue";

const sansInterface = (texte: string) => () => <p className="aide">{texte}</p>;

export const CATALOGUE_BRIQUES: SectionCatalogue[] = [
  CATALOGUE_FILE_DE_TRAVAUX,
  CATALOGUE_PREREGLAGES,
  CATALOGUE_FICHIERS,
  {
    titre: "Dossier surveillé",
    source: "src/briques/surveillance",
    description:
      "Traiter tout fichier qui arrive dans un dossier, une seule fois, une fois sa copie terminée ; volumes réseau scrutés, reprise après une déconnexion et au lancement.",
    Contenu: sansInterface("Composants : GroupeSurveillance (barre latérale), PastilleSurveillance (en-tête), DialogueSurveillance."),
  },
  CATALOGUE_OUTILS_EXTERNES,
  {
    titre: "Processus isolés",
    source: "src/briques/processus-isoles",
    description:
      "Faire tourner chaque traitement dans un processus à part (utilityProcess) : un plantage, une fuite de mémoire ou une boucle infinie n'atteint ni l'app ni les autres travaux.",
    Contenu: sansInterface("Sans interface : un réglage « Processus séparé » (CHAMP_ISOLER) à placer dans les réglages avancés."),
  },
  CATALOGUE_SECRETS,
  {
    titre: "Aperçus",
    source: "src/briques/apercus",
    description:
      "Montrer à l'interface les fichiers du disque (images, son, vidéo) par des adresses apercu://, seulement ceux que l'app déclare connus ; plages d'octets pour se déplacer dans un son ou une vidéo, conversion à la volée possible.",
    Contenu: sansInterface("Sans composant : <img src={piste.url}>, <audio>, <video> avec les adresses que donne urlApercu() dans le principal."),
  },
  CATALOGUE_ECOUTE,
];
