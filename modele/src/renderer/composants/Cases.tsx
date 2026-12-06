/**
 * Cases à cocher et boutons radio, sur de vrais `input` (VoiceOver, clavier et clic sur le texte natifs) :
 *  - `CaseACocher` : case de 14 px (comme sur macOS, alignée sur le texte de 13 px), cochée sur fond `--accent`
 *    avec une coche, état mixte (tiret, aria-checked="mixed") pour « une partie seulement », libellé à droite,
 *    description discrète dessous ; dans un Champ sans libellé propre, nommée par le libellé du champ ;
 *  - `GroupeCases` : plusieurs cases d'un même champ (« Formats : WAV, MP3, FLAC ») ; un groupe nommé par le
 *    libellé du Champ et décrit par son aide ou son erreur (VoiceOver : « Formats, groupe ») ; chaque case garde
 *    son libellé et passe en erreur avec le champ ;
 *  - `GroupeRadio` : 2 à 6 options en colonne, avec une description facultative ; un seul arrêt de
 *    tabulation (l'option choisie) et les flèches passent d'une option à l'autre en la choisissant (boutons
 *    radio natifs d'un même nom). Plus court et sur une ligne : Segment.
 * Dans un Champ en erreur, les cases et les radios non cochées sont cerclées de rouge (aria-invalid).
 */
import { useId, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { typo } from "@commun/format";
import { cx } from "./cx";
import { Icone } from "./Icone";
import { ContexteChamp, useChampAutour, useLiaisonChamp } from "./liaisonChamp";

/** Case à cocher ; `valeur` "mixte" : une partie seulement (un clic coche tout). Dans un Champ en erreur : aria-invalid. */
export function CaseACocher(props: {
  valeur: boolean | "mixte";
  onChange: (v: boolean) => void;
  /** Texte à droite de la case (il la nomme ; un clic dessus la coche). */
  libelle?: ReactNode;
  /** Précision discrète sous le libellé. */
  description?: ReactNode;
  desactive?: boolean;
  id?: string;
  /** Nom accessible sans libellé, hors d'un Champ. */
  etiquette?: string;
}) {
  const idDescription = useId();
  const avecDescription = props.description !== undefined && props.description !== null && props.description !== false;
  const liaison = useLiaisonChamp("saisie", {
    id: props.id,
    etiquette: props.etiquette,
    nomme: props.libelle !== undefined,
    decritPar: avecDescription ? idDescription : undefined,
  });
  const entree = useRef<HTMLInputElement>(null);
  const mixte = props.valeur === "mixte";
  // l'état mixte n'existe qu'en propriété DOM (indeterminate), à reposer après chaque rendu
  useLayoutEffect(() => {
    if (entree.current) entree.current.indeterminate = mixte;
  });
  const boite = (
    <span className="case-boite">
      <input
        {...liaison}
        ref={entree}
        type="checkbox"
        className="case-entree"
        checked={props.valeur === true}
        aria-checked={mixte ? "mixed" : undefined}
        disabled={props.desactive}
        onChange={(e) => {
          props.onChange(e.target.checked);
          // refusé par le parent, l'état mixte doit revenir (le navigateur l'a retiré)
          if (mixte) e.currentTarget.indeterminate = true;
        }}
      />
      {(mixte || props.valeur === true) && <Icone nom={mixte ? "moins" : "coche"} />}
    </span>
  );
  if (props.libelle === undefined) return <span className={cx("case", props.desactive && "desactivee")}>{boite}</span>;
  return (
    <label className={cx("case", "cliquable", props.desactive && "desactivee")}>
      {boite}
      <span className="case-texte">
        <span className="case-libelle">{typeof props.libelle === "string" ? typo(props.libelle) : props.libelle}</span>
        {avecDescription && (
          <span id={idDescription} className="case-description">
            {typeof props.description === "string" ? typo(props.description) : props.description}
          </span>
        )}
      </span>
    </label>
  );
}

// dans un GroupeCases, aucune case ne prend l'id du champ : c'est le groupe que le libellé nomme
const sansId = () => () => {};

/**
 * Cases d'un même champ, en colonne : `<Champ libelle="Formats" erreur={…}><GroupeCases>{cases}</GroupeCases></Champ>`.
 * Le groupe porte le nom (libellé du Champ, ou `etiquette` hors d'un Champ) et la description (aide ou erreur) ;
 * les cases, leur propre libellé, et l'erreur (aria-invalid, contour rouge).
 */
export function GroupeCases(props: { children: ReactNode; etiquette?: string; id?: string }) {
  const liaison = useLiaisonChamp("groupe", { id: props.id, etiquette: props.etiquette });
  const ctx = useChampAutour();
  const interieur = useMemo(() => (ctx ? { ...ctx, idDescription: undefined, declarer: sansId, proprietaire: undefined } : null), [ctx]);
  return (
    // aria-invalid n'est pas pris en charge par role="group" : ce sont les cases qui le portent
    <div {...liaison} aria-invalid={undefined} role="group" className="groupe-cases">
      {interieur ? <ContexteChamp.Provider value={interieur}>{props.children}</ContexteChamp.Provider> : props.children}
    </div>
  );
}

export interface OptionRadio<V extends string | number> {
  valeur: V;
  libelle: string;
  description?: string;
  desactive?: boolean;
}

/** Choix exclusif de 2 à 6 options en colonne, chacune avec une description facultative. */
export function GroupeRadio<V extends string | number>(props: {
  options: readonly OptionRadio<V>[];
  /** null : aucune option choisie (la tabulation entre sur la première). */
  valeur: V | null;
  onChange: (v: V) => void;
  /** Nom accessible hors d'un Champ (dans un Champ, son libellé le nomme). */
  etiquette?: string;
  desactive?: boolean;
  id?: string;
}) {
  const liaison = useLiaisonChamp("groupe", { id: props.id, etiquette: props.etiquette });
  const nom = useId();
  return (
    <div {...liaison} className="groupe-radio" role="radiogroup" aria-disabled={props.desactive || undefined}>
      {props.options.map((o, i) => {
        const desactive = props.desactive || o.desactive;
        const idDescription = o.description ? `${nom}-${i}` : undefined;
        return (
          <label key={String(o.valeur)} className={cx("case", "cliquable", desactive && "desactivee")}>
            <span className="case-boite">
              <input
                type="radio"
                className="case-entree case-radio"
                name={nom}
                value={String(o.valeur)}
                checked={o.valeur === props.valeur}
                disabled={desactive}
                aria-describedby={idDescription}
                onChange={(e) => e.target.checked && props.onChange(o.valeur)}
              />
            </span>
            <span className="case-texte">
              <span className="case-libelle">{typo(o.libelle)}</span>
              {o.description && (
                <span id={idDescription} className="case-description">
                  {typo(o.description)}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
