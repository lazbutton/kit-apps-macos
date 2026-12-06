/**
 * Segment (choix exclusif de 2 à 4 options courtes, radiogroup) et onglets d'un panneau (tablist). Au clavier,
 * selon WAI-ARIA : un seul arrêt de tabulation (l'option choisie), ← → (et ↑ ↓ pour le segment) passent à
 * l'option voisine en la choisissant, Début et Fin à la première et à la dernière. Dans un Champ, le segment est
 * nommé par le libellé du champ (aria-labelledby) ; sinon par `etiquette`. Logique : deplacementClavier.ts.
 */
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";
import { arretTabulation, indexApresTouche, type OptionsDeplacement } from "./deplacementClavier";
import { useLiaisonChamp } from "./liaisonChamp";

export interface OptionSegment<V extends string | number> {
  valeur: V;
  libelle: string;
  titre?: string;
  /** Nombre affiché après le libellé (mono, discret). */
  compte?: number;
  /** Option indisponible (sautée au clavier). */
  desactive?: boolean;
}

/** Arrêt unique et déplacement au clavier d'un groupe de boutons ; le déplacement choisit l'option atteinte. */
function useGroupeClavier<V extends string | number>(
  options: readonly OptionSegment<V>[],
  valeur: V,
  onChange: (v: V) => void,
  deplacement: Omit<OptionsDeplacement, "desactives">,
  tousDesactives?: boolean,
) {
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const desactives = options.map((o) => !!tousDesactives || !!o.desactive);
  const arret = arretTabulation(
    options.findIndex((o) => o.valeur === valeur),
    options.length,
    desactives,
  );
  const surTouche = (e: KeyboardEvent<HTMLElement>) => {
    if (e.metaKey || e.altKey || e.ctrlKey) return;
    const courant = boutons.current.findIndex((b) => b === e.target);
    if (courant < 0) return;
    const i = indexApresTouche(e.key, courant, options.length, { ...deplacement, desactives });
    if (i === null) return;
    e.preventDefault();
    boutons.current[i]?.focus();
    if (options[i].valeur !== valeur) onChange(options[i].valeur);
  };
  const lier = (i: number) => ({
    ref: (b: HTMLButtonElement | null) => {
      boutons.current[i] = b;
    },
    tabIndex: i === arret ? 0 : -1,
    disabled: desactives[i],
  });
  return { surTouche, lier };
}

/** Choix exclusif de 2 à 4 options courtes. */
export function Segment<V extends string | number>(props: {
  options: readonly OptionSegment<V>[];
  valeur: V;
  onChange: (valeur: V) => void;
  /** Nom accessible hors d'un Champ (dans un Champ, son libellé le nomme). */
  etiquette?: string;
  petit?: boolean;
  plein?: boolean;
  desactive?: boolean;
  id?: string;
}) {
  const liaison = useLiaisonChamp("groupe", { id: props.id, etiquette: props.etiquette });
  const { surTouche, lier } = useGroupeClavier(props.options, props.valeur, props.onChange, { orientation: "les-deux", boucle: true }, props.desactive);
  return (
    <div {...liaison} className={cx("segment", props.petit && "petit", props.plein && "plein")} role="radiogroup" aria-disabled={props.desactive || undefined} onKeyDown={surTouche}>
      {props.options.map((o, i) => (
        <button
          key={String(o.valeur)}
          {...lier(i)}
          type="button"
          role="radio"
          aria-checked={o.valeur === props.valeur}
          className={cx(o.valeur === props.valeur && "actif")}
          title={o.titre}
          onClick={() => o.valeur !== props.valeur && props.onChange(o.valeur)}
        >
          {o.libelle}
          {o.compte !== undefined && <span className="compte">{o.compte}</span>}
        </button>
      ))}
    </div>
  );
}

/** Ids d'un onglet et de son panneau (aria-controls), dérivés du préfixe `id` des onglets. */
export const idsOnglet = (prefixe: string, valeur: string) => {
  const base = `${prefixe}-${encodeURIComponent(valeur)}`;
  return { onglet: base, panneau: `${base}-panneau` };
};

/**
 * Onglets d'un panneau à plusieurs vues. Avec `id` (préfixe), chaque onglet porte un id et l'onglet choisi
 * désigne son panneau (aria-controls ; les autres panneaux ne sont pas rendus) : le contenu se pose dans
 * `<PanneauOnglet onglets={id} valeur={…}>`.
 */
export function Onglets<V extends string>(props: { options: readonly OptionSegment<V>[]; valeur: V; onChange: (valeur: V) => void; etiquette: string; id?: string }) {
  const { surTouche, lier } = useGroupeClavier(props.options, props.valeur, props.onChange, { orientation: "horizontale", boucle: true });
  return (
    <div className="onglets" role="tablist" aria-label={props.etiquette} onKeyDown={surTouche}>
      {props.options.map((o, i) => {
        const ids = props.id ? idsOnglet(props.id, o.valeur) : undefined;
        return (
          <button
            key={o.valeur}
            {...lier(i)}
            id={ids?.onglet}
            aria-controls={o.valeur === props.valeur ? ids?.panneau : undefined}
            type="button"
            role="tab"
            aria-selected={o.valeur === props.valeur}
            className={cx(o.valeur === props.valeur && "actif")}
            title={o.titre}
            onClick={() => o.valeur !== props.valeur && props.onChange(o.valeur)}
          >
            {o.libelle}
            {o.compte !== undefined && <span className="compte">{o.compte}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Panneau d'un onglet (role tabpanel), nommé par son onglet ; atteint par Tab depuis les onglets. */
export function PanneauOnglet(props: { onglets: string; valeur: string; children: ReactNode }) {
  const ids = idsOnglet(props.onglets, props.valeur);
  return (
    <div role="tabpanel" id={ids.panneau} aria-labelledby={ids.onglet} tabIndex={0}>
      {props.children}
    </div>
  );
}
