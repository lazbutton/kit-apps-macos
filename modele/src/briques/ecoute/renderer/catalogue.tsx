/** La brique dans le catalogue des composants : la barre du lecteur, avec une forme d'onde factice. */
import { useState } from "react";
import type { SectionCatalogue } from "@interface/hote";
import { BoutonIcone } from "@interface/composants/Boutons";
import { FormeOnde } from "@interface/composants/FormeOnde";
import { AideClavier } from "@interface/composants/Touche";
import { BarreLecteur, LecteurVide, TempsLecteur } from "./LecteurAudio";

// un morceau qui monte, retombe, puis repart : de quoi voir la forme d'onde
const PICS = Array.from({ length: 240 }, (_, i) => {
  const enveloppe = i < 40 ? i / 40 : i < 150 ? 0.9 : i < 170 ? 0.35 : 0.8;
  return Math.max(0.05, enveloppe * (0.55 + 0.45 * Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.13))));
});
const DUREE = 205;

function Contenu() {
  const [t, setT] = useState(72);
  const [enLecture, setEnLecture] = useState(false);
  return (
    <div className="colonne">
      <BarreLecteur
        titre="Mix final"
        detail="Album · WAV"
        enLecture={enLecture}
        onBasculer={() => setEnLecture((e) => !e)}
        onde={<FormeOnde pics={PICS} progression={t / DUREE} onChercher={(f) => setT(Math.round(f * DUREE))} etiquette="Position dans « Mix final »" />}
        temps={<TempsLecteur t={t} duree={DUREE} />}
        actions={<BoutonIcone icone="dossier" titre="Afficher dans le Finder" />}
      />
      <BarreLecteur titre="Prise 3" detail="Session · CAF" enLecture={false} onBasculer={() => {}} erreur="Impossible d'écouter « Prise 3.caf » : macOS ne sait pas lire ce fichier." onde={null} temps={<TempsLecteur t={0} duree={0} />} />
      <LecteurVide>
        <AideClavier aides={[{ touches: ["Espace"], libelle: "écouter" }, { touches: ["←", "→"], libelle: "reculer, avancer" }]} />
      </LecteurVide>
    </div>
  );
}

export const CATALOGUE_ECOUTE: SectionCatalogue = {
  titre: "Écoute",
  source: "src/briques/ecoute",
  description:
    "Pré-écouter des fichiers audio : une seule balise <audio>, la forme d'onde calculée une fois puis gardée, les formats que Chromium refuse (AIFF, CAF, Apple Lossless) convertis le temps de l'écoute ; la barre du lecteur (LecteurAudio), l'avancement d'un élément (useAvancement) pour l'anneau de son badge.",
  Contenu,
};
