import type { Ref } from "react";
import { Icone } from "./Icone";

/**
 * Champ de recherche, pour l'en-tête d'une liste : loupe, saisie, raccourci affiché tant que le champ est
 * vide (⌘F), bouton pour l'effacer. Échap efface, puis rend la main (le champ perd le focus).
 */
export function ChampRecherche(props: {
  valeur: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Raccourci qui y mène, affiché quand le champ est vide : « ⌘F ». */
  raccourci?: string;
  /** Nom lu par VoiceOver (par défaut : le placeholder). */
  etiquette?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label className="recherche">
      <Icone nom="loupe" />
      <input
        ref={props.ref}
        type="search"
        value={props.valeur}
        placeholder={props.placeholder ?? "Rechercher"}
        aria-label={props.etiquette ?? props.placeholder ?? "Rechercher"}
        spellCheck={false}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          if (props.valeur) props.onChange("");
          else e.currentTarget.blur();
        }}
      />
      {props.valeur ? (
        <button type="button" className="recherche-effacer" title="Effacer la recherche" aria-label="Effacer la recherche" onClick={() => props.onChange("")}>
          <Icone nom="fermer" />
        </button>
      ) : (
        props.raccourci && <kbd>{props.raccourci}</kbd>
      )}
    </label>
  );
}
