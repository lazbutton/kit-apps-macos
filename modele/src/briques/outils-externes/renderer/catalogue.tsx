/** La brique dans le catalogue des composants : les champs de chemin des outils, l'un trouvé, l'autre absent. */
import { useState } from "react";
import { valeurParDefaut, type SchemaObjet } from "@commun/schema";
import { FormulaireSchema } from "@interface/composants/FormulaireSchema";
import type { SectionCatalogue } from "@interface/hote";
import { sectionOutils } from "../commun/reglages";

const SCHEMA = {
  type: "objet",
  libelle: "Réglages",
  champs: {
    binaires: sectionOutils({
      ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] },
      ffprobe: { libelle: "ffprobe", systeme: ["ffprobe"] },
    }),
  },
} as const satisfies SchemaObjet;

const OUTILS = [
  { nom: "ffmpeg", chemin: "/opt/homebrew/bin/ffmpeg", origine: "systeme" as const },
  { nom: "ffprobe", chemin: null, origine: null, erreur: "ffprobe introuvable : installez-le (Homebrew) ou indiquez son chemin." },
];

function Contenu() {
  const [valeur, setValeur] = useState<Record<string, unknown>>(valeurParDefaut(SCHEMA));
  return (
    <div className="encart dialogue-corps">
      <FormulaireSchema cle="catalogue.outils" mise="dialogue" schema={SCHEMA} valeur={valeur} onChange={setValeur} outils={OUTILS} />
    </div>
  );
}

export const CATALOGUE_OUTILS_EXTERNES: SectionCatalogue = {
  titre: "Outils externes",
  source: "src/briques/outils-externes",
  description:
    "Lancer ffmpeg & co. sans shell, chacun dans son groupe de processus : annulation, délai, signes de vie, progression lue dans leur sortie ; les trouver (réglages, paquet embarqué, Homebrew, PATH) ; les arrêter si l'app est tuée.",
  Contenu,
};
