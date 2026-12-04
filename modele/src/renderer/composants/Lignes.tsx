/**
 * Liste de la zone principale (gabarit « Liste et détail ») : des lignes de 52 px — un badge ou une icône,
 * un titre et une ligne de détail discrète, une fin à droite (date, durée, état), des actions au survol.
 * Elle se pilote au clavier comme une liste du Finder : ↑ ↓ (⇞ ⇟, ↖ ↘) pour choisir, Entrée ou double-clic
 * pour ouvrir, Espace pour un aperçu ; la ligne choisie reste visible.
 *
 *   <ListeLignes etiquette="Projets" elements={projets} cle={(p) => p.id} choisi={id} onChoisir={choisir}
 *     onActiver={ouvrir} onEspace={ecouter}
 *     rendu={(p) => <Ligne debut={<Badge icone="note" />} titre={p.nom} detail="3 fichiers" fin="il y a 2 j" />} />
 */
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { cx } from "./cx";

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
  /** Clic droit : en général ouvrirMenu(…). */
  onMenu?: (element: T) => void;
  /** Autres touches ; vrai si la touche a été traitée. */
  onTouche?: (evt: KeyboardEvent<HTMLDivElement>, choisi: T | undefined) => boolean;
  /** Contenu d'une ligne, en général une <Ligne>. */
  rendu: (element: T, choisi: boolean) => ReactNode;
  /** Ce qui s'affiche quand il n'y a aucun élément (un <Vide>). */
  vide?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const prefixe = useId();
  const index = props.elements.findIndex((e) => props.cle(e) === props.choisi);
  const id = (i: number) => `${prefixe}-${i}`;
  const premierRendu = useRef(true);

  // la ligne choisie reste visible (clavier, sélection venue d'ailleurs)
  useEffect(() => {
    if (index < 0) return;
    const ligne = document.getElementById(`${prefixe}-${index}`);
    if (ligne) montrerLigne(ligne, premierRendu.current);
    premierRendu.current = false;
  }, [index, prefixe]);

  if (!props.elements.length) return <div className="lignes-vide">{props.vide}</div>;

  const choisir = (i: number) => {
    const e = props.elements[Math.max(0, Math.min(props.elements.length - 1, i))];
    if (e) props.onChoisir(props.cle(e));
  };

  const touche = (evt: KeyboardEvent<HTMLDivElement>) => {
    const courant = index >= 0 ? props.elements[index] : undefined;
    if (props.onTouche?.(evt, courant)) return;
    if (evt.metaKey || evt.ctrlKey || evt.altKey) return;
    const pas: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 };
    if (evt.key in pas) {
      evt.preventDefault();
      choisir(index < 0 ? 0 : index + pas[evt.key]);
    } else if (evt.key === "Home" || evt.key === "End") {
      evt.preventDefault();
      choisir(evt.key === "Home" ? 0 : props.elements.length - 1);
    } else if (evt.key === "Enter" && courant && props.onActiver) {
      evt.preventDefault();
      props.onActiver(courant);
    } else if (evt.key === " " && courant && props.onEspace) {
      evt.preventDefault();
      props.onEspace(courant);
    }
  };

  return (
    <div
      ref={props.ref}
      className="lignes"
      role="listbox"
      tabIndex={0}
      aria-label={props.etiquette}
      aria-activedescendant={index >= 0 ? id(index) : undefined}
      onKeyDown={touche}
    >
      {props.elements.map((e, i) => {
        const choisie = i === index;
        return (
          <div
            key={props.cle(e)}
            id={id(i)}
            role="option"
            aria-selected={choisie}
            className={cx("ligne", "cliquable", choisie && "choisie")}
            onClick={() => props.onChoisir(props.cle(e))}
            onDoubleClick={props.onActiver && (() => props.onActiver?.(e))}
            onContextMenu={
              props.onMenu &&
              ((evt) => {
                evt.preventDefault();
                props.onChoisir(props.cle(e));
                props.onMenu?.(e);
              })
            }
          >
            {props.rendu(e, choisie)}
          </div>
        );
      })}
    </div>
  );
}

/** La zone qui défile autour d'un élément (la liste elle-même, ou le panneau qui la contient). */
function zoneDefilante(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/**
 * Fait voir la ligne en ne déplaçant que la zone qui défile autour d'elle, et seulement si la liste est à
 * l'écran (scrollIntoView déplacerait aussi la page autour : le catalogue, un panneau voisin).
 */
function montrerLigne(ligne: HTMLElement, centrer: boolean): void {
  const zone = zoneDefilante(ligne);
  const liste = ligne.parentElement;
  if (!zone || !liste) return;
  const z = zone.getBoundingClientRect();
  const l = liste.getBoundingClientRect();
  if (l.top >= z.bottom || l.bottom <= z.top) return;
  const r = ligne.getBoundingClientRect();
  if (centrer) zone.scrollTop += r.top - z.top - (z.height - r.height) / 2;
  else if (r.top < z.top) zone.scrollTop -= z.top - r.top;
  else if (r.bottom > z.bottom) zone.scrollTop += r.bottom - z.bottom;
}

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
