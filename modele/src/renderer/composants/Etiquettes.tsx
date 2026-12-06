/**
 * Saisie d'étiquettes, façon NSTokenField : des pastilles (`.etiquette`) avec ×, suivies d'une saisie.
 *  - Entrée ou une virgule ajoute ce qui est tapé (un collage « a, b, c » en ajoute trois) ; quitter le champ
 *    aussi (pas quand on passe à une pastille ou à une autre app : le mot reste en saisie) ; pas de doublon, sans
 *    tenir compte des accents ni de la casse (la pastille déjà là s'éclaire) ;
 *  - Retour arrière sur une saisie vide retire la dernière ; ← depuis le début de la saisie passe sur les
 *    pastilles (← → entre elles, Retour arrière ou Suppr retire, Échap ou → après la dernière revient) ;
 *  - `suggestions` facultatives : filtrées pendant la frappe (sans accents ni casse), ↓ les ouvre, ↑ ↓
 *    choisissent, Entrée ajoute, Échap les ferme (combobox, aria-activedescendant) ; liste sous le champ,
 *    dans le flux (jamais coupée par un panneau qui défile) ;
 *  - `max` facultatif : compteur discret « 3/5 », plus rien ne s'ajoute une fois atteint ;
 *  - `saisieInitiale` : texte déjà tapé au premier rendu (comme defaultValue) ; s'il a des suggestions, leur
 *    liste est ouverte (le catalogue montre ainsi cet état).
 * Dans un Champ, nommée par son libellé ; son erreur entoure le champ de rouge. Logique : saisieEtiquettes.ts.
 */
import { useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { typo } from "@commun/format";
import { cx } from "./cx";
import { Icone } from "./Icone";
import { estInvalide, useLiaisonChamp } from "./liaisonChamp";
import { ajouterEtiquettes, decouperSaisie, filtrerSuggestions, indexDoublon, suggestionSuivante } from "./saisieEtiquettes";

export function ChampEtiquettes(props: {
  valeurs: readonly string[];
  onChange: (valeurs: string[]) => void;
  suggestions?: readonly string[];
  max?: number;
  placeholder?: string;
  desactive?: boolean;
  /** Nom accessible hors d'un Champ. */
  etiquette?: string;
  id?: string;
  /** Texte déjà tapé au premier rendu (non contrôlé, comme defaultValue). */
  saisieInitiale?: string;
}) {
  const { valeurs, max } = props;
  const base = useId();
  const idListe = `${base}-suggestions`;
  const idCompte = `${base}-compte`;
  const groupe = useLiaisonChamp("groupe", { etiquette: props.etiquette });
  const saisie = useLiaisonChamp("saisie", { id: props.id, etiquette: props.etiquette, decritPar: max ? idCompte : undefined });
  const [texte, setTexte] = useState(props.saisieInitiale ?? "");
  const [ouverte, setOuverte] = useState(() => !!props.saisieInitiale?.trim());
  const [active, setActive] = useState(-1);
  const racine = useRef<HTMLDivElement>(null);
  const entree = useRef<HTMLInputElement>(null);
  const pastilles = useRef<HTMLSpanElement>(null);

  const plein = max !== undefined && valeurs.length >= max;
  const proposees = props.suggestions && !plein ? filtrerSuggestions(props.suggestions, texte, valeurs) : [];
  const listeVisible = ouverte && proposees.length > 0;
  const doublon = indexDoublon(valeurs, texte);

  const ajouter = (textes: string[], reste = "") => {
    const r = ajouterEtiquettes(valeurs, textes, max);
    if (r.ajoutees.length) props.onChange(r.valeurs);
    setTexte(reste);
    setActive(-1);
    setOuverte(reste.trim() !== "");
  };
  const retirer = (i: number) => props.onChange(valeurs.filter((_, j) => j !== i));
  const boutonsRetirer = () => Array.from(pastilles.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);

  const surTouche = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const debut = e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0;
    switch (e.key) {
      case "Enter":
        if (listeVisible && active >= 0) ajouter([proposees[active]]);
        else if (texte.trim()) ajouter([texte]);
        else return;
        break;
      case "ArrowDown":
      case "ArrowUp":
        if (!props.suggestions || plein) return;
        if (!listeVisible) {
          setOuverte(true);
          setActive(e.key === "ArrowDown" ? 0 : -1);
        } else setActive(suggestionSuivante(active, e.key === "ArrowDown" ? 1 : -1, proposees.length));
        break;
      case "Escape":
        if (listeVisible) setOuverte(false);
        else if (texte) setTexte("");
        else return;
        e.stopPropagation();
        break;
      case "Backspace":
        if (texte || !valeurs.length) return;
        retirer(valeurs.length - 1);
        break;
      case "ArrowLeft":
        if (!debut || !valeurs.length) return;
        boutonsRetirer().at(-1)?.focus();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  // quitter le champ ajoute ce qui est tapé ; pas si le focus reste dans le champ (une pastille, son ×) ni si
  // c'est la fenêtre qui perd le focus (⌘Tab vers une autre app : on retrouve le mot en saisie au retour)
  const surSortie = (e: FocusEvent<HTMLInputElement>) => {
    setOuverte(false);
    const vers = e.relatedTarget;
    if (vers instanceof Node && racine.current?.contains(vers)) return;
    if (!document.hasFocus()) return;
    if (texte.trim()) ajouter([texte]);
  };

  const surTouchePastille = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const boutons = boutonsRetirer();
    switch (e.key) {
      case "ArrowLeft":
        boutons[Math.max(0, i - 1)]?.focus();
        break;
      case "ArrowRight":
        if (i + 1 < boutons.length) boutons[i + 1].focus();
        else entree.current?.focus();
        break;
      case "Backspace":
      case "Delete":
        retirer(i);
        // la pastille voisine prend le focus, sinon la saisie
        requestAnimationFrame(() => {
          const restants = boutonsRetirer();
          (restants[e.key === "Backspace" ? Math.max(0, i - 1) : i] ?? entree.current)?.focus();
        });
        break;
      case "Escape":
        entree.current?.focus();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div className="etiquettes" ref={racine}>
      <div
        {...groupe}
        // la saisie porte la description et l'erreur (role="group" ne prend pas aria-invalid)
        aria-describedby={undefined}
        aria-invalid={undefined}
        role="group"
        className={cx("etiquettes-saisie", estInvalide(groupe) && "invalide", props.desactive && "desactivee")}
        onMouseDown={(e) => {
          // un clic dans le champ, ailleurs que sur un ×, place le curseur dans la saisie
          if (!(e.target as HTMLElement).closest("button, input")) {
            e.preventDefault();
            entree.current?.focus();
          }
        }}
      >
        <span className="etiquettes-pastilles" ref={pastilles}>
          {valeurs.map((v, i) => (
            <span key={v} className={cx("etiquette", i === doublon && "existe")}>
              <span className="etiquette-texte">{v}</span>
              {!props.desactive && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={typo(`Retirer : ${v}`)}
                  title="Retirer"
                  onClick={() => {
                    retirer(i);
                    entree.current?.focus();
                  }}
                  onKeyDown={(e) => surTouchePastille(e, i)}
                >
                  <Icone nom="fermer" />
                </button>
              )}
            </span>
          ))}
        </span>
        <input
          {...saisie}
          ref={entree}
          className="etiquettes-entree"
          type="text"
          value={texte}
          placeholder={valeurs.length ? undefined : props.placeholder}
          disabled={props.desactive}
          readOnly={plein}
          spellCheck={false}
          autoComplete="off"
          role={props.suggestions ? "combobox" : undefined}
          aria-autocomplete={props.suggestions ? "list" : undefined}
          aria-expanded={props.suggestions ? listeVisible : undefined}
          aria-controls={props.suggestions ? idListe : undefined}
          aria-activedescendant={listeVisible && active >= 0 ? `${idListe}-${active}` : undefined}
          onChange={(e) => {
            const { completes, reste } = decouperSaisie(e.target.value);
            if (completes.length) ajouter(completes, reste);
            else {
              setTexte(reste);
              setActive(-1);
              setOuverte(reste.trim() !== "");
            }
          }}
          onKeyDown={surTouche}
          onBlur={surSortie}
        />
        {max !== undefined && (
          <span id={idCompte} className="etiquettes-compte mono">
            {valeurs.length}/{max}
          </span>
        )}
      </div>
      {props.suggestions && (
        <ul id={idListe} role="listbox" className="etiquettes-suggestions" aria-label="Suggestions" hidden={!listeVisible}>
          {listeVisible &&
            proposees.map((s, i) => (
              <li
                key={s}
                id={`${idListe}-${i}`}
                role="option"
                aria-selected={i === active}
                className={cx("cliquable", i === active && "active")}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => ajouter([s])}
              >
                {s}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
