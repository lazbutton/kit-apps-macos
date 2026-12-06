/**
 * Petit magasin d'état partagé (sans bibliothèque) : lire, écrire, s'abonner ; useMagasin() dans React.
 * creerMagasinMemorise() garde sa valeur dans localStorage (préférences d'affichage) et vérifie ce qu'il
 * relit : un JSON abîmé ou d'un autre type que le défaut ne passe pas.
 */
import { useSyncExternalStore } from "react";

export interface Magasin<T> {
  lire(): T;
  ecrire(valeur: T | ((avant: T) => T)): void;
  abonner(fn: () => void): () => void;
}

export function creerMagasin<T>(initial: T, surEcriture?: (valeur: T) => void): Magasin<T> {
  let valeur = initial;
  const abonnes = new Set<() => void>();
  return {
    lire: () => valeur,
    ecrire(v) {
      const suivante = typeof v === "function" ? (v as (avant: T) => T)(valeur) : v;
      if (Object.is(suivante, valeur)) return;
      valeur = suivante;
      surEcriture?.(valeur);
      for (const fn of abonnes) fn();
    },
    abonner(fn) {
      abonnes.add(fn);
      return () => abonnes.delete(fn);
    },
  };
}

export function useMagasin<T>(m: Magasin<T>): T {
  return useSyncExternalStore(m.abonner, m.lire);
}

export interface OptionsMemorise<T> {
  /**
   * Contrôle ce qui a été relu, déjà complété par les défauts (une valeur hors d'une liste, un nombre hors
   * des bornes…) ; false, ou une exception : on repart du défaut.
   */
  valider?: (valeur: T) => boolean;
}

/**
 * Magasin dont la valeur survit au rechargement de l'interface (localStorage, sous `cle`). Ce qui est relu
 * passe par relireMemorise() : défaut si c'est abîmé ou d'un autre type, objet complété clé par clé.
 *   export const tri = creerMagasinMemorise("tri", { par: "date" as "date" | "nom" }, { valider: (v) => ["date", "nom"].includes(v.par) });
 */
export function creerMagasinMemorise<T>(cle: string, initial: T, options: OptionsMemorise<T> = {}): Magasin<T> {
  let texte: string | null = null;
  try {
    texte = localStorage.getItem(cle);
  } catch {
    // stockage inaccessible : on part du défaut
  }
  return creerMagasin<T>(relireMemorise(texte, initial, options.valider), (v) => {
    try {
      localStorage.setItem(cle, JSON.stringify(v));
    } catch {
      // stockage plein ou refusé : la valeur reste en mémoire pour cette session
    }
  });
}

type Nature = "absent" | "tableau" | "objet" | "texte" | "nombre" | "booleen" | "autre";

function nature(v: unknown): Nature {
  if (v === null || v === undefined) return "absent";
  if (Array.isArray(v)) return "tableau";
  switch (typeof v) {
    case "object":
      return "objet";
    case "string":
      return "texte";
    case "number":
      return Number.isFinite(v) ? "nombre" : "autre";
    case "boolean":
      return "booleen";
    default:
      return "autre";
  }
}

/**
 * Relit une valeur mémorisée (texte JSON, null s'il n'y a rien) d'après son défaut :
 *  - rien, JSON abîmé, ou valeur d'un autre type que le défaut (un texte à la place d'un objet…) → le défaut ;
 *  - un objet est complété par les clés du défaut ; une clé d'un autre type que celle du défaut reprend la
 *    valeur par défaut (une clé dont le défaut est null accepte toute valeur) ; une clé inconnue du défaut
 *    est gardée (dictionnaire : sections ouvertes…), sauf "__proto__" ; pas de fusion plus profonde (une
 *    variante d'union se garde entière) ;
 *  - un défaut null accepte toute valeur ;
 *  - enfin `valider`, s'il est donné : false (ou une exception) → le défaut.
 */
export function relireMemorise<T>(texte: string | null, defaut: T, valider?: (valeur: T) => boolean): T {
  if (texte === null) return defaut;
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    return defaut;
  }
  const attendue = nature(defaut);
  let valeur: unknown;
  if (attendue === "absent") valeur = lu;
  else if (nature(lu) !== attendue) return defaut;
  else if (attendue === "objet") {
    const d = defaut as Record<string, unknown>;
    const complete: Record<string, unknown> = { ...d };
    for (const [cle, v] of Object.entries(lu as Record<string, unknown>)) {
      // JSON.parse fait de "__proto__" une clé ordinaire, mais l'affecter changerait le prototype
      if (cle === "__proto__") continue;
      const parDefaut = Object.hasOwn(d, cle) ? nature(d[cle]) : "absent";
      if (parDefaut === "absent" || nature(v) === parDefaut) complete[cle] = v;
    }
    valeur = complete;
  } else valeur = lu;
  if (!valider) return valeur as T;
  try {
    return valider(valeur as T) ? (valeur as T) : defaut;
  } catch {
    return defaut;
  }
}
