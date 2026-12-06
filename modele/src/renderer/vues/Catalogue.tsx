/**
 * Catalogue des composants et des briques (Présentation › Catalogue, ou npm run capture -- --catalogue) :
 * chaque composant du cœur dans ses états, les gabarits, chaque brique avec des données factices, puis les
 * vues de l'app (ModuleApp.catalogue). C'est là qu'on pioche, et qu'on vérifie l'interface d'un coup d'œil.
 * Tout composant ajouté à DESIGN.md § 4 se montre ici.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { moduleApp } from "@app/renderer";
import { CATALOGUE_BRIQUES } from "@briques/catalogue";
import { valeurParDefaut, type SchemaObjet } from "@commun/schema";
import { Accueil } from "../composants/Accueil";
import { Bouton, BoutonIcone, BoutonRond } from "../composants/Boutons";
import { Champ, ChampChemin, ChampChoix, ChampNombre, ChampTexte, Interrupteur } from "../composants/Champs";
import { Chiffres } from "../composants/Chiffres";
import { CadreDepot } from "../composants/Depot";
import { Dialogue } from "../composants/Dialogue";
import { BarreLaterale, Disposition, ElementBarre, GroupeBarre, InfoEntete, ListeBarre, Principal, Selecteur } from "../composants/Disposition";
import { Encadre } from "../composants/Encadre";
import { EnTeteFiche, ListeInfos } from "../composants/Fiche";
import { FormeOnde } from "../composants/FormeOnde";
import { FormulaireSchema } from "../composants/FormulaireSchema";
import { Icone, NOMS_ICONES, type NomIcone } from "../composants/Icone";
import { Badge, Etiquette, PastilleNiveau, Point, Progression } from "../composants/Indicateurs";
import { EcranErreur } from "../composants/LimiteErreur";
import { Ligne, ListeLignes } from "../composants/Lignes";
import { NomFichier } from "../composants/NomFichier";
import { Puce } from "../composants/Puce";
import { ChampRecherche } from "../composants/Recherche";
import { Section } from "../composants/Section";
import { Onglets, Segment } from "../composants/Segment";
import { AideClavier, Touche } from "../composants/Touche";
import { Vide } from "../composants/Vide";
import { vue } from "../etat/coeur";
import { toast } from "../etat/toasts";
import type { SectionCatalogue } from "../hote";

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

// ------------------------------------------------------------------ composants du cœur

function Boutons() {
  return (
    <>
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
    </>
  );
}

function Segments() {
  const [segment, setSegment] = useState<"un" | "deux" | "trois">("un");
  const [onglet, setOnglet] = useState<"rapport" | "prereglage">("rapport");
  return (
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
  );
}

function Champs() {
  const [texte, setTexte] = useState("Interview");
  const [nombre, setNombre] = useState(-23);
  const [choix, setChoix] = useState("wav");
  const [chemin, setChemin] = useState("/Users/moi/Exports");
  const [interrupteur, setInterrupteur] = useState(true);
  return (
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
  );
}

function Formulaire() {
  const [valeur, setValeur] = useState<Record<string, unknown>>(valeurParDefaut(SCHEMA_DEMO));
  return (
    <div className="encart">
      <FormulaireSchema cle="catalogue" mise="inspecteur" schema={SCHEMA_DEMO} valeur={valeur} onChange={setValeur} />
    </div>
  );
}

function Indicateurs() {
  return (
    <>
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
        <Badge icone="horloge" titre="En attente" />
        <Badge actif titre="En cours, durée inconnue" />
        <Badge actif progression={0.42} titre="En cours : 42 %" />
        <Badge ton="ok" icone="ok" titre="Prêt" />
        <Badge ton="attention" icone="attention" titre="À vérifier" />
        <Badge ton="erreur" icone="erreur" titre="Erreur" />
        <Badge icone="annule" titre="Annulé" />
        <Badge icone="lecture" titre="Écouter (cliquable)" onClick={() => toast("Badge cliqué")} />
        <Badge actif progression={0.64} icone="pause" titre="Mettre en pause (anneau avec icône)" onClick={() => toast("Badge cliqué")} />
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
        <Progression valeur={0.64} epaisse />
        <Progression valeur={0.64} epaisse enPause />
      </div>
    </>
  );
}

function Puces() {
  const [active, setActive] = useState("tous");
  const puces = [
    { id: "tous", libelle: "Tous", compte: 128 },
    { id: "actifs", libelle: "En cours", compte: 12, point: "actif" as const },
    { id: "ok", libelle: "Prêts", compte: 109, point: "ok" as const },
    { id: "attention", libelle: "À vérifier", compte: 5, point: "attention" as const },
    { id: "erreur", libelle: "Erreurs", compte: 2, point: "erreur" as const },
  ];
  return (
    <div className="puces" role="radiogroup" aria-label="Exemple de filtres">
      {puces.map((p) => (
        <Puce key={p.id} libelle={p.libelle} compte={p.compte} point={p.point} active={active === p.id} onClick={() => setActive(p.id)} />
      ))}
    </div>
  );
}

function Encadres() {
  return (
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
  );
}

function EnTete() {
  return (
    <>
      <div className="rangee">
        <Selecteur icone="curseurs" libelle="Interview" titre="Ce qui s'applique (mode, projet, préréglage…)" onClick={() => {}} />
        <InfoEntete icone="dossier" titre="Une précision discrète, qui mène à son réglage">
          Fichiers produits dans « Traités »
        </InfoEntete>
      </div>
      <div className="etroit">
        <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.wav" />
        <NomFichier nom="ITW 3 - l'émission du 26 novembre_RADIO.mp3" />
      </div>
    </>
  );
}

function Barre() {
  const [actif, setActif] = useState("notes");
  const elements: { id: string; icone: NomIcone; libelle: string; note?: number }[] = [
    { id: "notes", icone: "fichier", libelle: "Toutes les notes", note: 42 },
    { id: "archives", icone: "archive", libelle: "Archives", note: 7 },
  ];
  return (
    <div className="encart etroit barre-exemple">
      <GroupeBarre titre="Bibliothèque" action={<BoutonIcone icone="plus" titre="Nouveau dossier" petite />}>
        <ListeBarre etiquette="Bibliothèque" choix>
          {elements.map((e) => (
            <ElementBarre
              key={e.id}
              icone={e.icone}
              libelle={e.libelle}
              note={e.note}
              actif={actif === e.id}
              onClick={() => setActif(e.id)}
              actions={<BoutonIcone icone="points" titre="Renommer, supprimer…" petite />}
            />
          ))}
        </ListeBarre>
      </GroupeBarre>
      <GroupeBarre titre="Synchronisation">
        <ListeBarre>
          <ElementBarre icone="attention" alerte libelle="Serveur injoignable" titre="Nouvel essai dans 30 s" />
        </ListeBarre>
      </GroupeBarre>
      <GroupeBarre titre="Étiquettes">
        <ListeBarre vide="Aucune étiquette." />
      </GroupeBarre>
    </div>
  );
}

function Fiche() {
  const [titre, setTitre] = useState("Compte rendu du 26 novembre");
  return (
    <div className="encart">
      <EnTeteFiche
        titre={titre}
        renommer={{
          titre: "Renommer le document",
          verifier: (nom) => (nom.includes("/") ? "Le nom ne peut pas contenir « / »." : null),
          onValider: (nom) => {
            setTitre(nom);
            toast(`Renommé en « ${nom} ».`, "ok");
            return true;
          },
          aide: "Le fichier est renommé dans le Finder.",
        }}
        badge={<Badge ton="ok" icone="ok" titre="Publié" />}
        etiquettes={<Etiquette variante="accent">Nouveau</Etiquette>}
        ligne={
          <>
            <span>Publié</span>
            <span>10:42</span>
            <span>3 min de lecture</span>
          </>
        }
        actions={
          <>
            <Bouton petit icone="montrer">
              Afficher dans le Finder
            </Bouton>
            <Bouton petit variante="fantome" icone="copier">
              Copier
            </Bouton>
          </>
        }
      >
        <Encadre ton="ok" titre="Publié et vérifié" />
      </EnTeteFiche>
      <Section cle="catalogue.fiche" titre="Informations">
        <ListeInfos
          infos={[
            { libelle: "Fichier", valeur: "/Users/moi/Notes/compte-rendu.md", mono: true },
            { libelle: "Taille", valeur: "12 Ko" },
            { libelle: "Modifié", valeur: "aujourd'hui à 10:42" },
          ]}
        />
      </Section>
      <Section cle="catalogue.fiche.journal" titre="Journal" compte={2} ouverte={false}>
        <pre className="journal">{"10:42:03  enregistré\n10:42:05  publié"}</pre>
      </Section>
    </div>
  );
}

function Accueils() {
  return (
    <>
      <div className="encart">
        <CadreDepot>
          <Accueil
            icone="deposer"
            titre="Déposez des fichiers ou des dossiers"
            points={[
              { icone: "cadenas", texte: "Les originaux ne sont jamais modifiés." },
              { icone: "ok", texte: "Chaque résultat est vérifié et classé : prêt, à vérifier ou en erreur." },
            ]}
            actions={
              <Bouton icone="plus" onClick={() => {}}>
                Choisir des fichiers…
              </Bouton>
            }
            note="Tous les fichiers, et les dossiers (parcourus en entier)"
          >
            Ils seront traités avec <strong>Interview</strong>.
          </Accueil>
        </CadreDepot>
      </div>
      <div className="encart">
        <Vide icone="loupe" actions={<Bouton petit>Tout afficher</Bouton>}>
          Aucun fichier à vérifier.
        </Vide>
      </div>
    </>
  );
}

// une vraie erreur de rendu ressemble à ceci (message du moteur JavaScript, en anglais)
const ERREUR_DEMO = new TypeError("Cannot read properties of undefined (reading 'duree')");

function EcranErreurDemo() {
  return (
    <div className="encart">
      <EcranErreur erreur={ERREUR_DEMO} onRecharger={() => toast("Ici, l'interface serait rechargée.")} />
    </div>
  );
}

const LIGNES_DEMO = [
  { id: "a", nom: "Compte rendu du 26 novembre", detail: "Publié · 3 min de lecture", fin: "il y a 2 h", ton: "ok" as const, icone: "ok" as const },
  { id: "b", nom: "Interview de Léa Martin", detail: "À vérifier · 12 Mo", fin: "hier", ton: "attention" as const, icone: "attention" as const },
  { id: "c", nom: "Journal de la semaine", detail: "Brouillon", fin: "12 nov.", ton: undefined, icone: "horloge" as const },
];

function Lignes() {
  const [texte, setTexte] = useState("");
  const [choisi, setChoisi] = useState<string | null>("b");
  const elements = LIGNES_DEMO.filter((e) => e.nom.toLowerCase().includes(texte.toLowerCase()));
  return (
    <>
      <div className="rangee">
        <ChampRecherche valeur={texte} onChange={setTexte} placeholder="Rechercher" raccourci="⌘F" />
      </div>
      <div className="encart">
        <ListeLignes
          etiquette="Exemple de liste"
          elements={elements}
          cle={(e) => e.id}
          choisi={choisi}
          onChoisir={setChoisi}
          onActiver={(e) => toast(`Ouvrir « ${e.nom} »`)}
          onEspace={(e) => toast(`Espace sur « ${e.nom} »`)}
          vide={<Vide icone="loupe">Aucun résultat.</Vide>}
          rendu={(e) => (
            <Ligne
              debut={<Badge ton={e.ton} icone={e.icone} />}
              titre={e.nom}
              detail={e.detail}
              fin={e.fin}
              actions={<BoutonIcone icone="montrer" petite titre="Afficher dans le Finder" />}
            />
          )}
        />
      </div>
    </>
  );
}

/** Crêtes factices : quelques phrases musicales, une attaque, une fin qui s'éteint. */
function picsDemo(n: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const x = i / n;
    const enveloppe = Math.min(1, x * 12) * Math.min(1, (1 - x) * 6);
    const phrase = 0.55 + 0.45 * Math.abs(Math.sin(x * Math.PI * 7));
    const grain = 0.6 + 0.4 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1414));
    return enveloppe * phrase * grain;
  });
}

