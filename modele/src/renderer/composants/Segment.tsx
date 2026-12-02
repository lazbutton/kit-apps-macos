import { cx } from "./cx";

export interface OptionSegment<V extends string | number> {
  valeur: V;
  libelle: string;
  titre?: string;
  /** Nombre affiché après le libellé (mono, discret). */
  compte?: number;
}

/** Choix exclusif de 2 à 4 options courtes. */
export function Segment<V extends string | number>(props: {
  options: readonly OptionSegment<V>[];
  valeur: V;
  onChange: (valeur: V) => void;
  etiquette: string;
  petit?: boolean;
  plein?: boolean;
  desactive?: boolean;
}) {
  return (
    <div className={cx("segment", props.petit && "petit", props.plein && "plein")} role="radiogroup" aria-label={props.etiquette}>
      {props.options.map((o) => (
        <button
          key={String(o.valeur)}
          type="button"
          role="radio"
          aria-checked={o.valeur === props.valeur}
          className={cx(o.valeur === props.valeur && "actif")}
          title={o.titre}
          disabled={props.desactive}
          onClick={() => props.onChange(o.valeur)}
        >
          {o.libelle}
          {o.compte !== undefined && <span className="compte">{o.compte}</span>}
        </button>
      ))}
    </div>
  );
}

/** Onglets d'un panneau (inspecteur). */
export function Onglets<V extends string>(props: { options: readonly OptionSegment<V>[]; valeur: V; onChange: (valeur: V) => void; etiquette: string }) {
  return (
    <div className="onglets" role="tablist" aria-label={props.etiquette}>
      {props.options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          role="tab"
          aria-selected={o.valeur === props.valeur}
          className={cx(o.valeur === props.valeur && "actif")}
          title={o.titre}
          onClick={() => props.onChange(o.valeur)}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}
