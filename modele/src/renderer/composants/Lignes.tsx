/**
 * Liste de la zone principale (gabarit « Liste et détail ») : des lignes de 52 px — un badge ou une icône,
 * un titre et une ligne de détail discrète, une fin à droite (date, durée, état), des actions au survol.
 * Elle se pilote au clavier comme une liste du Finder : ↑ ↓, Page↑ Page↓, Début Fin pour choisir (sans
 * ligne choisie, ↓ prend la première), Entrée ou double-clic pour ouvrir, Espace pour un aperçu, menu
 * contextuel (clic droit sur une ligne, ou ⇧F10 sur la ligne choisie : le menu s'ouvre alors sous elle ; un
 * clic droit hors des lignes n'ouvre rien). La ligne choisie reste visible : centrée si la liste s'ouvre
 * dessus, sinon la liste défile du minimum nécessaire (une ligne cliquée ne bouge pas sous le pointeur).
 *
 * Virtuelle (virtuel.ts) : seules les lignes visibles existent, des dizaines de milliers d'éléments restent
 * fluides ; une flèche ne redessine que les deux lignes qui changent. Pour cela `rendu` ne doit dépendre que
 * de l'élément et du choix (ce qui bouge seul, comme un badge d'écoute, s'abonne lui-même à son magasin) ;
 * s'il dépend d'autre chose (texte recherché surligné…), le passer dans `version`. La liste doit avoir une
 * hauteur bornée (dans `Principal`, c'est le cas).
 *
 * Accessibilité : un `listbox` qui garde le focus (aria-activedescendant sur la ligne choisie, toujours
 * présente dans la page), aria-setsize / aria-posinset sur les lignes ; les boutons des lignes (badge,
 * actions) sont hors de la tabulation et ne prennent pas le focus au clic : le clavier passe par la liste.
 *
 *   <ListeLignes etiquette="Projets" elements={projets} cle={(p) => p.id} choisi={id} onChoisir={choisir}
 *     onActiver={ouvrir} onEspace={ecouter} onMenu={(p, position) => void ouvrirMenu(elementsDe(p), position)}
 *     rendu={(p) => <Ligne debut={<Badge icone="note" />} titre={p.nom} detail="3 fichiers" fin="il y a 2 j" />} />
 */
