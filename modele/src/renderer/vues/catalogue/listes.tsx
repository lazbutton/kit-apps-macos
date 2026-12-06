/**
 * Catalogue — Listes et données : les exemples de ces composants, dans leurs états (voir Catalogue.tsx, qui les
 * range parmi les autres). Une section ajoutée à SECTIONS_LISTES apparaît dans le catalogue.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { depuis, dureeMedia, nombre, taille } from "@commun/format";
import { Bouton, BoutonIcone, BoutonRond } from "../../composants/Boutons";
import { FormeOnde } from "../../composants/FormeOnde";
import { Badge, type Ton } from "../../composants/Indicateurs";
import type { NomIcone } from "../../composants/Icone";
import { Ligne, ListeLignes } from "../../composants/Lignes";
import { ouvrirMenu, SEPARATEUR } from "../../composants/menu";
import { ChampRecherche } from "../../composants/Recherche";
import { Squelette } from "../../composants/Squelette";
import { Tableau, type Colonne } from "../../composants/Tableau";
import { Vide } from "../../composants/Vide";
import { toast } from "../../etat/toasts";
import type { SectionCatalogue } from "../../hote";

const MAINTENANT = Date.now();
const HEURE = 3_600_000;
const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// ------------------------------------------------------------ liste de lignes

interface Element {
  id: string;
  nom: string;
  detail: string;
  fin: string;
  ton?: Ton;
  icone: NomIcone;
}

const LIGNES_DEMO: Element[] = [
  { id: "a", nom: "Compte rendu du 26 novembre", detail: "Publié · 3 min de lecture", fin: "il y a 2 h", ton: "ok", icone: "ok" },
  { id: "b", nom: "Interview de Léa Martin", detail: "À vérifier · 12 Mo", fin: "hier", ton: "attention", icone: "attention" },
  { id: "c", nom: "Journal de la semaine", detail: "Brouillon", fin: "12 nov.", icone: "horloge" },
];

const SUJETS = ["Compte rendu", "Interview", "Journal de la semaine", "Chronique", "Reportage", "Brève", "Édito"];
const ETATS: Array<Pick<Element, "ton" | "icone"> & { mot: string }> = [
  { ton: "ok", icone: "ok", mot: "Publié" },
  { icone: "horloge", mot: "Brouillon" },
  { ton: "attention", icone: "attention", mot: "À vérifier" },
  { icone: "note", mot: "Relu" },
  { ton: "erreur", icone: "erreur", mot: "Refusé" },
];

/** Beaucoup de lignes factices, pour voir la liste virtuelle tenir le rythme. */
function genererLignes(n: number): Element[] {
  return Array.from({ length: n }, (_, i) => {
    const e = ETATS[(i * 7) % ETATS.length];
    return {
      id: `l${i}`,
      nom: `${SUJETS[i % SUJETS.length]} n° ${i + 1}`,
      detail: `${e.mot} · ${(i % 9) + 1} min de lecture`,
      fin: depuis(MAINTENANT - i * 1.7 * HEURE, MAINTENANT),
      ton: e.ton,
      icone: e.icone,
    };
  });
}

async function menuDemo(e: Element, position?: { x: number; y: number }): Promise<void> {
  const choix = await ouvrirMenu(
    [{ id: "ouvrir", libelle: "Ouvrir" }, { id: "apercu", libelle: "Aperçu" }, SEPARATEUR, { id: "finder", libelle: "Afficher dans le Finder" }],
    position,
  );
  if (choix) toast(`${choix === "finder" ? "Afficher dans le Finder" : choix === "apercu" ? "Aperçu de" : "Ouvrir"} « ${e.nom} »`);
}

const rendreLigne = (e: Element) => (
  <Ligne
    debut={<Badge ton={e.ton} icone={e.icone} titre="Aperçu (Espace)" onClick={() => toast(`Aperçu de « ${e.nom} »`)} />}
    titre={e.nom}
    detail={e.detail}
    fin={e.fin}
    actions={<BoutonIcone icone="montrer" petite titre="Afficher dans le Finder" onClick={() => toast(`Afficher « ${e.nom} » dans le Finder`)} />}
  />
);

