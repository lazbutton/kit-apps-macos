/**
 * Minuteries qu'on peut suspendre ensemble (toasts : la souris ou le focus sur la pile) et qui reprennent
 * avec le temps qui leur restait. Logique pure (setTimeout et Date.now), testée avec de fausses horloges.
 *
 *   const m = creerMinuteries((id) => fermer(id));
 *   m.armer(1, 4500);   // fin dans 4,5 s ; null : jamais
 *   m.suspendre();      // plus rien ne s'écoule
 *   m.reprendre();      // chacune repart de ce qui lui restait (au moins `plancher` ms)
 */

export interface Minuteries {
  /** Arme (ou réarme) la minuterie `id` : fin dans `ms` millisecondes (bornées à MAX_DELAI) ; null ou non fini : aucune fin. */
  armer(id: number, ms: number | null): void;
  /** Oublie la minuterie `id` (l'élément est parti, ou il est gardé). */
  retirer(id: number): void;
  /** Suspend toutes les minuteries ; celles armées pendant la suspension attendent la reprise. */
  suspendre(): void;
  /** Reprend toutes les minuteries avec le temps qui leur restait. */
  reprendre(): void;
  readonly suspendues: boolean;
  /** Temps restant de `id` en ms (null : pas de minuterie), pour les tests et l'affichage. */
  restant(id: number): number | null;
}

/** Plus long délai qu'accepte setTimeout (2^31 − 1 ms, près de 25 jours) : au-delà, il partirait aussitôt. */
export const MAX_DELAI = 2_147_483_647;

interface Entree {
  restant: number;
  depuis: number;
  minuterie: ReturnType<typeof setTimeout> | null;
}

/**
 * @param surFin appelée à la fin d'une minuterie (une seule fois).
 * @param plancher temps minimal laissé à la reprise : un élément ne disparaît pas sous le pointeur qui s'en va.
 */
export function creerMinuteries(surFin: (id: number) => void, plancher = 1000): Minuteries {
  const entrees = new Map<number, Entree>();
  let suspendues = false;

  const lancer = (id: number, e: Entree) => {
    e.depuis = Date.now();
    e.minuterie = setTimeout(() => {
      entrees.delete(id);
      surFin(id);
    }, e.restant);
  };

  const arreter = (e: Entree) => {
    if (e.minuterie === null) return;
    clearTimeout(e.minuterie);
    e.minuterie = null;
    e.restant = Math.max(0, e.restant - (Date.now() - e.depuis));
  };

  return {
    armer(id, ms) {
      this.retirer(id);
      // null, Infinity (ou NaN) : aucune fin ; au-delà de MAX_DELAI, setTimeout partirait aussitôt
      if (ms === null || !Number.isFinite(ms)) return;
      const e: Entree = { restant: Math.min(Math.max(0, ms), MAX_DELAI), depuis: 0, minuterie: null };
      entrees.set(id, e);
      if (!suspendues) lancer(id, e);
    },
    retirer(id) {
      const e = entrees.get(id);
      if (e?.minuterie != null) clearTimeout(e.minuterie);
      entrees.delete(id);
    },
    suspendre() {
      if (suspendues) return;
      suspendues = true;
      for (const e of entrees.values()) arreter(e);
    },
    reprendre() {
      if (!suspendues) return;
      suspendues = false;
      for (const [id, e] of entrees) {
        e.restant = Math.max(e.restant, plancher);
        lancer(id, e);
      }
    },
    get suspendues() {
      return suspendues;
    },
    restant(id) {
      const e = entrees.get(id);
      if (!e) return null;
      return e.minuterie === null ? e.restant : Math.max(0, e.restant - (Date.now() - e.depuis));
    },
  };
}
