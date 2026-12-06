/**
 * Bouton à menu : « Trier par : Nom ⌄ » (un choix ; le menu coche la valeur courante) ou « Exporter ⌄ » (une
 * liste d'actions). Il ouvre le menu natif de macOS (ouvrirMenu), placé sous le bouton, aligné sur son bord
 * gauche, au clic comme au clavier (Entrée, Espace, ↓ ou ↑). Pour le contexte d'un écran entier (mode, projet),
 * dans l'en-tête : Selecteur (Disposition.tsx). Logique : choixMenu.ts.
 */
import { useState } from "react";
import { typo } from "@commun/format";
import type { ElementMenu } from "@commun/types";
import { type OptionMenu, elementsDuChoix, optionChoisie } from "./choixMenu";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";
import { ouvrirMenu, sousElement } from "./menu";

interface Commun {
  /** « Trier par » (avec la valeur : « Trier par : Nom »), « Exporter »… */
  libelle: string;
  icone?: NomIcone;
  petit?: boolean;
  /** fantome : sans fond (barre d'outils, en-tête). */
  variante?: "normal" | "fantome";
  desactive?: boolean;
  /** Bulle d'aide. */
  titre?: string;
}

export type PropsBoutonMenu<V extends string | number> =
  | (Commun & { options: readonly OptionMenu<V>[]; valeur: V; onChange: (valeur: V) => void })
  | (Commun & { elements: ElementMenu[]; onChoisir: (id: string) => void });

export function BoutonMenu<V extends string | number>(props: PropsBoutonMenu<V>) {
  const [ouvert, setOuvert] = useState(false);
  const courante = "options" in props ? props.options.find((o) => o.valeur === props.valeur) : undefined;

  const ouvrir = async (bouton: HTMLButtonElement) => {
    if (ouvert) return;
    setOuvert(true);
    try {
      if ("options" in props) {
        const choix = optionChoisie(props.options, await ouvrirMenu(elementsDuChoix(props.options, props.valeur), sousElement(bouton)));
        if (choix && choix.valeur !== props.valeur) props.onChange(choix.valeur);
      } else {
        const id = await ouvrirMenu(props.elements, sousElement(bouton));
        if (id !== null) props.onChoisir(id);
      }
    } finally {
      setOuvert(false);
    }
  };

  return (
    <button
      type="button"
      className={cx("bouton", "bouton-menu", props.variante === "fantome" && "fantome", props.petit && "petit")}
      aria-haspopup="menu"
      aria-expanded={ouvert}
      aria-label={courante ? typo(`${props.libelle} : ${courante.libelle}`) : undefined}
      disabled={props.desactive}
      title={props.titre}
      onClick={(e) => void ouvrir(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        void ouvrir(e.currentTarget);
      }}
    >
      {props.icone && <Icone nom={props.icone} />}
      {courante ? (
        <>
          <span className="bouton-menu-libelle">{typo(`${props.libelle} :`)}</span>
          <span className="bouton-menu-valeur">{courante.libelle}</span>
        </>
      ) : (
        <span>{props.libelle}</span>
      )}
      <Icone nom="chevron-bas" className="bouton-menu-chevron" />
    </button>
  );
}
