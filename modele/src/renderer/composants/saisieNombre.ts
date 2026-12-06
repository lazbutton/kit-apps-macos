/**
 * Logique du champ nombre (ChampNombre, Champs.tsx), sans DOM : lecture du texte saisi, bornes et pas,
 * échelle du curseur (linéaire, logarithmique ou cubique quand la plage est large), touches du curseur et de
 * la valeur, texte lu par VoiceOver (« −23 LUFS »). Testée par saisieNombre.test.ts.
 */
import { nombre } from "@commun/format";

export interface PlageNombre {
  min: number;
  max: number;
  /**
   * Pas des valeurs (compté depuis le minimum) ; 1 impose un entier. Sans pas : 2 décimales sous 10, 1 au-delà,
   * plus fin si l'étendue est petite (un centième de son ordre de grandeur : 0,00001 sur 0–0,004).
   */
  pas?: number;
}

/** Correspondance valeur ↔ position du curseur (0 à 1). */
export interface Echelle {
  nature: "lineaire" | "logarithmique" | "cubique";
  versValeur: (position: number) => number;
  versPosition: (valeur: number) => number;
}

const INSECABLE = " ";
const borne01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
// supprime le bruit des flottants (0.1 + 0.2) sans toucher aux valeurs utiles, même très petites
const propre = (v: number) => Number(v.toPrecision(12));
const DECIMALES_MAX = 12;

/**
 * Texte saisi → nombre, ou null s'il est vide ou illisible. Accepte la virgule décimale, le signe moins
 * typographique (−) et les espaces de milliers (« 1 000 », « −23,5 », « +2 »).
 */