function Lignes() {
  const [texte, setTexte] = useState("");
  const [beaucoup, setBeaucoup] = useState(false);
  const [choisi, setChoisi] = useState<string | null>("b");
  const source = useMemo(() => (beaucoup ? genererLignes(20_000) : LIGNES_DEMO), [beaucoup]);
  const elements = useMemo(() => {
    const t = sansAccents(texte.trim());
    return t ? source.filter((e) => sansAccents(e.nom).includes(t)) : source;
  }, [source, texte]);
  const [sansChoix, setSansChoix] = useState<string | null>(null);
  const liste = useRef<HTMLDivElement>(null);
  // ↓ ou Entrée dans la recherche : la liste prend le clavier, sur le premier résultat si le choix n'y est plus
  const versLaListe = () => {
    liste.current?.focus();
    if (elements[0] && !elements.some((e) => e.id === choisi)) setChoisi(elements[0].id);
  };
  return (
    <>
      <div className="rangee">
        <ChampRecherche valeur={texte} onChange={setTexte} placeholder="Rechercher" raccourci="⌘F" onSuivant={versLaListe} />
        <Bouton
          petit
          onClick={() => {
            setBeaucoup(!beaucoup);
            setChoisi(beaucoup ? "b" : "l0");
          }}
        >
          {beaucoup ? "Revenir à 3 lignes" : `Passer à ${nombre(20_000, 0)} lignes`}
        </Bouton>
        <span className="aide">{`${nombre(elements.length, 0)}\u00a0${elements.length >= 2 ? "lignes" : "ligne"}`}</span>
      </div>
      <div className="encart encart-liste">
        <ListeLignes
          ref={liste}
          etiquette="Exemple de liste"
          elements={elements}
          cle={(e) => e.id}
          choisi={choisi}
          onChoisir={setChoisi}
          onActiver={(e) => toast(`Ouvrir « ${e.nom} »`)}
          onEspace={(e) => toast(`Espace sur « ${e.nom} »`)}
          onMenu={(e, position) => void menuDemo(e, position)}
          vide={
            <Vide
              icone="loupe"
              titre="Aucun résultat"
              actions={
                <Bouton petit onClick={() => setTexte("")}>
                  Effacer la recherche
                </Bouton>
              }
            >
              {`Rien ne correspond à « ${texte} ».`}
            </Vide>
          }
          rendu={rendreLigne}
        />
      </div>
      <h3>Rien de choisi&nbsp;: la liste prend le focus (anneau), ↓ choisit la première ligne</h3>
      <div className="encart">
        <ListeLignes etiquette="Liste sans choix" elements={LIGNES_DEMO} cle={(e) => e.id} choisi={sansChoix} onChoisir={setSansChoix} rendu={rendreLigne} />
      </div>
    </>
  );
}

// ------------------------------------------------------------ tableau

interface Piste {
  id: string;
  nom: string;
  duree: number;
  taille: number;
  format: string;
  modifie: number;
}

const NOMS_PISTES = ["Prise", "piste", "Écho de la salle", "été — ambiance", "Basse", "Refrain", "Voix témoin", "Applaudissements"];
const FORMATS = ["WAV", "AIFF", "MP3", "FLAC", "M4A"];

function genererPistes(n: number): Piste[] {
  return Array.from({ length: n }, (_, i) => {
    const base = NOMS_PISTES[(i * 5) % NOMS_PISTES.length];
    const duree = 12 + ((i * 7919) % 420);
    return {
      id: `p${i}`,
      nom: base === "Prise" || base === "piste" ? `${base} ${(i % 40) + 1}` : `${base} ${Math.floor(i / NOMS_PISTES.length) + 1}`,
      duree,
      taille: duree * 176_400 * (i % 3 === 0 ? 0.1 : 1),
      format: FORMATS[(i * 3) % FORMATS.length],
      modifie: MAINTENANT - ((i * 104_729) % 2_000) * HEURE,
    };
  });
}

const COLONNES_PISTES: Colonne<Piste>[] = [
  { cle: "nom", titre: "Nom", tri: (p) => p.nom, rendu: (p) => p.nom },
  { cle: "duree", titre: "Durée", largeur: "courte", alignement: "nombre", tri: (p) => p.duree, rendu: (p) => dureeMedia(p.duree) },
  { cle: "taille", titre: "Taille", largeur: "courte", alignement: "nombre", tri: (p) => p.taille, rendu: (p) => taille(p.taille) },
  { cle: "format", titre: "Format", largeur: "etroite", tri: (p) => p.format, rendu: (p) => p.format },
  { cle: "modifie", titre: "Modifié", largeur: "moyenne", alignement: "fin", tri: (p) => p.modifie, sensInitial: "decroissant", rendu: (p) => depuis(p.modifie, MAINTENANT) },
];

function TableauDemo() {
  const pistes = useMemo(() => genererPistes(2_000), []);
  const [choisi, setChoisi] = useState<string | null>("p3");
  return (
    <div className="encart encart-liste">
      <Tableau
        etiquette="Pistes"
        colonnes={COLONNES_PISTES}
        elements={pistes}
        cle={(p) => p.id}
        choisi={choisi}
        onChoisir={setChoisi}
        triInitial={{ colonne: "nom", sens: "croissant" }}
        memoriser="catalogue-pistes"
        onActiver={(p) => toast(`Ouvrir « ${p.nom} »`)}
        onEspace={(p) => toast(`Écouter « ${p.nom} »`)}
        onMenu={(p, position) => void ouvrirMenu([{ id: "ecouter", libelle: "Écouter" }, { id: "finder", libelle: "Afficher dans le Finder" }], position).then((c) => c && toast(`${c === "finder" ? "Afficher dans le Finder" : "Écouter"} « ${p.nom} »`))}
      />
    </div>
  );
}

