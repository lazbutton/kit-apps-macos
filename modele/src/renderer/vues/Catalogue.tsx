/**
 * Catalogue des composants (Présentation › Catalogue des composants, ou npm run capture -- --catalogue) :
 * chaque composant du design system dans ses états, pour vérifier l'interface d'un coup d'œil.
 * Tout composant ajouté à DESIGN.md § 4 se montre ici.
 */
import { useState } from "react";
import type { SchemaObjet } from "@commun/schema";
import { valeurParDefaut } from "@commun/schema";
import { ETATS_ACTIFS, LIBELLES_ETATS, type EtatTravail, type Travail } from "@commun/types";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Champ, ChampChemin, ChampChoix, ChampNombre, ChampTexte, Interrupteur } from "../composants/Champs";
import { Dialogue } from "../composants/Dialogue";
import { FormulaireSchema } from "../composants/FormulaireSchema";
import { Icone, NOMS_ICONES } from "../composants/Icone";
import { Encadre } from "../composants/Encadre";
import { BadgeEtat, Etiquette, PastilleNiveau, Point, Progression } from "../composants/Indicateurs";
import { NomFichier } from "../composants/NomFichier";
import { Puce } from "../composants/Puce";
import { Onglets, Segment } from "../composants/Segment";
import { Vide } from "../composants/Vide";
import { toast } from "../etat/toasts";
import { Accueil, Destination, SelecteurPrereglage } from "./Centre";
import { LigneTravail } from "./LigneTravail";
import { Rapport } from "./Rapport";

const SCHEMA_DEMO = {
  type: "objet",
  libelle: "Démonstration",
  champs: {
    titre: { type: "texte", libelle: "Titre", defaut: "Interview du 26 novembre" },
    cible: { type: "nombre", libelle: "Cible", defaut: -23, min: -40, max: -5, pas: 0.5, unite: "LUFS" },
    passeHaut: { type: "nombre", libelle: "Passe-haut", optionnel: true, defaut: 70, min: 20, max: 300, pas: 1, unite: "Hz" },
    canaux: {
      type: "choix",
      libelle: "Canaux",
      defaut: "keep",
      affichage: "segment",
      options: [
        { valeur: "keep", libelle: "Conservés" },
        { valeur: "mono", libelle: "Mono" },
        { valeur: "stereo", libelle: "Stéréo" },
      ],
    },
    sortie: {
      type: "objet",
      libelle: "Sortie",
      champs: {
        format: {
          type: "choix",
          libelle: "Format",
          defaut: "wav",
          options: [
            { valeur: "wav", libelle: "WAV" },
            { valeur: "mp3", libelle: "MP3" },
            { valeur: "flac", libelle: "FLAC" },
          ],
        },
        dither: { type: "booleen", libelle: "Dither triangulaire", defaut: true },
        dossier: { type: "chemin", nature: "dossier", libelle: "Dossier", defaut: "" },
      },
    },
  },
} as const satisfies SchemaObjet;

