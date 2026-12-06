/**
 * Forme d'onde (FormeOnde.tsx), en logique pure (testée) : crêtes ramenées au nombre de barres qui tiennent
 * dans la largeur, déplacement au clavier, valeurs lues par VoiceOver.
 */
import { dureeMedia } from "@commun/format";

/** Ramène les crêtes au nombre de barres qui tiennent dans la largeur (crête de chaque tranche, de 0 à 1). */
export function reechantillonner(pics: readonly number[], barres: number): number[] {
  const n = pics.length;
  if (!n || barres <= 0) return [];
  let max = 0.05;
  for (const p of pics) if (p > max) max = p;
  return Array.from({ length: barres }, (_, b) => {
    const de = Math.floor((b * n) / barres);
    const a = Math.max(de + 1, Math.floor(((b + 1) * n) / barres));
    let v = 0;
    for (let i = de; i < a && i < n; i++) v = Math.max(v, pics[i]);
    return v / max;
  });
}

export interface PasClavier {
  /** Durée du son en secondes (absente : on se déplace en pourcentage). */
  duree?: number;
  /** Pas de ← → en secondes (5 par défaut) ; Maj, Page↑ Page↓ : six fois plus. */
  pas?: number;
  /** Maj enfoncée : le grand pas. */
  maj?: boolean;
}

/**
 * Position visée par une touche (fraction de 0 à 1), ou null si la touche ne déplace pas : ← → (et ↓ ↑)
 * d'un pas, d'un grand pas avec Maj ou par Page↓ Page↑, Début et Fin. Sans durée connue : 2 % et 10 %.
 */
export function fractionApresTouche(touche: string, fraction: number, o: PasClavier = {}): number | null {
  const duree = o.duree && Number.isFinite(o.duree) && o.duree > 0 ? o.duree : null;
  const pas = duree ? (o.pas ?? 5) / duree : 0.02;
  const grand = duree ? ((o.pas ?? 5) * 6) / duree : 0.1;
  const borne = (f: number) => Math.min(1, Math.max(0, f));
  const depart = borne(Number.isFinite(fraction) ? fraction : 0);
  switch (touche) {
    case "ArrowRight":
    case "ArrowUp":
      return borne(depart + (o.maj ? grand : pas));
    case "ArrowLeft":
    case "ArrowDown":
      return borne(depart - (o.maj ? grand : pas));
    case "PageUp":
      return borne(depart + grand);
    case "PageDown":
      return borne(depart - grand);
    case "Home":
      return 0;
    case "End":
      return 1;
    default:
      return null;
  }
}

/**
 * Valeurs du curseur pour VoiceOver : en secondes avec « 1:23 sur 3:45 » si la durée est connue, sinon en
 * pourcentage (« 36 % »).
 */
export function valeursCurseur(fraction: number, duree?: number): { min: number; max: number; valeur: number; texte: string } {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  if (duree && Number.isFinite(duree) && duree > 0) {
    return { min: 0, max: Math.round(duree), valeur: Math.round(f * duree), texte: `${dureeMedia(f * duree)} sur ${dureeMedia(duree)}` };
  }
  return { min: 0, max: 100, valeur: Math.round(f * 100), texte: `${Math.round(f * 100)} %` };
}