// ------------------------------------------------------------ squelette

const PISTES_COURTES = genererPistes(4);

function Chargement() {
  const [charge, setCharge] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [pisteChoisie, setPisteChoisie] = useState<string | null>(null);
  useEffect(() => {
    if (charge) return;
    const minuterie = window.setTimeout(() => setCharge(true), 2_500);
    return () => window.clearTimeout(minuterie);
  }, [charge]);
  return (
    <>
      <div className="rangee">
        <Bouton petit icone="relancer" onClick={() => setCharge(false)} disabled={!charge}>
          Recharger
        </Bouton>
        <span className="aide">{charge ? "Chargé : les lignes prennent la place du squelette, sans saut." : "Premier chargement (2,5 s)…"}</span>
      </div>
      <div className="encart">
        <ListeLignes
          etiquette="Exemple en chargement"
          elements={charge ? LIGNES_DEMO : []}
          cle={(e) => e.id}
          choisi={choisi}
          onChoisir={setChoisi}
          vide={<Squelette lignes={3} etiquette="Chargement des documents…" />}
          rendu={rendreLigne}
        />
      </div>
      <h3>En forme de tableau (mêmes colonnes&nbsp;: rien ne bouge quand les rangées arrivent)</h3>
      <div className="encart encart-liste">
        <Tableau
          etiquette="Pistes en chargement"
          colonnes={COLONNES_PISTES}
          elements={charge ? PISTES_COURTES : []}
          cle={(p) => p.id}
          choisi={pisteChoisie}
          onChoisir={setPisteChoisie}
          vide={<Squelette forme="tableau" colonnes={COLONNES_PISTES} lignes={4} etiquette="Chargement des pistes…" />}
        />
      </div>
    </>
  );
}

// ------------------------------------------------------------ lecture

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

const DUREE_DEMO = 225;

function Lecture() {
  const [position, setPosition] = useState(0.36);
  const pics = useMemo(() => picsDemo(600), []);
  return (
    <>
      <div className="rangee">
        <BoutonRond icone="lecture" titre="Écouter" />
        <BoutonRond icone="pause" titre="Mettre en pause" variante="normal" />
        <FormeOnde pics={pics} progression={position} duree={DUREE_DEMO} onChercher={setPosition} etiquette="Position dans l'exemple" />
        <span className="mono">
          {dureeMedia(position * DUREE_DEMO)} / {dureeMedia(DUREE_DEMO)}
        </span>
      </div>
      <div className="rangee">
        <FormeOnde pics={pics} compacte progression={0.8} etiquette="Forme d'onde (image)" />
        <FormeOnde pics={null} compacte />
      </div>
    </>
  );
}

export const SECTIONS_LISTES: SectionCatalogue[] = [
  {
    titre: "Liste de lignes et recherche",
    source: "composants/Lignes.tsx, virtuel.ts, Recherche.tsx",
    description:
      "Une liste virtuelle au clavier (↑ ↓, Page↑ Page↓, Début Fin, Entrée, Espace, ⇧F10 pour le menu contextuel, ouvert sous la ligne) : 20 000 lignes restent fluides. Une ligne cliquée ne bouge pas ; un clic droit hors des lignes n'ouvre rien. Le badge se clique sans prendre le focus ; au clavier, Espace. Le champ la filtre sans tenir compte des accents (↓ ou Entrée passe à la liste, Échap l'efface).",
    Contenu: Lignes,
  },
  {
    titre: "Tableau",
    source: "composants/Tableau.tsx, tri.ts",
    description:
      "Vue en colonnes façon Finder : un clic sur un titre trie, un second inverse (tri mémorisé). Nombres à droite en mono ; tri sans accents, « piste 2 » avant « piste 10 ». Au clavier comme une liste (⇧F10 pour le menu) ; ↑ sur la première ligne monte dans les titres (← →, Entrée trie).",
    Contenu: TableauDemo,
  },
  {
    titre: "Squelette",
    source: "composants/Squelette.tsx",
    description:
      "Au premier chargement, à la place d'un spinner : des lignes qui ont déjà la forme de ce qui vient (en tableau, les colonnes du Tableau, nombres à droite). Pulsation lente, immobile si le système réduit les animations ; VoiceOver annonce le chargement une fois.",
    Contenu: Chargement,
  },
  {
    titre: "Lecture",
    source: "composants/FormeOnde.tsx, Boutons.tsx",
    description: "Forme d'onde : un clic ou un glissé s'y déplace ; au clavier (Tab), ← → de 5 s, Maj de 30 s, Début et Fin. Bouton rond de lecture.",
    Contenu: Lecture,
  },
];
