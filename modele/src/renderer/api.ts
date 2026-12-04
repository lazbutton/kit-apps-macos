/**
 * Accès au processus principal depuis l'interface.
 *   const r = await appeler("reglages:lire"); if (!r) return;   // erreur déjà affichée en toast
 *   useEvenement("reglages:maj", (r) => …);
 *
 * Une brique s'adresse à ses propres canaux, qui ne figurent dans le contrat complet qu'une fois branchée :
 *   const appelerTravaux = appelerDe<RequetesTravaux>();
 *   const ecouterTravaux = ecouterDe<EvenementsTravaux>();
 */
import { useEffect, useRef } from "react";
import type { CanalEvenement, Evenements, FormeRequetes, Requetes, Succes } from "@commun/contrat";
import { toast } from "./etat/toasts";

export const api = window.api;

/** Appelle une requête ; en cas d'erreur, l'affiche en toast et renvoie null. */
export type Appeler<R extends FormeRequetes<R>> = <K extends keyof R & string>(canal: K, ...args: Parameters<R[K]>) => Promise<Succes<ReturnType<R[K]>> | null>;

/** S'abonne à un événement ; renvoie de quoi se désabonner. */
export type Ecouter<E> = <K extends keyof E & string>(canal: K, fn: (donnee: E[K]) => void) => () => void;

export const appeler: Appeler<Requetes> = async (canal, ...args) => {
  const r = await (api.appeler as (canal: string, ...a: unknown[]) => Promise<{ ok: boolean; erreur?: string }>)(canal, ...args);
  if (!r.ok) {
    toast(r.erreur ?? "Erreur inconnue.", "erreur");
    return null;
  }
  return r as never;
};

export const ecouter: Ecouter<Evenements> = (canal, fn) => api.ecouter(canal, fn);

/** appeler() typé sur le contrat d'une brique. */
export const appelerDe = <R extends FormeRequetes<R>>(): Appeler<R> => appeler as unknown as Appeler<R>;

/** ecouter() typé sur les événements d'une brique. */
export const ecouterDe = <E,>(): Ecouter<E> => ecouter as unknown as Ecouter<E>;

/** Abonnement à un événement du principal pendant la vie du composant. */
export function useEvenement<K extends CanalEvenement>(canal: K, fn: (donnee: Evenements[K]) => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => api.ecouter(canal, (d) => ref.current(d)), [canal]);
}
