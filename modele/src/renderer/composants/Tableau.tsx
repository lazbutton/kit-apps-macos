/**
 * Tableau : une vue en colonnes façon Finder, pour des éléments qui se comparent (sons, fichiers, mesures).
 * En-tête collant ; un clic sur le titre d'une colonne triable trie (chevron, aria-sort), un second clic
 * inverse ; le tri se mémorise si `memoriser` est donné. Lignes de 32 px (`--h-ligne`) ; le choix se fait
 * comme dans ListeLignes : ↑ ↓, Page↑ Page↓, Début Fin, Entrée ou double-clic (`onActiver`), Espace
 * (`onEspace`), menu contextuel (`onMenu` : clic droit sur une rangée, ou ⇧F10 sous la rangée choisie) ;
 * la ligne choisie reste visible, sans bouger sous le pointeur quand on clique. Virtuel (virtuel.ts) : des
 * dizaines de milliers de lignes restent fluides, une flèche ne redessine que les lignes qui changent.
 *
 * Colonnes : `largeur` parmi les tailles du design system (etroite 64, courte 96, moyenne 128, large 176
 * px ; souple, par défaut, prend le reste), `alignement` (`nombre` : à droite, en mono ; `fin` : à droite),
 * `tri` (la valeur sur laquelle trier : texte sans accents et nombres naturels, nombre ; voir tri.ts),
 * `rendu`. Le tri d'une colonne et la liste des colonnes ne changent pas d'un rendu à l'autre ; ce que
 * `rendu` lit en plus de l'élément passe par `version`.
 *
 * Accessibilité — motif ARIA « grid » à lignes sélectionnables (comme la vue en liste du Finder, un
 * tableau pour VoiceOver) : un listbox ne peut pas porter de titres de colonnes ni aria-sort. Un seul arrêt
 * de tabulation, la grille, qui garde le focus : aria-activedescendant désigne la ligne choisie, ou le titre
 * d'une colonne quand on monte dans l'en-tête (↑ sur la première ligne ; ← → entre les titres, Entrée ou
 * Espace trie, ↓ ou Échap redescend). aria-rowcount / aria-rowindex : la grille est virtuelle.
 *
 *   <Tableau etiquette="Sons" elements={sons} cle={(s) => s.chemin} choisi={id} onChoisir={choisir}
 *     memoriser="sons" triInitial={{ colonne: "nom", sens: "croissant" }}
 *     colonnes={[
 *       { cle: "nom", titre: "Nom", tri: (s) => s.nom, rendu: (s) => s.nom },
 *       { cle: "duree", titre: "Durée", largeur: "courte", alignement: "nombre", tri: (s) => s.duree, rendu: (s) => dureeMedia(s.duree) },
 *     ]} />
 */