function Lecture() {
  const [position, setPosition] = useState(0.36);
  const pics = useMemo(() => picsDemo(600), []);
  return (
    <>
      <div className="rangee">
        <BoutonRond icone="lecture" titre="Écouter" />
        <BoutonRond icone="pause" titre="Mettre en pause" variante="normal" />
        <FormeOnde pics={pics} progression={position} onChercher={setPosition} etiquette="Position dans l'exemple" position={`${Math.round(position * 100)} %`} />
      </div>
      <div className="rangee">
        <FormeOnde pics={pics} compacte progression={0.8} />
        <FormeOnde pics={null} compacte />
      </div>
    </>
  );
}

function ChiffresEtClavier() {
  return (
    <>
      <Chiffres
        elements={[
          { libelle: "Tempo", valeur: "124", unite: "BPM" },
          { libelle: "Tonalité", valeur: "Fa♯ mineur" },
          { libelle: "Mesure", valeur: "4/4" },
        ]}
      />
      <div className="rangee">
        <AideClavier
          aides={[
            { touches: ["Espace"], libelle: "écouter" },
            { touches: ["↵"], libelle: "ouvrir" },
            { touches: ["↑", "↓"], libelle: "changer d'élément" },
          ]}
        />
      </div>
      <div className="rangee">
        <Touche>⌘</Touche>
        <Touche>⇧</Touche>
        <Touche>Espace</Touche>
      </div>
    </>
  );
}