const maintenant = Date.now();
function travailFactice(etat: EtatTravail, i: number): Travail {
  const fini = !ETATS_ACTIFS.includes(etat) && etat !== "attente";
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
    resume: fini && etat !== "erreur" && etat !== "annule" ? "−13,9 → −23,0 LUFS · pic −9,8 dBFS" : null,
    sorties: fini && etat !== "erreur" && etat !== "annule" ? ["/Users/moi/Exports/RADIO/ITW_RADIO_-23LUFS.wav", "/Users/moi/Exports/RADIO/ITW_RADIO_-23LUFS.mp3"] : [],
    controles:
      fini && etat !== "annule"
        ? [
            { id: "niveau", libelle: "Niveau intégré", niveau: "ok", mesure: "−23,0 LUFS", attendu: "−23 ± 0,5" },
            { id: "pic", libelle: "Pic vrai", niveau: etat === "attention" ? "attention" : "ok", mesure: "−0,6 dBTP", attendu: "≤ −1,0", detail: etat === "attention" ? "Limiteur appliqué : vérifiez à l'écoute." : undefined },
            { id: "lra", libelle: "Plage de loudness", niveau: "info", mesure: "2,7 LU" },
            ...(etat === "erreur" ? [{ id: "format", libelle: "Format de sortie", niveau: "erreur" as const, mesure: "44,1 kHz", attendu: "48 kHz" }] : []),
          ]
        : [],
    erreur: etat === "erreur" ? "Format de sortie non conforme : rien n'a été exporté." : null,
    codeErreur: etat === "erreur" ? "CONTROLE" : null,
    journal: fini
      ? ["10:42:03  analyse : Mesure", "10:42:05  traitement : Rendu WAV 1/2", "10:42:31  vérification", "10:42:33  terminé en 30 s"]
      : [],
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

export function Catalogue() {
  const [segment, setSegment] = useState<"un" | "deux" | "trois">("un");
  const [onglet, setOnglet] = useState<"rapport" | "prereglage">("rapport");
  const [texte, setTexte] = useState("Interview");
  const [nombre, setNombre] = useState(-23);
  const [choix, setChoix] = useState("wav");
  const [chemin, setChemin] = useState("/Users/moi/Exports");
  const [interrupteur, setInterrupteur] = useState(true);
  const [formulaire, setFormulaire] = useState<Record<string, unknown>>(valeurParDefaut(SCHEMA_DEMO));
  const [dialogue, setDialogue] = useState(false);
  const [choisi, setChoisi] = useState("demo-traitement");

  return (
    <div className="catalogue">
      <section>
        <h2>Boutons</h2>
        <div className="rangee">
          <Bouton variante="primaire" icone="plus" raccourci="⌘O">
            Ajouter
          </Bouton>
          <Bouton>Normal</Bouton>
          <Bouton icone="copier">Avec icône</Bouton>
          <Bouton variante="fantome" icone="dossier">
            Fantôme
          </Bouton>
          <Bouton variante="danger" icone="corbeille">
            Supprimer
          </Bouton>
          <Bouton disabled>Désactivé</Bouton>
          <Bouton petit>Petit</Bouton>
        </div>
        <div className="rangee">
          <BoutonIcone icone="montrer" titre="Afficher dans le Finder" />
          <BoutonIcone icone="stop" titre="Annuler" />
          <BoutonIcone icone="inspecteur" titre="Inspecteur" active />
          <BoutonIcone icone="fermer" titre="Fermer" petite />
          <kbd>⌘O</kbd>
          <kbd>⇧⌘K</kbd>
        </div>
      </section>

      <section>
        <h2>Segment et onglets</h2>
        <div className="rangee">
          <Segment
            etiquette="Exemple"
            valeur={segment}
            onChange={setSegment}
            options={[
              { valeur: "un", libelle: "Interview" },
              { valeur: "deux", libelle: "Live" },
              { valeur: "trois", libelle: "Émission" },
            ]}
          />
          <Segment
            etiquette="Exemple petit"
            petit
            valeur={segment}
            onChange={setSegment}
            options={[
              { valeur: "un", libelle: "Un" },
              { valeur: "deux", libelle: "Deux" },
              { valeur: "trois", libelle: "Trois" },
            ]}
          />
          <Segment
            etiquette="Filtre avec comptes"
            petit
            valeur={segment}
            onChange={setSegment}
            options={[
              { valeur: "un", libelle: "Tous", compte: 128 },
              { valeur: "deux", libelle: "En cours", compte: 12 },
              { valeur: "trois", libelle: "À vérifier", compte: 3 },
            ]}
          />
          <Onglets
            etiquette="Onglets"
            valeur={onglet}
            onChange={setOnglet}
            options={[
              { valeur: "rapport", libelle: "Rapport" },
              { valeur: "prereglage", libelle: "Préréglage" },
            ]}
          />
        </div>
      </section>

      <section>
        <h2>Champs</h2>
        <div className="colonne">
          <Champ libelle="Texte">
            <ChampTexte valeur={texte} onChange={setTexte} />
          </Champ>
          <Champ libelle="Nombre" aide="Curseur, valeur éditable (↑↓, Maj ×10) et unité.">
            <ChampNombre valeur={nombre} onChange={setNombre} min={-40} max={-5} pas={0.5} unite="LUFS" />
          </Champ>
          <Champ libelle="Liste">
            <ChampChoix
              etiquette="Liste"
              valeur={choix}
              onChange={setChoix}
              options={[
                { valeur: "wav", libelle: "WAV 48 kHz / 16 bits" },
                { valeur: "mp3", libelle: "MP3 320 kbit/s" },
              ]}
            />
          </Champ>
          <Champ libelle="Chemin">
            <ChampChemin nature="dossier" valeur={chemin} onChange={setChemin} />
          </Champ>
          <Champ libelle="Interrupteur">
            <div className="controle">
              <Interrupteur valeur={interrupteur} onChange={setInterrupteur} etiquette="Interrupteur" />
            </div>
          </Champ>
          <Champ libelle="Invalide" erreur="Le modèle doit contenir {nom}.">
            <ChampTexte valeur="sans jeton" onChange={() => {}} invalide mono />
          </Champ>
          <Champ libelle="Description" bloc>
            <ChampTexte valeur="Parole, gain linéaire à −23 LUFS, aucune compression." onChange={() => {}} long />
          </Champ>
        </div>
      </section>

      <section>
        <h2>Formulaire construit depuis un schéma</h2>
        <div className="encart">
          <FormulaireSchema cle="catalogue" mise="inspecteur" schema={SCHEMA_DEMO} valeur={formulaire} onChange={setFormulaire} />
        </div>
      </section>

      <section>
        <h2>Étiquettes, pastilles et progression</h2>
        <div className="rangee">
          <Etiquette>Interview</Etiquette>
          <Etiquette mono>RADIO</Etiquette>
          <Etiquette variante="ok">Prêt</Etiquette>
          <Etiquette variante="attention">À vérifier</Etiquette>
          <Etiquette variante="erreur">Erreur</Etiquette>
          <Etiquette variante="info">Info</Etiquette>
          <Etiquette variante="accent">Nouveau</Etiquette>
        </div>
        <div className="rangee">
          {ETATS.map((e) => (
            <span key={e} className="controle">
              <BadgeEtat etat={e} progression={e === "traitement" ? 0.42 : null} />
              <span className="aide">{LIBELLES_ETATS[e]}</span>
            </span>
          ))}
          <span className="controle">
            <BadgeEtat etat="attente" nouvelEssai />
            <span className="aide">Nouvel essai</span>
          </span>
        </div>
        <div className="rangee">
          <PastilleNiveau niveau="ok" />
          <PastilleNiveau niveau="info" />
          <PastilleNiveau niveau="attention" />
          <PastilleNiveau niveau="erreur" />
          <Point />
          <Point etat="ok" />
          <Point etat="attention" />
          <Point etat="erreur" />
          <Point etat="actif" />
        </div>
        <div className="colonne">
          <Progression valeur={0.42} />
          <Progression valeur={null} />
          <Progression valeur={0.64} className="epaisse" />
        </div>
      </section>

      <section>
        <h2>Compteurs-filtres (carte du lot)</h2>
        <div className="puces" role="radiogroup" aria-label="Exemple de filtres">
          <Puce libelle="Tous" compte={128} active />
          <Puce libelle="En cours" compte={12} point="actif" />
          <Puce libelle="Prêts" compte={109} point="ok" />
          <Puce libelle="À vérifier" compte={5} point="attention" />
          <Puce libelle="Erreurs" compte={2} point="erreur" />
        </div>
      </section>

      <section>
        <h2>Encadrés (résultat expliqué dans le rapport)</h2>
        <div className="colonne">
          <Encadre ton="ok" titre="Prêt : 2 fichiers produits et vérifiés">
            <p className="mono">−13,9 → −23,0 LUFS · pic −9,8 dBFS</p>
          </Encadre>
          <Encadre ton="attention" titre="Produit, mais à vérifier">
            <ul>
              <li>Pic vrai : −0,6 dBTP — limiteur appliqué, vérifiez à l'écoute.</li>
            </ul>
          </Encadre>
          <Encadre
            ton="erreur"
            titre="Rien n'a été produit"
            action={
              <Bouton petit icone="relancer">
                Relancer
              </Bouton>
            }
          >
            <p>Disque plein « Traités » : libérez de la place ou choisissez un autre dossier de sortie.</p>
            <Etiquette variante="erreur" mono>
              ENOSPC
            </Etiquette>
          </Encadre>
          <Encadre
            titre="En attente : 3 fichiers passent avant lui"
            action={
              <Bouton petit icone="fleche-haut">
                Traiter en premier
              </Bouton>
            }
          />
        </div>
      </section>

      <section>
        <h2>En-tête du centre et nom de fichier tronqué au milieu</h2>
        <div className="rangee">
          <SelecteurPrereglage />
          <Destination onClick={() => {}} />
        </div>
        <div className="etroit">
          <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.wav" />
          <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.mp3" />
        </div>
      </section>

      <section>
        <h2>File de travaux (un travail par état, puis une erreur passagère en attente d'un nouvel essai)</h2>
        <div className="encart">
          <ul className="travaux" role="listbox" aria-label="Exemple de file">
            {ETATS.map((e, i) => (
              <LigneTravail key={e} travail={travailFactice(e, i)} choisi={choisi === `demo-${e}`} onChoisir={setChoisi} />
            ))}
            <LigneTravail travail={NOUVEL_ESSAI} choisi={choisi === NOUVEL_ESSAI.id} onChoisir={setChoisi} />
          </ul>
        </div>
      </section>

      <section>
        <h2>Rapport</h2>
        <div className="encart">
          <Rapport travail={travailFactice("attention", 5)} />
        </div>
      </section>

      <section>
        <h2>Accueil (file vide) et état vide</h2>
        <div className="encart">
          <Accueil onSurveiller={() => {}} />
        </div>
        <div className="encart">
          <Vide icone="loupe" actions={<Bouton petit>Tout afficher</Bouton>}>
            Aucun fichier à vérifier.
          </Vide>
        </div>
      </section>

      <section>
        <h2>Toasts et dialogue</h2>
        <div className="rangee">
          <Bouton onClick={() => toast("Réglages enregistrés.", "ok")}>Toast réussite</Bouton>
          <Bouton onClick={() => toast("3 fichiers prêts · 1 à vérifier", "info", { detail: "Lot terminé en 2 min 05 s" })}>Toast info</Bouton>
          <Bouton onClick={() => toast("2 éléments ignorés", "attention", { detail: "notes.txt : format non pris en charge" })}>Toast attention</Bouton>
          <Bouton onClick={() => toast("ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages.", "erreur")}>Toast erreur</Bouton>
          <Bouton onClick={() => toast("Préréglage supprimé.", "info", { action: { libelle: "Annuler", fn: () => toast("Rétabli.", "ok") } })}>
            Toast avec action
          </Bouton>
          <Bouton onClick={() => setDialogue(true)}>Ouvrir un dialogue</Bouton>
        </div>
        {dialogue && (
          <Dialogue
            titre="Dialogue"
            onFermer={() => setDialogue(false)}
            pied={
              <>
                <Bouton onClick={() => setDialogue(false)}>Annuler</Bouton>
                <Bouton variante="primaire" onClick={() => setDialogue(false)}>
                  Enregistrer
                </Bouton>
              </>
            }
          >
            <section>
              <h3>Section</h3>
              <Champ libelle="Libellé large" large>
                <ChampTexte valeur={texte} onChange={setTexte} />
              </Champ>
              <Champ libelle="Option" large>
                <div className="controle">
                  <Interrupteur valeur={interrupteur} onChange={setInterrupteur} />
                </div>
              </Champ>
            </section>
          </Dialogue>
        )}
      </section>

      <section>
        <h2>Boîte de demande (app qui dialogue avec une IA)</h2>
        <div className="boite">
          <textarea rows={2} placeholder="Écrivez une demande… (Entrée pour envoyer)" />
          <div className="boite-pied">
            <Segment
              etiquette="Mode"
              petit
              valeur={segment}
              onChange={setSegment}
              options={[
                { valeur: "un", libelle: "Créer" },
                { valeur: "deux", libelle: "Retoucher" },
              ]}
            />
            <span className="modele mono">claude-sonnet</span>
            <button className="envoyer" type="button" title="Envoyer (Entrée)" aria-label="Envoyer">
              <Icone nom="fleche-haut" />
            </button>
          </div>
        </div>
        <div className="rangee">
          <div className="suggestions">
            <button type="button">Une première idée</button>
            <button type="button">Un autre essai</button>
          </div>
        </div>
      </section>

      <section>
        <h2>Aperçu (image, forme d'onde…)</h2>
        <div className="rangee">
          <div className="cadre">
            <Vide icone="onde" />
          </div>
          <div className="cadre calcul">
            <Progression valeur={null} />
            <Vide icone="onde" />
          </div>
        </div>
      </section>

      <section>
        <h2>Icônes</h2>
        <div className="rangee">
          {NOMS_ICONES.map((n) => (
            <span key={n} title={n}>
              <Icone nom={n} />
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