import { memo, useCallback, useId, useLayoutEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import { cx } from "./cx";
import { estToucheMenu, indexApresTouche, indices, menuSansPointeur, positionSousLigne, useChoisiVisible, useVirtuel } from "./virtuel";

export function ListeLignes<T>(props: {
  etiquette: string;
  elements: readonly T[];
  cle: (element: T) => string;
  choisi: string | null;
  onChoisir: (cle: string) => void;
  /** Entrée ou double-clic : ouvrir. */
  onActiver?: (element: T) => void;
  /** Espace : aperçu, écoute… */
  onEspace?: (element: T) => void;
  /**
   * Clic droit sur une ligne, ou ⇧F10 sur la ligne choisie : en général ouvrirMenu(…). `position` : au
   * clavier, sous la ligne (à passer à ouvrirMenu) ; à la souris, absente (le menu s'ouvre sous le pointeur).
   */
  onMenu?: (element: T, position?: { x: number; y: number }) => void;
  /** Autres touches ; vrai si la touche a été traitée. */
  onTouche?: (evt: KeyboardEvent<HTMLDivElement>, choisi: T | undefined) => boolean;
  /** Contenu d'une ligne, en général une <Ligne> : ne dépend que de l'élément et du choix (sinon `version`). */
  rendu: (element: T, choisi: boolean) => ReactNode;
  /** Change quand `rendu` dépend d'autre chose que l'élément et le choix : les lignes visibles se redessinent. */
  version?: unknown;
  /** Ce qui s'affiche quand il n'y a aucun élément (un <Vide>, un <Squelette> au premier chargement). */
  vide?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const { elements, choisi, cle } = props;
  const n = elements.length;
  const prefixe = useId();
  const id = (i: number) => `${prefixe}-${i}`;
  // `cle` n'est pas une dépendance : une fonction recréée à chaque rendu, mais toujours la même règle
  const index = useMemo(() => (choisi === null ? -1 : elements.findIndex((e) => cle(e) === choisi)), [elements, choisi]);

  const v = useVirtuel({ nombre: n, hauteur: "--h-ligne-double", ecart: "--e-1", horsTabulation: true });
  useChoisiVisible(v, choisi, index);

  // la dernière version des fonctions de l'appelant, pour les lignes mémorisées et les événements
  const courant = useRef(props);
  courant.current = props;
  const rendu = useRef(props.rendu as (e: unknown, choisi: boolean) => ReactNode);
  rendu.current = props.rendu as (e: unknown, choisi: boolean) => ReactNode;

  // la zone (refZone de virtuel) et la ref de l'appelant (focus) sur le même élément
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
  // une ref d'appelant qui change (fonction écrite en ligne) reçoit quand même l'élément
  useLayoutEffect(() => {
    if (zone.current) assigner(props.ref, zone.current);
  }, [props.ref]);

  if (!n) return <div className="lignes-vide">{props.vide}</div>;

  /** La ligne sous un événement (délégation : une seule fonction pour toutes les lignes). */
  const indexDe = (cible: EventTarget): number => {
    const ligne = (cible as Element).closest?.("[data-index]");
    return ligne instanceof HTMLElement && zone.current?.contains(ligne) ? Number(ligne.dataset.index) : -1;
  };
  const choisir = (i: number) => {
    const e = elements[i];
    if (e !== undefined) props.onChoisir(cle(e));
  };

  const touche = (evt: KeyboardEvent<HTMLDivElement>) => {
    // un bouton d'une ligne a le focus (VoiceOver) : Entrée et Espace sont les siens, ils agissent sur sa ligne
    if (evt.target !== evt.currentTarget) return;
    const element = index >= 0 ? elements[index] : undefined;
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
    if (i >= 0) choisir(i);
  };
  const doubleClic = (evt: MouseEvent<HTMLDivElement>) => {
    const i = indexDe(evt.target);
    const e = elements[i];
    if (i >= 0 && e !== undefined) props.onActiver?.(e);
  };
  const menu = (evt: MouseEvent<HTMLDivElement>) => {
    if (!props.onMenu) return;
    // sur une ligne : la choisir, puis son menu. Hors d'une ligne (marge, place sous la dernière) : rien
    // pour un clic droit, qui ne vise aucun élément ; seul un menu demandé sans pointeur (VoiceOver sur la
    // liste) vise la ligne choisie. Sans pointeur, le menu s'ouvre sous la ligne, sinon sous le pointeur.
    const sansPointeur = menuSansPointeur(evt.nativeEvent);
    const sous = indexDe(evt.target);
    const i = sous >= 0 ? sous : sansPointeur ? index : -1;
    const e = elements[i];
    if (i < 0 || e === undefined) return;
    evt.preventDefault();
    if (i !== index) choisir(i);
    props.onMenu(e, sansPointeur ? positionSousLigne(zone.current, i, v.montrer) : undefined);
  };
  // un clic sur un bouton d'une ligne (badge, action) le déclenche sans lui donner le focus : il reste à la liste
  const appui = (evt: MouseEvent<HTMLDivElement>) => {
    const bouton = (evt.target as Element).closest?.("button, a[href]");
    if (bouton && bouton !== evt.currentTarget && evt.currentTarget.contains(bouton)) {
      evt.preventDefault();
      evt.currentTarget.focus({ preventScroll: true });
    }
  };

  return (
    <div
      ref={attacher}
      className={cx("lignes", index < 0 && "sans-choix")}
      role="listbox"
      tabIndex={0}
      aria-label={props.etiquette}
      aria-activedescendant={index >= 0 ? id(index) : undefined}
      onKeyDown={touche}
      onClick={clic}
      onDoubleClick={doubleClic}
      onContextMenu={menu}
      onMouseDown={appui}
    >
      <div ref={v.refContenu} className="lignes-contenu" style={{ "--total": `${v.total}px` }}>
        {indices(v.debut, v.fin, index).map((i) => (
          <LigneVirtuelle
            key={cle(elements[i])}
            id={id(i)}
            index={i}
            nombre={n}
            y={i * v.pas}
            choisie={i === index}
            element={elements[i]}
            rendu={rendu}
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

/** Une ligne de la liste virtuelle : redessinée seulement quand son élément, sa place ou son choix changent. */
const LigneVirtuelle = memo(function LigneVirtuelle(p: {
  id: string;
  index: number;
  nombre: number;
  y: number;
  choisie: boolean;
  element: unknown;
  rendu: { current: (element: unknown, choisie: boolean) => ReactNode };
  version: unknown;
}) {
  return (
    <div
      id={p.id}
      role="option"
      aria-selected={p.choisie}
      aria-setsize={p.nombre}
      aria-posinset={p.index + 1}
      data-index={p.index}
      className={cx("ligne", "cliquable", p.choisie && "choisie")}
      style={{ "--y": `${p.y}px` }}
    >
      {p.rendu.current(p.element, p.choisie)}
    </div>
  );
});

/**
 * Contenu d'une ligne : `debut` (Badge, icône), titre et détail (une ligne chacun, tronqués), `fin` à
 * droite (mono discret : date, durée, état en un mot), `actions` au survol (BoutonIcone petite ; un clic
 * sur elles ne choisit pas la ligne).
 */
export function Ligne(props: { debut?: ReactNode; titre: ReactNode; detail?: ReactNode; fin?: ReactNode; actions?: ReactNode }) {
  return (
    <>
      {props.debut && <span className="ligne-debut">{props.debut}</span>}
      <span className="ligne-texte">
        <span className="ligne-titre">{props.titre}</span>
        {props.detail && <span className="ligne-detail">{props.detail}</span>}
      </span>
      {props.actions && (
        <span className="ligne-actions" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          {props.actions}
        </span>
      )}
      {props.fin !== undefined && <span className="ligne-fin">{props.fin}</span>}
    </>
  );
}
