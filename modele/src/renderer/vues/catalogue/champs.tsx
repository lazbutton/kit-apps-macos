/**
 * Catalogue — Champs et choix : les exemples de ces composants, dans leurs états (voir Catalogue.tsx, qui les
 * range parmi les autres). Une section ajoutée à SECTIONS_CHAMPS apparaît dans le catalogue.
 */
import { useState } from "react";
import { nombre as texteNombre } from "@commun/format";
import { valeurParDefaut, type SchemaObjet } from "@commun/schema";
import { toast } from "../../etat/toasts";
import { Bouton } from "../../composants/Boutons";
import { BoutonMenu } from "../../composants/BoutonMenu";
import { CaseACocher, GroupeCases, GroupeRadio } from "../../composants/Cases";
import { Champ, ChampChemin, ChampChoix, ChampNombre, ChampTexte, Interrupteur } from "../../composants/Champs";
import { Dialogue } from "../../composants/Dialogue";
import { ChampEtiquettes } from "../../composants/Etiquettes";
import { FormulaireSchema } from "../../composants/FormulaireSchema";
import { SEPARATEUR } from "../../composants/menu";
import { Onglets, PanneauOnglet, Segment } from "../../composants/Segment";
import { AideClavier } from "../../composants/Touche";
import type { SectionCatalogue } from "../../hote";

const SCHEMA_DEMO = {
  type: "objet",
  libelle: "Démonstration",
  champs: {
    titre: { type: "texte", libelle: "Titre", defaut: "Interview du 26 novembre" },
    cible: { type: "nombre", libelle: "Cible", defaut: -23, min: -40, max: -5, pas: 0.5, unite: "LUFS", aide: "Parole : −23 ; musique : −16." },
    passeHaut: { type: "nombre", libelle: "Passe-haut", optionnel: true, defaut: 70, min: 20, max: 20000, pas: 1, unite: "Hz" },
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
    copies: {
      type: "liste",
      libelle: "Copies",
      libelleAjout: "Ajouter une copie",
      titreElement: (e: { nom: string }) => e.nom || "Copie sans nom",
      defaut: [{ nom: "Antenne" }, { nom: "Podcast" }, { nom: "Archives" }],
      element: {
        type: "objet",
        libelle: "Copie",
        champs: {
          nom: { type: "texte", libelle: "Nom", defaut: "" },
          debit: { type: "nombre", libelle: "Débit", defaut: 192, min: 64, max: 320, pas: 32, unite: "kbit/s" },
        },
      },
    },
  },
} as const satisfies SchemaObjet;

// ------------------------------------------------------------------ segment et onglets

function Segments() {
  const [segment, setSegment] = useState<"un" | "deux" | "trois">("un");
  const [onglet, setOnglet] = useState<"rapport" | "prereglage" | "journal">("rapport");
  return (
    <>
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
      </div>
      <div className="rangee">
        <Segment
          etiquette="Option indisponible"
          petit
          valeur={segment}
          onChange={setSegment}
          options={[
            { valeur: "un", libelle: "WAV" },
            { valeur: "deux", libelle: "MP3", desactive: true, titre: "Encodeur absent" },
            { valeur: "trois", libelle: "FLAC" },
          ]}
        />
        <Segment
          etiquette="Segment désactivé"
          petit
          desactive
          valeur="un"
          onChange={() => {}}
          options={[
            { valeur: "un", libelle: "Désactivé" },
            { valeur: "deux", libelle: "Tout entier" },
          ]}
        />
        <AideClavier
          aides={[
            { touches: ["Tab"], libelle: "entrer (option choisie)" },
            { touches: ["←", "→"], libelle: "choisir la voisine" },
          ]}
        />
      </div>
      <div className="colonne">
        <Champ libelle="Canaux" erreur="Ce format n'accepte que la stéréo.">
          <Segment
            petit
            plein
            valeur="un"
            onChange={() => {}}
            options={[
              { valeur: "un", libelle: "Mono" },
              { valeur: "deux", libelle: "Stéréo" },
            ]}
          />
        </Champ>
      </div>
      <div className="rangee focus-montre">
        <Segment
          etiquette="Focus (état figé)"
          petit
          valeur={segment}
          onChange={setSegment}
          options={[
            { valeur: "un", libelle: "Focus" },
            { valeur: "deux", libelle: "sur l'option" },
            { valeur: "trois", libelle: "choisie" },
          ]}
        />
        <Onglets
          etiquette="Onglets, focus (état figé)"
          valeur="rapport"
          onChange={() => {}}
          options={[
            { valeur: "rapport", libelle: "Focus" },
            { valeur: "journal", libelle: "Journal" },
          ]}
        />
      </div>
      <Onglets
        etiquette="Vues du rapport"
        id="catalogue-onglets"
        valeur={onglet}
        onChange={setOnglet}
        options={[
          { valeur: "rapport", libelle: "Rapport" },
          { valeur: "prereglage", libelle: "Préréglage" },
          { valeur: "journal", libelle: "Journal", compte: 42 },
        ]}
      />
      <PanneauOnglet onglets="catalogue-onglets" valeur={onglet}>
        <p className="aide">
          Panneau «&nbsp;{onglet === "rapport" ? "Rapport" : onglet === "prereglage" ? "Préréglage" : "Journal"}&nbsp;»&nbsp;: l'onglet le désigne
          (aria-controls), Tab y mène depuis les onglets.
        </p>
      </PanneauOnglet>
    </>
  );
}

