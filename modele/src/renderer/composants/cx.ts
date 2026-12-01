/** Assemble des classes CSS : cx("bouton", actif && "actif") → "bouton actif". */
export const cx = (...classes: Array<string | false | null | undefined>): string => classes.filter(Boolean).join(" ");

/** Fraction (0–1) → valeur de la propriété --p des barres et curseurs. */
export const pourcent = (fraction: number): string => `${Math.round(Math.min(1, Math.max(0, fraction)) * 1000) / 10}%`;