import { memo, useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import { cx } from "./cx";
import { Icone } from "./Icone";
import { ariaSort, trier, triSuivant, triValide, type Sens, type Tri, type ValeurTri } from "./tri";
import { estToucheMenu, indexApresTouche, indices, menuSansPointeur, positionSousLigne, useChoisiVisible, useVirtuel } from "./virtuel";
import { creerMagasinMemorise, type Magasin } from "../etat/magasin";

export type { Sens, Tri, ValeurTri } from "./tri";

/** Largeurs de colonne du design system ; `souple` prend la place qui reste. */
export type LargeurColonne = "etroite" | "courte" | "moyenne" | "large" | "souple";

export interface Colonne<T> {
  cle: string;
  titre: string;
  largeur?: LargeurColonne;
  /** `nombre` : à droite, en mono (taille, durée, mesure) ; `fin` : à droite. */
  alignement?: "debut" | "fin" | "nombre";
  /** Valeur sur laquelle trier ; sans elle, la colonne ne trie pas. */
  tri?: (element: T) => ValeurTri;
  /** Sens du premier clic (`decroissant` pour une date : les plus récents d'abord). */
  sensInitial?: Sens;
  rendu: (element: T) => ReactNode;
}

/** Classes d'une colonne (titre, cellule, et lignes du Squelette en forme de tableau). */
export const classesColonne = (largeur: LargeurColonne = "souple", alignement?: "debut" | "fin" | "nombre") =>
  cx(`col-${largeur}`, alignement === "nombre" ? "nombre" : alignement === "fin" && "fin");

// un magasin mémorisé par tableau nommé, créé à la première demande
const memoires = new Map<string, Magasin<Tri | null>>();
function memoire(nom: string): Magasin<Tri | null> {
  let m = memoires.get(nom);
  if (!m) {
    m = creerMagasinMemorise<Tri | null>(`tableau:${nom}`, null);
    memoires.set(nom, m);
  }
  return m;
}

export function Tableau<T>(props: {
  etiquette: string;
  colonnes: readonly Colonne<T>[];
  elements: readonly T[];
  cle: (element: T) => string;
  choisi: string | null;
  onChoisir: (cle: string) => void;
  /** Entrée ou double-clic : ouvrir. */
  onActiver?: (element: T) => void;
  /** Espace : aperçu, écoute… */
  onEspace?: (element: T) => void;
  /** Clic droit sur une rangée, ou ⇧F10 (`position` : sous la rangée choisie) : en général ouvrirMenu(…). */
  onMenu?: (element: T, position?: { x: number; y: number }) => void;
  /** Autres touches (sur les lignes) ; vrai si la touche a été traitée. */
  onTouche?: (evt: KeyboardEvent<HTMLDivElement>, choisi: T | undefined) => boolean;
  /** Tri imposé par l'appelant (avec `onTri`) ; sinon le tableau le tient lui-même. */
  tri?: Tri | null;
  onTri?: (tri: Tri) => void;
  /** Tri de départ (sans tri : l'ordre reçu). */
  triInitial?: Tri | null;
  /** Nom sous lequel le tri choisi est gardé d'un lancement à l'autre. */
  memoriser?: string;
  /** Change quand les `rendu` lisent autre chose que l'élément : les lignes visibles se redessinent. */
  version?: unknown;
  /** Ce qui s'affiche sous l'en-tête quand il n'y a aucun élément (un <Vide>, un <Squelette forme="tableau">). */
  vide?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const { elements, choisi, cle, colonnes } = props;
  const prefixe = useId();
  const idLigne = (i: number) => `${prefixe}-l${i}`;
  const idTitre = (j: number) => `${prefixe}-t${j}`;

  // ------------------------------------------------------------ tri
  const triables = colonnes.filter((c) => c.tri).map((c) => c.cle);
  const [triEtat, setTriEtat] = useState<Tri | null>(() => {
    const relu = props.memoriser ? memoire(props.memoriser).lire() : null;
    return relu ?? props.triInitial ?? null;
  });
  const demande = props.tri !== undefined ? props.tri : triEtat;
  const tri = triValide(demande, triables) ? demande : triValide(props.triInitial, triables) ? props.triInitial : null;
  const trierPar = (c: Colonne<T>) => {
    if (!c.tri) return;
    const suivant = triSuivant(tri, c.cle, c.sensInitial);
    if (props.tri === undefined) setTriEtat(suivant);
    if (props.memoriser) memoire(props.memoriser).ecrire(suivant);
    props.onTri?.(suivant);
  };
  const colonneTri = tri ? colonnes.find((c) => c.cle === tri.colonne) : undefined;
  // la règle de tri d'une colonne et `cle` ne changent pas (fonctions recréées à chaque rendu, même règle) :
  // seuls les éléments, la colonne et le sens comptent ; une flèche ne retrie pas 20 000 éléments
  const tries = useMemo(() => (tri && colonneTri?.tri ? trier(elements, colonneTri.tri, tri.sens) : elements), [elements, tri?.colonne, tri?.sens]);
  const n = tries.length;
  const index = useMemo(() => (choisi === null ? -1 : tries.findIndex((e) => cle(e) === choisi)), [tries, choisi]);

  // ------------------------------------------------------------ défilement virtuel
  const v = useVirtuel({ nombre: n, hauteur: "--h-ligne", horsTabulation: true });
  useChoisiVisible(v, choisi, index);

  // titre actif quand on est monté dans l'en-tête au clavier (null : dans les lignes)
  const [entete, setEntete] = useState<number | null>(null);

  const courant = useRef(props);
  courant.current = props;
  const refColonnes = useRef(colonnes as readonly Colonne<unknown>[]);
  refColonnes.current = colonnes as readonly Colonne<unknown>[];
  const signatureColonnes = colonnes.map((c) => `${c.cle}:${c.largeur ?? ""}:${c.alignement ?? ""}`).join("|");

  const zone = useRef<HTMLDivElement | null>(null);
  const refZone = v.refZone;
  const attacher = useCallback(
    (el: HTMLDivElement | null) => {
      zone.current = el;
      assigner(courant.current.ref, el);
      const fin = refZone(el);
      return () => {
        fin?.();
        zone.current = null;
        assigner(courant.current.ref, null);
      };
    },
    [refZone],
  );
  useLayoutEffect(() => {
    if (zone.current) assigner(props.ref, zone.current);
  }, [props.ref]);

  const titres = (actifs: boolean) =>
    colonnes.map((c, j) => {
      const sens = tri?.colonne === c.cle ? tri.sens : null;
      return (
        <div
          key={c.cle}
          id={actifs ? idTitre(j) : undefined}
          role={actifs ? "columnheader" : undefined}
          aria-sort={actifs ? ariaSort(tri, c.cle) : undefined}
          className={cx(
            "tableau-titre",
            classesColonne(c.largeur, c.alignement),
            actifs && c.tri && "cliquable",
            sens === "croissant" && "croissant",
            sens === "decroissant" && "decroissant",
            entete === j && "actif",
          )}
          title={actifs && c.tri ? `Trier par ${c.titre.toLocaleLowerCase("fr")}` : undefined}
          onClick={actifs && c.tri ? () => trierPar(c) : undefined}
        >
          <span className="tableau-titre-texte">{c.titre}</span>
          {sens && <Icone nom="chevron-bas" />}
        </div>
      );
    });

  if (!n) {
    return (
      <div className="tableau-sans-lignes">
        <div className="tableau-entete" aria-hidden="true">
          {titres(false)}
        </div>
        {props.vide}
      </div>
    );
  }

  const indexDe = (cible: EventTarget): number => {
    const ligne = (cible as Element).closest?.("[data-index]");
    return ligne instanceof HTMLElement && zone.current?.contains(ligne) ? Number(ligne.dataset.index) : -1;
  };
  const choisir = (i: number) => {
    const e = tries[i];
    if (e !== undefined) props.onChoisir(cle(e));
  };

  const toucheEntete = (evt: KeyboardEvent<HTMLDivElement>, j: number) => {
    const c = colonnes[j];
    if (evt.key === "ArrowLeft" || evt.key === "ArrowRight") {
      evt.preventDefault();
      setEntete(Math.min(colonnes.length - 1, Math.max(0, j + (evt.key === "ArrowRight" ? 1 : -1))));
    } else if (evt.key === "Home" || evt.key === "End") {
      evt.preventDefault();
      setEntete(evt.key === "Home" ? 0 : colonnes.length - 1);
    } else if (evt.key === "Enter" || evt.key === " ") {
      evt.preventDefault();
      if (c) trierPar(c);
    } else if (evt.key === "ArrowDown" || evt.key === "Escape") {
      evt.preventDefault();
      setEntete(null);
      if (index < 0) choisir(0);
    }
  };

  const touche = (evt: KeyboardEvent<HTMLDivElement>) => {
    // un bouton d'une cellule a le focus (VoiceOver) : Entrée et Espace sont les siens
    if (evt.target !== evt.currentTarget) return;
    if (entete !== null) {
      if (!evt.metaKey && !evt.ctrlKey && !evt.altKey) toucheEntete(evt, entete);
      return;
    }
    const element = index >= 0 ? tries[index] : undefined;
    if (props.onTouche?.(evt, element)) return;
    if (estToucheMenu(evt)) {
      // ⇧F10 : le menu de la ligne choisie, sous elle (macOS n'envoie pas de contextmenu au clavier)
      if (element !== undefined && props.onMenu) {
        evt.preventDefault();
        props.onMenu(element, positionSousLigne(zone.current, index, v.montrer));
      }
      return;
    }
    if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
    if (evt.key === "ArrowUp" && index === 0) {
      // au-dessus de la première ligne : les titres des colonnes (celui qui trie, sinon le premier triable)
      evt.preventDefault();
      const j = colonnes.findIndex((c) => c.cle === tri?.colonne);
      setEntete(j >= 0 ? j : Math.max(0, colonnes.findIndex((c) => c.tri)));
      v.montrer(0);
      return;
    }
    const suivant = indexApresTouche(evt.key, index, n, v.parPage);
    if (suivant !== null) {
      evt.preventDefault();
      if (suivant === index) v.montrer(index);
      else choisir(suivant);
    } else if (evt.key === "Enter" && element !== undefined && props.onActiver) {
      evt.preventDefault();
      props.onActiver(element);
    } else if (evt.key === " " && element !== undefined && props.onEspace) {
      evt.preventDefault();
      props.onEspace(element);
    }
  };

  const clic = (evt: MouseEvent<HTMLDivElement>) => {
    const i = indexDe(evt.target);
    if (i < 0) return;
    setEntete(null);
    choisir(i);
  };
  const doubleClic = (evt: MouseEvent<HTMLDivElement>) => {
    const e = tries[indexDe(evt.target)];
    if (e !== undefined) props.onActiver?.(e);
  };
  const menu = (evt: MouseEvent<HTMLDivElement>) => {
    if (!props.onMenu) return;
    // comme ListeLignes : un clic droit hors d'une rangée (marge, titres, place sous la dernière) n'ouvre
    // rien ; seul un menu demandé sans pointeur (VoiceOver sur la grille) vise la rangée choisie
    const sansPointeur = menuSansPointeur(evt.nativeEvent);
    const sous = indexDe(evt.target);
    const i = sous >= 0 ? sous : sansPointeur ? index : -1;
    const e = tries[i];
    if (i < 0 || e === undefined) return;
    evt.preventDefault();
    setEntete(null);
    if (i !== index) choisir(i);
    props.onMenu(e, sansPointeur ? positionSousLigne(zone.current, i, v.montrer) : undefined);
  };
  const appui = (evt: MouseEvent<HTMLDivElement>) => {
    const bouton = (evt.target as Element).closest?.("button, a[href]");
    if (bouton && bouton !== evt.currentTarget && evt.currentTarget.contains(bouton)) {
      evt.preventDefault();
      evt.currentTarget.focus({ preventScroll: true });
    }
  };
  const quitter = (evt: FocusEvent<HTMLDivElement>) => {
    if (!evt.currentTarget.contains(evt.relatedTarget as Node | null)) setEntete(null);
  };

  const actif = entete !== null ? idTitre(entete) : index >= 0 ? idLigne(index) : undefined;
  return (
    <div
      ref={attacher}
      className={cx("tableau", index < 0 && entete === null && "sans-choix", entete !== null && "dans-entete")}
      role="grid"
      tabIndex={0}
      aria-label={props.etiquette}
      aria-rowcount={n + 1}
      aria-colcount={colonnes.length}
      aria-activedescendant={actif}
      onKeyDown={touche}
      onClick={clic}
      onDoubleClick={doubleClic}
      onContextMenu={menu}
      onMouseDown={appui}
      onBlur={quitter}
    >
      <div ref={v.refEntete} className="tableau-entete" role="row" aria-rowindex={1}>
        {titres(true)}
      </div>
      <div ref={v.refContenu} className="tableau-corps" style={{ "--total": `${v.total}px` }}>
        {indices(v.debut, v.fin, index).map((i) => (
          <RangeeTableau
            key={cle(tries[i])}
            id={idLigne(i)}
            index={i}
            y={i * v.pas}
            choisie={i === index}
            element={tries[i]}
            colonnes={refColonnes}
            signature={signatureColonnes}
            version={props.version}
          />
        ))}
      </div>
    </div>
  );
}

function assigner<T>(ref: Ref<T> | undefined, valeur: T | null): void {
  if (typeof ref === "function") ref(valeur);
  else if (ref) (ref as { current: T | null }).current = valeur;
}

/** Une ligne du tableau : redessinée seulement quand son élément, sa place, son choix ou les colonnes changent. */
const RangeeTableau = memo(function RangeeTableau(p: {
  id: string;
  index: number;
  y: number;
  choisie: boolean;
  element: unknown;
  colonnes: { current: readonly Colonne<unknown>[] };
  signature: string;
  version: unknown;
}) {
  return (
    <div
      id={p.id}
      role="row"
      aria-rowindex={p.index + 2}
      aria-selected={p.choisie}
      data-index={p.index}
      className={cx("tableau-ligne", "cliquable", p.choisie && "choisie")}
      style={{ "--y": `${p.y}px` }}
    >
      {p.colonnes.current.map((c) => (
        <div key={c.cle} role="gridcell" className={cx("tableau-cellule", classesColonne(c.largeur, c.alignement))}>
          {c.rendu(p.element)}
        </div>
      ))}
    </div>
  );
});