export function lireNombre(texte: string): number | null {
  const t = texte
    .replace(/[\s  ]/g, "")
    .replace(/[−‒–—]/g, "-")
    .replace(",", ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/**
 * Décimales gardées sans pas : 2 sous 10 et 1 au-delà (selon la valeur), ou davantage si l'étendue de la plage
 * est petite (deux de plus que son ordre de grandeur : 0–0,05 → 4, 0–0,004 → 5).
 */
export function decimalesSansPas(valeur: number, plage: PlageNombre): number {
  const parValeur = Math.abs(valeur) < 10 ? 2 : 1;
  const etendue = propre(plage.max - plage.min);
  const parEtendue = etendue > 0 ? 2 - Math.floor(Math.log10(etendue)) : 0;
  return Math.min(DECIMALES_MAX, Math.max(parValeur, parEtendue));
}

const arrondi = (v: number, decimales: number) => {
  const f = 10 ** decimales;
  return Math.round(v * f) / f;
};

/**
 * Valeur ramenée dans la plage et arrondie au pas (compté depuis le minimum, comme un curseur natif), ou sans
 * pas à la précision de decimalesSansPas. Bornée après l'arrondi : jamais hors de la plage.
 */
export function borner(v: number, plage: PlageNombre): number {
  const { min, max, pas } = plage;
  const dedans = (x: number) => Math.min(max, Math.max(min, x));
  let r = dedans(Number.isFinite(v) ? v : min);
  if (pas && pas > 0) {
    r = min + Math.round((r - min) / pas) * pas;
    if (r > max + pas * 1e-9) r -= pas;
    return dedans(propre(r));
  }
  return dedans(arrondi(r, decimalesSansPas(r, plage)));
}

/**
 * Échelle du curseur : logarithmique (ou cubique si la plage touche zéro) quand la plage est très large
 * devant la valeur usuelle (20 à 20 000 Hz pour 70 Hz), sinon linéaire.
 */
export function echelle(min: number, max: number, usuelle = min): Echelle {
  const etendue = max - min;
  if (!(etendue > 0)) return { nature: "lineaire", versValeur: () => min, versPosition: () => 0 };
  const large = etendue > 20 && etendue / Math.max(usuelle - min, etendue / 1000) > 12;
  if (large && min > 0) {
    return {
      nature: "logarithmique",
      versValeur: (p) => min * Math.pow(max / min, borne01(p)),
      versPosition: (v) => borne01(Math.log(v / min) / Math.log(max / min)),
    };
  }
  if (large) {
    return {
      nature: "cubique",
      versValeur: (p) => min + etendue * borne01(p) ** 3,
      versPosition: (v) => borne01(Math.cbrt((v - min) / etendue)),
    };
  }
  return { nature: "lineaire", versValeur: (p) => min + etendue * borne01(p), versPosition: (v) => borne01((v - min) / etendue) };
}

/**
 * Pas d'une flèche : celui de la plage ; sans pas, dix fois la précision (1 au-delà de 10, 0,1 en dessous, plus
 * fin sur une petite étendue : 0,001 sur 0–0,05, 0,0001 sur 0–0,004), toujours assez pour bouger.
 */
export function pasClavier(valeur: number, plage: PlageNombre): number {
  if (plage.pas && plage.pas > 0) return plage.pas;
  const d = decimalesSansPas(valeur, plage) - 1;
  return d >= 0 ? 1 / 10 ** d : 10 ** -d;
}

/** Grand pas (Page↑ Page↓) : dix pas, ou un dixième de la course du curseur si c'est plus (échelle large). */
export function grandPas(valeur: number, sens: 1 | -1, plage: PlageNombre, e: Echelle): number {
  const parPas = valeur + sens * 10 * pasClavier(valeur, plage);
  const parCourse = e.versValeur(e.versPosition(valeur) + sens * 0.1);
  return borner(sens > 0 ? Math.max(parPas, parCourse) : Math.min(parPas, parCourse), plage);
}

/**
 * Valeur après une touche, pour le curseur comme pour la valeur éditable : ← ↓ et → ↑ font un pas (Maj : dix),
 * Page↓ Page↑ un grand pas, Début et Fin vont aux bornes. null : la touche ne concerne pas le nombre.
 * Les flèches gauche et droite sont réservées au curseur (dans la valeur, elles déplacent le point d'insertion).
 */
export function valeurApresTouche(
  touche: string,
  valeur: number,
  plage: PlageNombre,
  e: Echelle,
  options: { maj?: boolean; curseur?: boolean } = {},
): number | null {
  const pas = pasClavier(valeur, plage) * (options.maj ? 10 : 1);
  switch (touche) {
    case "ArrowUp":
      return borner(valeur + pas, plage);
    case "ArrowDown":
      return borner(valeur - pas, plage);
    case "ArrowRight":
      return options.curseur ? borner(valeur + pas, plage) : null;
    case "ArrowLeft":
      return options.curseur ? borner(valeur - pas, plage) : null;
    case "PageUp":
      return grandPas(valeur, 1, plage, e);
    case "PageDown":
      return grandPas(valeur, -1, plage, e);
    case "Home":
      return options.curseur ? borner(plage.min, plage) : null;
    case "End":
      return options.curseur ? borner(plage.max, plage) : null;
    default:
      return null;
  }
}

/** Nombre de décimales significatives d'une valeur déjà arrondie (12 au plus, notation 1e-7 comprise). */
function decimales(v: number): number {
  const t = Math.abs(v).toFixed(DECIMALES_MAX).replace(/0+$/, "");
  const point = t.indexOf(".");
  return point < 0 ? 0 : t.length - point - 1;
}

/** Texte de la valeur éditable : le point décimal, comme on la tape (DESIGN.md § 6). */
export const texteSaisie = (v: number): string => String(Object.is(v, -0) ? 0 : v);

/** Valeur lue par VoiceOver (aria-valuetext) : « −23 LUFS », « 0,5 s », « 1 200 Hz ». */
export function texteValeur(v: number, unite?: string): string {
  const t = nombre(v, decimales(v));
  return unite ? `${t}${INSECABLE}${unite}` : t;
}