function ToastsEtDialogue() {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("Interview");
  const [interrupteur, setInterrupteur] = useState(true);
  return (
    <div className="rangee">
      <Bouton onClick={() => toast("Réglages enregistrés.", "ok")}>Toast réussite</Bouton>
      <Bouton onClick={() => toast("3 fichiers prêts · 1 à vérifier", "info", { detail: "Lot terminé en 2 min 05 s" })}>Toast info</Bouton>
      <Bouton onClick={() => toast("2 éléments ignorés", "attention", { detail: "notes.txt : format non pris en charge" })}>Toast attention</Bouton>
      <Bouton onClick={() => toast("ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages.", "erreur")}>Toast erreur</Bouton>
      <Bouton onClick={() => toast("Préréglage supprimé.", "info", { action: { libelle: "Annuler", fn: () => toast("Rétabli.", "ok") } })}>Toast avec action</Bouton>
      <Bouton onClick={() => setOuvert(true)}>Ouvrir un dialogue</Bouton>
      {ouvert && (
        <Dialogue
          titre="Dialogue"
          onFermer={() => setOuvert(false)}
          pied={
            <>
              <Bouton onClick={() => setOuvert(false)}>Annuler</Bouton>
              <Bouton variante="primaire" onClick={() => setOuvert(false)}>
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
    </div>
  );
}

function Icones() {
  return (
    <div className="rangee">
      {NOMS_ICONES.map((n) => (
        <span key={n} title={n}>
          <Icone nom={n} />
        </span>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ gabarits (balisage et classes, à composer)

function BoiteDemande() {
  const [mode, setMode] = useState<"creer" | "retoucher">("creer");
  return (
    <>
      <div className="boite">
        <textarea rows={2} placeholder="Écrivez une demande… (Entrée pour envoyer)" />
        <div className="boite-pied">
          <Segment
            etiquette="Mode"
            petit
            valeur={mode}
            onChange={setMode}
            options={[
              { valeur: "creer", libelle: "Créer" },
              { valeur: "retoucher", libelle: "Retoucher" },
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
    </>
  );
}

function Apercu() {
  return (
    <div className="rangee">
      <div className="cadre">
        <Vide icone="onde" />
      </div>
      <div className="cadre calcul">
        <Progression valeur={null} />
        <Vide icone="onde" />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ le catalogue

const COMPOSANTS: SectionCatalogue[] = [
  { titre: "Boutons", source: "composants/Boutons.tsx", Contenu: Boutons },
  { titre: "Segment et onglets", source: "composants/Segment.tsx", description: "2 à 4 choix exclusifs, visibles d'un coup.", Contenu: Segments },
  { titre: "Champs", source: "composants/Champs.tsx", Contenu: Champs },
  {
    titre: "Formulaire d'un schéma",
    source: "composants/FormulaireSchema.tsx",
    description: "Un champ ajouté au schéma apparaît avec le bon contrôle, ses bornes, son unité et son aide : réglages, paramètres, préréglages.",
    Contenu: Formulaire,
  },
  { titre: "Indicateurs", source: "composants/Indicateurs.tsx", description: "Étiquettes, badges, pastilles de niveau, points, barres de progression.", Contenu: Indicateurs },
  { titre: "Puces", source: "composants/Puce.tsx", description: "Filtres avec un nombre (« ● À vérifier 3 »).", Contenu: Puces },
  { titre: "Encadrés", source: "composants/Encadre.tsx", description: "Un résultat expliqué en clair, avec l'action utile du moment.", Contenu: Encadres },
  { titre: "En-tête et nom de fichier", source: "composants/Disposition.tsx, NomFichier.tsx", description: "Ce qui s'applique (Selecteur), une précision (InfoEntete) ; nom tronqué au milieu.", Contenu: EnTete },
  { titre: "Barre latérale", source: "composants/Disposition.tsx", description: "Groupes, listes à choix, notes, actions au survol, alerte, liste vide.", Contenu: Barre },
  {
    titre: "Liste de lignes et recherche",
    source: "composants/Lignes.tsx, Recherche.tsx",
    description: "Une liste au clavier (↑ ↓, Entrée, Espace, menu contextuel) ; le champ qui la filtre (Échap l'efface).",
    Contenu: Lignes,
  },
  {
    titre: "Lecture",
    source: "composants/FormeOnde.tsx, Boutons.tsx",
    description: "Forme d'onde (un clic s'y déplace), bouton rond de lecture.",
    Contenu: Lecture,
  },
  { titre: "Chiffres clés et clavier", source: "composants/Chiffres.tsx, Touche.tsx", description: "Trois ou quatre valeurs d'un coup d'œil ; les touches à connaître.", Contenu: ChiffresEtClavier },
  { titre: "Fiche (inspecteur)", source: "composants/Fiche.tsx, Section.tsx", description: "En-tête d'une fiche (titre renommable : survolez-le), sections repliables, informations, journal.", Contenu: Fiche },
  { titre: "Accueil et état vide", source: "composants/Accueil.tsx, Depot.tsx, Vide.tsx", Contenu: Accueils },
  {
    titre: "Écran d'erreur",
    source: "composants/LimiteErreur.tsx",
    description: "Ce qui remplace l'interface quand un composant lève une exception (LimiteErreur) : l'erreur part au journal, on recharge l'interface.",
    Contenu: EcranErreurDemo,
  },
  { titre: "Toasts et dialogue", source: "etat/toasts.ts, composants/Dialogue.tsx", Contenu: ToastsEtDialogue },
  { titre: "Icônes", source: "composants/Icone.tsx", Contenu: Icones },
];

const GABARITS: SectionCatalogue[] = [
  { titre: "Boîte de demande", source: "styles/composants.css (.boite)", description: "Pour une app qui dialogue avec une IA : saisie, mode, modèle, envoi, suggestions.", Contenu: BoiteDemande },
  { titre: "Aperçu", source: "styles/composants.css (.cadre)", description: "Image, forme d'onde… ; « calcul » pendant qu'il se met à jour.", Contenu: Apercu },
];

const TOUS_LES_GROUPES: { titre: string; icone: NomIcone; sections: SectionCatalogue[] }[] = [
  { titre: "Composants du cœur", icone: "curseurs", sections: COMPOSANTS },
  { titre: "Gabarits", icone: "fichier", sections: GABARITS },
  { titre: "Briques", icone: "briques", sections: CATALOGUE_BRIQUES },
  { titre: "Vues de l'app", icone: "dossier", sections: moduleApp.catalogue ?? [] },
];
const GROUPES = TOUS_LES_GROUPES.filter((g) => g.sections.length > 0);

const ancre = (g: number, s: number) => `catalogue-${g}-${s}`;
const fermer = () => vue.ecrire("app");

export function Catalogue() {
  const page = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(ancre(0, 0));

  // la section en haut de la page est mise en évidence dans la barre latérale
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    const suivre = () => {
      const sections = Array.from(el.querySelectorAll<HTMLElement>("section[id]"));
      const haut = el.getBoundingClientRect().top + 24;
      const courante = sections.filter((s) => s.getBoundingClientRect().top <= haut).pop() ?? sections[0];
      if (courante) setVisible(courante.id);
    };
    el.addEventListener("scroll", suivre, { passive: true });
    return () => el.removeEventListener("scroll", suivre);
  }, []);

  const aller = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
    setVisible(id);
  };

  return (
    <Disposition
      barre={
        <BarreLaterale>
          {GROUPES.map((g, i) => (
            <GroupeBarre key={g.titre} titre={g.titre}>
              <ListeBarre etiquette={g.titre} choix>
                {g.sections.map((s, j) => (
                  <ElementBarre key={s.titre} icone={g.icone} libelle={s.titre} actif={visible === ancre(i, j)} onClick={() => aller(ancre(i, j))} />
                ))}
              </ListeBarre>
            </GroupeBarre>
          ))}
        </BarreLaterale>
      }
    >
      <Principal
        titre="Catalogue des composants et des briques"
        detail="DESIGN.md § 4 · src/briques"
        outils={
          <Bouton variante="fantome" icone="fermer" onClick={fermer}>
            Fermer le catalogue
          </Bouton>
        }
      >
        <div className="catalogue" ref={page}>
          {GROUPES.map((g, i) => (
            <div key={g.titre} className="catalogue-groupe">
              <h1>{g.titre}</h1>
              {g.sections.map((s, j) => (
                <section key={s.titre} id={ancre(i, j)}>
                  <h2>{s.titre}</h2>
                  {(s.description || s.source) && (
                    <p className="catalogue-description">
                      {s.description}
                      {s.source && <span className="mono">{s.source}</span>}
                    </p>
                  )}
                  <s.Contenu />
                </section>
              ))}
            </div>
          ))}
        </div>
      </Principal>
    </Disposition>
  );
}
