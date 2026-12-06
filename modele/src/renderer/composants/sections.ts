/**
 * Ouverture des sections repliables (Section.tsx) : mémoire relue avec prudence et règle d'ouverture
 * d'office. Logique pure, testée par vitest.
 */

/** Clé de localStorage qui garde, par section, son ouverture choisie par l'utilisateur. */
export const CLE_OUVERTURES = "sections";

/** Relit la mémoire des sections : seulement des booléens sous des clés ; tout le reste est ignoré. */
export function lireOuvertures(texte: string | null): Record<string, boolean> {
  if (!texte) return {};
  let valeur: unknown;
  try {
    valeur = JSON.parse(texte);
  } catch {
    return {};
  }
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return {};
  const ouvertures: Record<string, boolean> = {};
  for (const [cle, o] of Object.entries(valeur)) if (typeof o === "boolean") ouvertures[cle] = o;
  return ouvertures;
}

/**
 * Ouverture d'office (`ouvrirSi`) quand la condition change : elle s'impose quand la condition passe à
 * vrai, cesse quand elle retombe (la section reprend son état mémorisé), et reste sinon ce qu'elle était
 * (refermée à la main, la section le reste).
 */
export function apresCondition(forcee: boolean, avant: boolean, apres: boolean): boolean {
  if (apres && !avant) return true;
  if (!apres) return false;
  return forcee;
}

/** La section est ouverte : d'office, sinon selon le choix mémorisé, sinon selon son ouverture par défaut. */
export function estOuverte(o: { forcee: boolean; choix: boolean | undefined; defaut: boolean }): boolean {
  return o.forcee || (o.choix ?? o.defaut);
}
