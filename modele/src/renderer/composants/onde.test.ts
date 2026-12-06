import { describe, expect, it } from "vitest";
import { fractionApresTouche, reechantillonner, valeursCurseur } from "./onde";

describe("crêtes ramenées à la largeur", () => {
  it("la crête la plus forte de chaque tranche, rapportée à la plus forte", () => {
    expect(reechantillonner([0.1, 0.5, 0.2, 0.25], 2)).toEqual([1, 0.5]);
  });

  it("plus de barres que de crêtes : chaque crête se répète", () => {
    expect(reechantillonner([0.5, 1], 4)).toEqual([0.5, 0.5, 1, 1]);
  });

  it("un silence reste plat (pas de division par zéro), rien à dessiner sans crêtes ni largeur", () => {
    expect(reechantillonner([0, 0, 0], 3)).toEqual([0, 0, 0]);
    expect(reechantillonner([], 10)).toEqual([]);
    expect(reechantillonner([1], 0)).toEqual([]);
  });

  it("une longue liste de crêtes sans dépasser la pile (pas de Math.max(...pics))", () => {
    const pics = Array.from({ length: 300_000 }, (_, i) => (i === 123_456 ? 0.8 : 0.4));
    const barres = reechantillonner(pics, 100);
    expect(barres).toHaveLength(100);
    expect(Math.max(...barres)).toBe(1);
  });
});

describe("déplacement au clavier", () => {
  const son = { duree: 200 };

  it("← → de 5 s, Maj de 30 s, bornés au début et à la fin", () => {
    expect(fractionApresTouche("ArrowRight", 0.5, son)).toBeCloseTo(0.525);
    expect(fractionApresTouche("ArrowLeft", 0.5, son)).toBeCloseTo(0.475);
    expect(fractionApresTouche("ArrowRight", 0.5, { ...son, maj: true })).toBeCloseTo(0.65);
    expect(fractionApresTouche("ArrowLeft", 0.01, son)).toBe(0);
    expect(fractionApresTouche("ArrowRight", 0.99, son)).toBe(1);
  });

  it("le pas de l'app (réglage de saut), ↑ ↓ comme → ←, Page↑ Page↓ en grand pas", () => {
    expect(fractionApresTouche("ArrowUp", 0, { duree: 100, pas: 10 })).toBeCloseTo(0.1);
    expect(fractionApresTouche("ArrowDown", 0.5, { duree: 100, pas: 10 })).toBeCloseTo(0.4);
    expect(fractionApresTouche("PageUp", 0, { duree: 100, pas: 10 })).toBeCloseTo(0.6);
    expect(fractionApresTouche("PageDown", 0.5, { duree: 100 })).toBeCloseTo(0.2);
  });

  it("Début et Fin ; sans durée connue, en pourcentage ; autre touche : rien", () => {
    expect(fractionApresTouche("Home", 0.7)).toBe(0);
    expect(fractionApresTouche("End", 0.2)).toBe(1);
    expect(fractionApresTouche("ArrowRight", 0.5)).toBeCloseTo(0.52);
    expect(fractionApresTouche("ArrowRight", 0.5, { maj: true })).toBeCloseTo(0.6);
    expect(fractionApresTouche("Enter", 0.5, son)).toBeNull();
    expect(fractionApresTouche("ArrowRight", Number.NaN, son)).toBeCloseTo(0.025);
  });
});

describe("valeurs lues par VoiceOver", () => {
  it("en secondes, « 1:23 sur 3:45 », quand la durée est connue", () => {
    expect(valeursCurseur(83 / 225, 225)).toEqual({ min: 0, max: 225, valeur: 83, texte: "1:23 sur 3:45" });
  });

  it("en pourcentage sinon, borné", () => {
    expect(valeursCurseur(0.364)).toEqual({ min: 0, max: 100, valeur: 36, texte: "36 %" });
    expect(valeursCurseur(1.5, 0)).toEqual({ min: 0, max: 100, valeur: 100, texte: "100 %" });
  });
});
