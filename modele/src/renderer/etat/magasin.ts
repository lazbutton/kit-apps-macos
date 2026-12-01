/** Petit magasin d'état partagé (sans bibliothèque) : lire, écrire, s'abonner ; useMagasin() dans React. */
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

/** Magasin dont la valeur survit au rechargement de l'interface (localStorage). */
export function creerMagasinMemorise<T extends object>(cle: string, initial: T): Magasin<T> {
  let lu: Partial<T> = {};
  try {
    lu = JSON.parse(localStorage.getItem(cle) ?? "{}") as Partial<T>;
  } catch {
    // valeur abîmée : on repart des valeurs initiales
  }
  return creerMagasin<T>({ ...initial, ...lu }, (v) => localStorage.setItem(cle, JSON.stringify(v)));
}
