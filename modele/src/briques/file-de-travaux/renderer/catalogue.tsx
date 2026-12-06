/** La brique dans le catalogue des composants, avec des travaux factices (un par état). */
import { useState } from "react";
import type { SectionCatalogue } from "@interface/hote";
import { ETATS_ACTIFS, LIBELLES_ETATS, type EtatTravail, type Travail } from "../commun/types";
import { BadgeTravail } from "./BadgeTravail";
import { LigneTravail } from "./LigneTravail";
import { Rapport } from "./Rapport";

const maintenant = Date.now();

export function travailFactice(etat: EtatTravail, i: number): Travail {
  const fini = !ETATS_ACTIFS.includes(etat) && etat !== "attente";
  const produit = fini && etat !== "erreur" && etat !== "annule";
  return {
    id: `demo-${etat}`,
    entree: `/Users/moi/Exports/ITW ${i + 1} - l'émission du 26 novembre.wav`,
    nom: `ITW ${i + 1} - l'émission du 26 novembre.wav`,
    taille: 48_000_000 + i * 3_100_000,
    prereglageId: "interview",
    prereglageNom: "Interview",
    origine: i % 2 ? "surveillance" : "manuel",
    etat,
    etape: etat === "traitement" ? "Rendu WAV 1/2" : etat === "analyse" ? "Mesure" : null,
    progression: etat === "traitement" ? 0.42 : null,
    infos: [
      { libelle: "Durée", valeur: "32:07", ligne: true },
      { libelle: "Format", valeur: "MP3 · 48 kHz · stéréo" },
    ],
    resume: produit ? "−13,9 → −23,0 LUFS · pic −9,8 dBFS" : null,
    sorties: produit ? ["/Users/moi/Exports/RADIO/ITW_RADIO_-23LUFS.wav", "/Users/moi/Exports/RADIO/ITW_RADIO_-23LUFS.mp3"] : [],
    controles:
      fini && etat !== "annule"
        ? [
            { id: "niveau", libelle: "Niveau intégré", niveau: "ok", mesure: "−23,0 LUFS", attendu: "−23 ± 0,5" },
            {
              id: "pic",
              libelle: "Pic vrai",
              niveau: etat === "attention" ? "attention" : "ok",
              mesure: "−0,6 dBTP",
              attendu: "≤ −1,0",
              detail: etat === "attention" ? "Limiteur appliqué : vérifiez à l'écoute." : undefined,
            },
            { id: "lra", libelle: "Plage de loudness", niveau: "info", mesure: "2,7 LU" },
            ...(etat === "erreur" ? [{ id: "format", libelle: "Format de sortie", niveau: "erreur" as const, mesure: "44,1 kHz", attendu: "48 kHz" }] : []),
          ]
        : [],
    erreur: etat === "erreur" ? "Format de sortie non conforme : rien n'a été exporté." : null,
    codeErreur: etat === "erreur" ? "CONTROLE" : null,
    journal: fini ? ["10:42:03  analyse : Mesure", "10:42:05  traitement : Rendu WAV 1/2", "10:42:31  vérification", "10:42:33  terminé en 30 s"] : [],
    tentative: 1,
    reprise: false,
    ordre: i,
    lot: null,
    disponibleLe: null,
    ajouteLe: maintenant - 600_000,
    debuteLe: etat === "attente" ? null : maintenant - 300_000,
    finiLe: fini ? maintenant - 120_000 + i * 1000 : null,
  };
}

const ETATS: EtatTravail[] = ["attente", "analyse", "traitement", "verification", "ok", "attention", "erreur", "annule"];

/** Erreur passagère (volume réseau) : le travail attend sa nouvelle tentative. */
const NOUVEL_ESSAI: Travail = {
  ...travailFactice("attente", 8),
  id: "demo-nouvel-essai",
  erreur: "La connexion au volume réseau a été coupée.",
  codeErreur: "ECONNRESET",
  tentative: 2,
  disponibleLe: maintenant + 4000,
};

function Contenu() {
  const [choisi, setChoisi] = useState("demo-traitement");
  return (
    <>
      <h3>Badges des états</h3>
      <div className="rangee">
        {ETATS.map((e) => (
          <span key={e} className="controle">
            <BadgeTravail etat={e} progression={e === "traitement" ? 0.42 : null} />
            <span className="aide">{LIBELLES_ETATS[e]}</span>
          </span>
        ))}
        <span className="controle">
          <BadgeTravail etat="attente" nouvelEssai />
          <span className="aide">Nouvel essai</span>
        </span>
      </div>

      <h3>Lignes de la file (un travail par état, puis une erreur passagère en attente d'un nouvel essai)</h3>
      <div className="encart">
        <ul className="travaux" role="listbox" tabIndex={0} aria-label="Exemple de file" aria-activedescendant={choisi ? `travail-${choisi}` : undefined}>
          {ETATS.map((e, i) => (
            <LigneTravail key={e} travail={travailFactice(e, i)} choisi={choisi === `demo-${e}`} onChoisir={setChoisi} />
          ))}
          <LigneTravail travail={NOUVEL_ESSAI} choisi={choisi === NOUVEL_ESSAI.id} onChoisir={setChoisi} />
        </ul>
      </div>

      <h3>Rapport d'un travail (dans l'inspecteur)</h3>
      <div className="encart">
        <Rapport travail={travailFactice("attention", 5)} />
      </div>
    </>
  );
}

export const CATALOGUE_FILE_DE_TRAVAUX: SectionCatalogue = {
  titre: "File de travaux",
  source: "src/briques/file-de-travaux",
  description:
    "Traiter des éléments un par un ou par lots, sans surveillance : file persistante, progression, annulation, nouvelles tentatives, rapport par élément. Aussi : CarteLot (avancement et filtres du lot) et ListeTravaux (liste virtuelle).",
  Contenu,
};