// ------------------------------------------------------------------ champs

/** Un nombre dans un dialogue validé à l'Entrée : la valeur tapée est enregistrée, pas l'ancienne. */
function NombreDansDialogue() {
  const [enregistre, setEnregistre] = useState(5);
  const [ouvert, setOuvert] = useState(false);
  const [saut, setSaut] = useState(5);
  const ouvrir = () => {
    setSaut(enregistre);
    setOuvert(true);
  };
  const enregistrer = () => {
    setEnregistre(saut);
    setOuvert(false);
    toast(`Saut enregistré : ${texteNombre(saut, 0)} s`, "ok");
  };
  return (
    <div className="controle">
      <Bouton petit onClick={ouvrir}>
        Ouvrir le dialogue…
      </Bouton>
      <span className="aide">Saut enregistré&nbsp;: {texteNombre(enregistre, 0)}&nbsp;s</span>
      {ouvert && (
        <Dialogue
          titre="Lecteur"
          etroit
          onFermer={() => setOuvert(false)}
          onValider={enregistrer}
          pied={
            <>
              <Bouton onClick={() => setOuvert(false)}>Annuler</Bouton>
              <Bouton variante="primaire" onClick={enregistrer}>
                Enregistrer
              </Bouton>
            </>
          }
        >
          <section>
            <Champ libelle="Saut ← →" aide="Tapez 12 puis Entrée : le dialogue enregistre 12.">
              <ChampNombre valeur={saut} onChange={setSaut} min={1} max={60} pas={1} unite="s" />
            </Champ>
          </section>
        </Dialogue>
      )}
    </div>
  );
}

