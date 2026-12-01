/**
 * Accès au processus principal depuis l'interface.
 *   const r = await appeler("travaux:ajouter", chemins, id); if (!r) return;   // erreur déjà affichée en toast
 *   useEvenement("travaux:maj", (t) => …);
 */
import { useEffect, useRef } from "react";
import type { CanalEvenement, CanalRequete, Evenements, ReponseDe, Requetes } from "@commun/contrat";
import { toast } from "./etat/toasts";

export const api = window.api;

export type Succes<K extends CanalRequete> = Extract<ReponseDe<K>, { ok: true }>;

/** Appelle une requête du contrat. En cas d'erreur, l'affiche en toast et renvoie null. */
export async function appeler<K extends CanalRequete>(canal: K, ...args: Parameters<Requetes[K]>): Promise<Succes<K> | null> {
  const r = await api.appeler(canal, ...args);
  if (!r.ok) {
    toast(r.erreur, "erreur");
    return null;
  }
  return r as Succes<K>;
}

/** Abonnement à un événement du principal pendant la vie du composant. */
export function useEvenement<K extends CanalEvenement>(canal: K, fn: (donnee: Evenements[K]) => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => api.ecouter(canal, (d) => ref.current(d)), [canal]);
}
