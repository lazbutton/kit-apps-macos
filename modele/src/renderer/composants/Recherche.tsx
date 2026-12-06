import type { Ref } from "react";
import { Icone } from "./Icone";

/**
 * Champ de recherche, pour l'en-tête d'une liste : loupe, saisie, raccourci affiché tant que le champ est
 * vide (⌘F), bouton pour l'effacer (hors de la tabulation : Échap fait de même au clavier). Échap efface,
 * puis rend la main (le champ perd le focus). Avec `onSuivant`, ↓ ou Entrée passent aux résultats (en
 * général : donner le focus à la liste filtrée), comme dans la recherche du Finder.
 *
 *   <ChampRecherche valeur={texte} onChange={setTexte} placeholder="Rechercher un son" raccourci="⌘F"
 *     onSuivant={() => liste.current?.focus()} />
 */
export function ChampRecherche(props: {
  valeur: string;
  onChange: (v: string) => void;
  placeholder?: string;
  /** Raccourci qui y mène, affiché quand le champ est vide : « ⌘F ». */
  raccourci?: string;
  /** Nom lu par VoiceOver (par défaut : le placeholder). */
  etiquette?: string;
  /** ↓ ou Entrée : passer aux résultats (le focus à la liste). */
  onSuivant?: () => void;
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
          if (e.key === "Escape") {
            e.stopPropagation();
            if (props.valeur) props.onChange("");
            else e.currentTarget.blur();
          } else if ((e.key === "ArrowDown" || e.key === "Enter") && props.onSuivant && !e.metaKey && !e.altKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            props.onSuivant();
          }
        }}
      />
      {props.valeur ? (
        <button
          type="button"
          className="recherche-effacer"
          title="Effacer la recherche (Échap)"
          aria-label="Effacer la recherche"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => props.onChange("")}
        >
          <Icone nom="fermer" />
        </button>
      ) : (
        props.raccourci && <kbd aria-hidden="true">{props.raccourci}</kbd>
      )}
    </label>
  );
}