function Champs() {
  const [texte, setTexte] = useState("Interview");
  const [modele, setModele] = useState("{nom}_{prereglage}");
  const [nombre, setNombre] = useState(-23);
  const [frequence, setFrequence] = useState(70);
  const [seuil, setSeuil] = useState(0.01);
  const [debit, setDebit] = useState("192");
  const [uniteDebit, setUniteDebit] = useState("kbit/s");
  const [choix, setChoix] = useState("wav");
  const [chemin, setChemin] = useState("/Users/moi/Exports");
  const [vide, setVide] = useState("");
  const [interrupteur, setInterrupteur] = useState(true);
  const modeleInvalide = !modele.includes("{nom}");
  return (
    <div className="colonne">
      <Champ libelle="Texte" aide="Le libellé est relié à la saisie : un clic dessus y place le curseur.">
        <ChampTexte valeur={texte} onChange={setTexte} placeholder="Nom du préréglage" />
      </Champ>
      <Champ libelle="Modèle de nom" aide="Jetons : {nom}, {prereglage}, {date}." erreur={modeleInvalide ? "Le modèle doit contenir {nom}." : undefined}>
        <ChampTexte valeur={modele} onChange={setModele} mono />
      </Champ>
      <Champ libelle="Désactivé">
        <ChampTexte valeur="Lecture seule" onChange={() => {}} desactive />
      </Champ>
      <Champ libelle="Cible" aide="Curseur : ← → un pas, Page↑ Page↓ dix, Début et Fin les bornes ; valeur : ↑↓ (Maj ×10), Échap rétablit.">
        <ChampNombre valeur={nombre} onChange={setNombre} min={-40} max={-5} pas={0.5} unite="LUFS" usuelle={-23} />
      </Champ>
      <Champ libelle="Passe-haut" aide="Plage large : curseur logarithmique (20 Hz à 20 kHz).">
        <ChampNombre valeur={frequence} onChange={setFrequence} min={20} max={20000} pas={1} unite="Hz" usuelle={70} />
      </Champ>
      <Champ libelle="Nombre désactivé">
        <ChampNombre valeur={-16} onChange={() => {}} min={-40} max={-5} unite="LUFS" desactive />
      </Champ>
      <Champ libelle="Nombre en erreur" erreur="Au-delà de −9 LUFS, la parole sature.">
        <ChampNombre valeur={-6} onChange={() => {}} min={-40} max={-5} pas={0.5} unite="LUFS" />
      </Champ>
      <Champ libelle="Petite plage" aide="0 à 0,05 s, sans pas : ← → avancent de 0,001.">
        <ChampNombre valeur={seuil} onChange={setSeuil} min={0} max={0.05} unite="s" />
      </Champ>
      <Champ libelle="Dans un dialogue" aide="Entrée dans la valeur valide le champ et le dialogue à la fois.">
        <NombreDansDialogue />
      </Champ>
      <Champ libelle="Liste">
        <ChampChoix
          valeur={choix}
          onChange={setChoix}
          options={[
            { valeur: "wav", libelle: "WAV 48 kHz / 16 bits" },
            { valeur: "mp3", libelle: "MP3 320 kbit/s" },
          ]}
        />
      </Champ>
      <Champ libelle="Liste désactivée">
        <ChampChoix valeur="wav" onChange={() => {}} desactive options={[{ valeur: "wav", libelle: "WAV 48 kHz / 16 bits" }]} />
      </Champ>
      <Champ libelle="Dossier">
        <ChampChemin nature="dossier" valeur={chemin} onChange={setChemin} />
      </Champ>
      <Champ libelle="Outil" erreur="ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin.">
        <ChampChemin nature="fichier" valeur={vide} onChange={setVide} placeholder="Détection automatique" />
      </Champ>
      <Champ libelle="Débit" aide="Deux contrôles : la valeur prend l'id visé par le libellé, la liste est nommée par lui.">
        <div className="controle">
          <ChampTexte valeur={debit} onChange={setDebit} mono />
          <ChampChoix
            valeur={uniteDebit}
            onChange={setUniteDebit}
            options={[
              { valeur: "kbit/s", libelle: "kbit/s" },
              { valeur: "Mbit/s", libelle: "Mbit/s" },
            ]}
          />
        </div>
      </Champ>
      <Champ libelle="Interrupteur" aide="Nommé par le libellé du champ.">
        <div className="controle">
          <Interrupteur valeur={interrupteur} onChange={setInterrupteur} />
        </div>
      </Champ>
      <Champ libelle="Désactivé">
        <div className="controle">
          <Interrupteur valeur={false} onChange={() => {}} desactive />
          <Interrupteur valeur onChange={() => {}} desactive etiquette="Interrupteur actif désactivé" />
        </div>
      </Champ>
      <Champ libelle="Synchronisation" erreur="Le dossier partagé est introuvable.">
        <div className="controle">
          <Interrupteur valeur onChange={() => {}} />
        </div>
      </Champ>
      <div className="colonne focus-montre">
        <Champ libelle="Saisie, focus" aide="État figé (.focus-montre) : l'anneau que donne le clavier.">
          <ChampTexte valeur={texte} onChange={setTexte} />
        </Champ>
        <Champ libelle="Nombre, focus">
          <ChampNombre valeur={nombre} onChange={setNombre} min={-40} max={-5} pas={0.5} unite="LUFS" usuelle={-23} />
        </Champ>
        <Champ libelle="Interrupteur, focus">
          <div className="controle">
            <Interrupteur valeur={interrupteur} onChange={setInterrupteur} />
          </div>
        </Champ>
      </div>
      <Champ libelle="Description" bloc>
        <ChampTexte valeur="Parole, gain linéaire à −23 LUFS, aucune compression." onChange={() => {}} long />
      </Champ>
    </div>
  );
}

// ------------------------------------------------------------------ cases à cocher et boutons radio

const FORMATS = ["WAV", "MP3", "FLAC"] as const;

