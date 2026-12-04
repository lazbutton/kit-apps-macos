/** ⚠ PROPRE À L'APP — les vues de l'app dans le catalogue des composants, avec des sons factices. */
import { useState } from "react";
import type { Son } from "@app/commun/types";
import { Ligne, ListeLignes } from "@interface/composants/Lignes";
import { Badge } from "@interface/composants/Indicateurs";
import type { SectionCatalogue } from "@interface/hote";
import { depuis } from "@commun/format";
import { resumeSon } from "./vues/Sons";

const MAINTENANT = Date.now();
const son = (nom: string, format: string, taille: number, heures: number, dossier: string): Son => ({
  chemin: `/Users/moi/Music/Sons/${dossier}/${nom}`,
  url: "",
  nom,
  format,
  taille,
  modifie: MAINTENANT - heures * 3_600_000,
  racine: "/Users/moi/Music/Sons",
  dossier,
});
const SONS = [
  son("Refrain v3.wav", "WAV", 12_400_000, 0.2, "Maquettes"),
  son("Basse — prise 2.aif", "AIFF", 8_100_000, 5, "Prises"),
  son("Ambiance.mp3", "MP3", 2_300_000, 960, ""),
];

function Contenu() {
  const [choisi, setChoisi] = useState<string | null>(SONS[0].chemin);
  return (
    <ListeLignes
      etiquette="Sons"
      elements={SONS}
      cle={(s) => s.chemin}
      choisi={choisi}
      onChoisir={setChoisi}
      rendu={(s, estChoisi) => (
        <Ligne
          debut={estChoisi ? <Badge actif progression={0.35} icone="pause" titre="Mettre en pause" /> : <Badge icone="lecture" titre="Écouter" />}
          titre={s.nom.replace(/\.[^.]+$/, "")}
          detail={resumeSon(s)}
          fin={depuis(s.modifie)}
        />
      )}
    />
  );
}

export const CATALOGUE_APP: SectionCatalogue[] = [
  {
    titre: "Liste des sons",
    source: "src/app/renderer/vues/Sons.tsx",
    description: "Une ligne par son : badge d'écoute (l'anneau suit l'écoute en cours), nom, format, taille et dossier, date en bref.",
    Contenu,
  },
];