function Cases() {
  const [formats, setFormats] = useState<string[]>(["WAV"]);
  const [exports, setExports] = useState<string[]>([]);
  const [normaliser, setNormaliser] = useState(true);
  const [ecraser, setEcraser] = useState(false);
  const [conflit, setConflit] = useState<"suffixe" | "remplacer" | "ignorer">("suffixe");
  const [qualite, setQualite] = useState<"rapide" | "equilibree" | "maximale" | null>(null);
  const tous = formats.length === FORMATS.length ? true : formats.length ? "mixte" : false;
  const basculer = (f: string, oui: boolean) => setFormats((liste) => (oui ? [...liste, f] : liste.filter((x) => x !== f)));
  const basculerExport = (f: string, oui: boolean) => setExports((liste) => (oui ? [...liste, f] : liste.filter((x) => x !== f)));
  return (
    <div className="colonne">
      <div className="rangee">
        <div className="colonne">
          <CaseACocher valeur={tous} onChange={(oui) => setFormats(oui ? [...FORMATS] : [])} libelle="Tous les formats" description="Mixte : une partie seulement" />
          {FORMATS.map((f) => (
            <CaseACocher key={f} valeur={formats.includes(f)} onChange={(oui) => basculer(f, oui)} libelle={f} />
          ))}
        </div>
        <div className="colonne">
          <CaseACocher valeur={normaliser} onChange={setNormaliser} libelle="Normaliser le volume" description="Ramène chaque fichier à la cible : −23 LUFS." />
          <CaseACocher valeur={ecraser} onChange={setEcraser} libelle="Remplacer les fichiers existants" />
          <CaseACocher valeur onChange={() => {}} libelle="Cochée, désactivée" desactive />
          <CaseACocher valeur={false} onChange={() => {}} libelle="Décochée, désactivée" desactive />
        </div>
      </div>
      <Champ libelle="Dans un champ" aide="Sans libellé propre, la case est nommée par celui du champ.">
        <div className="controle">
          <CaseACocher valeur={normaliser} onChange={setNormaliser} />
        </div>
      </Champ>
      <Champ libelle="Formats" erreur={exports.length ? undefined : "Choisissez au moins un format."}>
        <GroupeCases>
          {FORMATS.map((f) => (
            <CaseACocher key={f} valeur={exports.includes(f)} onChange={(oui) => basculerExport(f, oui)} libelle={f} />
          ))}
        </GroupeCases>
      </Champ>
      <Champ libelle="Conditions" erreur="À accepter pour continuer.">
        <div className="controle">
          <CaseACocher valeur={false} onChange={() => {}} />
        </div>
      </Champ>
      <div className="rangee focus-montre">
        <CaseACocher valeur={ecraser} onChange={setEcraser} libelle="Case, focus (état figé)" />
      </div>
      <Champ libelle="Fichier existant" aide="↑ ↓ passent d'une option à l'autre en la choisissant.">
        <GroupeRadio
          valeur={conflit}
          onChange={setConflit}
          options={[
            { valeur: "suffixe", libelle: "Ajouter un suffixe", description: "Entretien.wav devient Entretien (2).wav." },
            { valeur: "remplacer", libelle: "Remplacer", description: "L'ancien fichier part à la corbeille." },
            { valeur: "ignorer", libelle: "Ne rien produire", description: "Le fichier est marqué « à vérifier »." },
          ]}
        />
      </Champ>
      <Champ libelle="Qualité" erreur="Choisissez une qualité.">
        <GroupeRadio
          valeur={qualite}
          onChange={setQualite}
          options={[
            { valeur: "rapide", libelle: "Rapide" },
            { valeur: "equilibree", libelle: "Équilibrée" },
            { valeur: "maximale", libelle: "Maximale", description: "Demande l'encodeur externe.", desactive: true },
          ]}
        />
      </Champ>
      <div className="focus-montre">
        <Champ libelle="Radio, focus" aide="État figé : l'anneau sur l'option choisie.">
          <GroupeRadio
            valeur={conflit}
            onChange={setConflit}
            options={[
              { valeur: "suffixe", libelle: "Ajouter un suffixe" },
              { valeur: "remplacer", libelle: "Remplacer" },
            ]}
          />
        </Champ>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ champ d'étiquettes

const GENRES = ["Interview", "Live", "Émission", "Musique", "Mixage", "Jingle", "Reportage", "Chronique", "Session acoustique"];

function Etiquettes() {
  const [genres, setGenres] = useState(["Interview", "Émission"]);
  const [mots, setMots] = useState(["radio", "campus", "nuit", "direct", "orléans"]);
  const [libres, setLibres] = useState<string[]>([]);
  const [suggerees, setSuggerees] = useState(["Live"]);
  return (
    <div className="colonne">
      <Champ libelle="Genres" aide="Entrée ou virgule ajoute ; ↓ ouvre les suggestions ; Retour arrière retire la dernière.">
        <ChampEtiquettes valeurs={genres} onChange={setGenres} suggestions={GENRES} placeholder="Ajouter un genre…" />
      </Champ>
      <Champ libelle="Suggestions" aide="« m » déjà tapé : la liste filtrée est ouverte (↑ ↓ choisissent, Entrée ajoute).">
        <ChampEtiquettes valeurs={suggerees} onChange={setSuggerees} suggestions={GENRES} saisieInitiale="m" />
      </Champ>
      <Champ libelle="Mots-clés" aide="Cinq au plus : le compteur le dit, plus rien ne s'ajoute.">
        <ChampEtiquettes valeurs={mots} onChange={setMots} max={5} />
      </Champ>
      <Champ libelle="Vide" erreur={libres.length ? undefined : "Au moins une étiquette."}>
        <ChampEtiquettes valeurs={libres} onChange={setLibres} placeholder="Tapez, puis Entrée" />
      </Champ>
      <Champ libelle="Désactivé">
        <ChampEtiquettes valeurs={["Interview", "Live"]} onChange={() => {}} desactive />
      </Champ>
      <div className="focus-montre">
        <Champ libelle="Focus" aide="État figé : le champ entier s'entoure.">
          <ChampEtiquettes valeurs={["Direct"]} onChange={() => {}} />
        </Champ>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ bouton à menu

function BoutonsMenu() {
  const [tri, setTri] = useState<"nom" | "date" | "duree">("date");
  const [vue, setVue] = useState<"liste" | "grille">("liste");
  return (
    <div className="rangee">
      <BoutonMenu
        libelle="Trier par"
        valeur={tri}
        onChange={setTri}
        options={[
          { valeur: "nom", libelle: "Nom" },
          { valeur: "date", libelle: "Date de modification" },
          { valeur: "duree", libelle: "Durée" },
        ]}
      />
      <BoutonMenu
        libelle="Exporter"
        icone="archive"
        elements={[
          { id: "wav", libelle: "En WAV…" },
          { id: "mp3", libelle: "En MP3…" },
          SEPARATEUR,
          { id: "rapport", libelle: "Le rapport (texte)…" },
        ]}
        onChoisir={(id) => toast(`Exporter : ${id}`)}
      />
      <BoutonMenu
        libelle="Affichage"
        variante="fantome"
        petit
        valeur={vue}
        onChange={setVue}
        options={[
          { valeur: "liste", libelle: "Liste" },
          { valeur: "grille", libelle: "Grille" },
        ]}
      />
      <BoutonMenu libelle="Partager" desactive elements={[]} onChoisir={() => {}} />
      <span className="focus-montre">
        <BoutonMenu libelle="Focus" titre="État figé : l'anneau du clavier" elements={[{ id: "a", libelle: "Action" }]} onChoisir={() => {}} />
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ formulaire

function Formulaire() {
  const [valeur, setValeur] = useState<Record<string, unknown>>(valeurParDefaut(SCHEMA_DEMO));
  return (
    <div className="encart">
      <FormulaireSchema cle="catalogue" mise="inspecteur" schema={SCHEMA_DEMO} valeur={valeur} onChange={setValeur} />
    </div>
  );
}

export const SECTIONS_CHAMPS: SectionCatalogue[] = [
  {
    titre: "Segment et onglets",
    source: "composants/Segment.tsx",
    description: "2 à 4 choix exclusifs, visibles d'un coup\u00a0; un seul arrêt de tabulation, les flèches choisissent\u00a0; en erreur, cerclé de rouge.",
    Contenu: Segments,
  },
  {
    titre: "Champs",
    source: "composants/Champs.tsx",
    description: "Libellé relié au contrôle, aide ou erreur lues par VoiceOver, erreur cerclée de rouge\u00a0; nombre au clavier pour toute plage, même petite\u00a0; Entrée dans un dialogue garde la valeur tapée.",
    Contenu: Champs,
  },
  {
    titre: "Cases et boutons radio",
    source: "composants/Cases.tsx",
    description: "Cases à cocher (dont l'état mixte), cases d'un même champ (GroupeCases) et choix exclusif de 2 à 6 options décrites, en colonne.",
    Contenu: Cases,
  },
  {
    titre: "Champ d'étiquettes",
    source: "composants/Etiquettes.tsx",
    description: "Des mots-clés en pastilles, sans doublon\u00a0; suggestions au clavier, nombre maximal.",
    Contenu: Etiquettes,
  },
  {
    titre: "Bouton à menu",
    source: "composants/BoutonMenu.tsx",
    description: "Un choix (la valeur courante cochée) ou des actions, dans le menu natif ouvert sous le bouton.",
    Contenu: BoutonsMenu,
  },
  {
    titre: "Formulaire d'un schéma",
    source: "composants/FormulaireSchema.tsx",
    description: "Un champ ajouté au schéma apparaît avec le bon contrôle, ses bornes, son unité et son aide\u00a0: réglages, paramètres, préréglages\u00a0; une liste garde l'état de ses éléments.",
    Contenu: Formulaire,
  },
];
