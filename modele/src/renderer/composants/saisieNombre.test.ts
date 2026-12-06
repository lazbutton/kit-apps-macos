import { describe, expect, it } from "vitest";
import { borner, decimalesSansPas, echelle, grandPas, lireNombre, pasClavier, texteSaisie, texteValeur, valeurApresTouche } from "./saisieNombre";

const LUFS = { min: -40, max: -5, pas: 0.5 };
const HZ = { min: 20, max: 20000, pas: 1 };

describe("lecture du texte saisi", () => {
  it("lit les écritures françaises et anglaises", () => {
    expect(lireNombre("-23")).toBe(-23);
    expect(lireNombre("−23,5")).toBe(-23.5);
    expect(lireNombre(" 1 000 ")).toBe(1000);
    expect(lireNombre("1 200")).toBe(1200);
    expect(lireNombre("+2")).toBe(2);
    expect(lireNombre(".5")).toBe(0.5);
    expect(lireNombre("12.")).toBe(12);
  });
  it("rend null pour un texte vide ou illisible (la valeur précédente revient)", () => {
    expect(lireNombre("")).toBeNull();
    expect(lireNombre("   ")).toBeNull();
    expect(lireNombre("-")).toBeNull();
    expect(lireNombre("abc")).toBeNull();
    expect(lireNombre("12a")).toBeNull();
    expect(lireNombre("1,2,3")).toBeNull();
    expect(lireNombre("Infinity")).toBeNull();
  });
});

describe("bornes et pas", () => {
  it("ramène dans la plage : 999 avec un maximum de 100 donne 100", () => {
    expect(borner(999, { min: 0, max: 100 })).toBe(100);
    expect(borner(-999, { min: 0, max: 100 })).toBe(0);
  });
  it("arrondit au pas compté depuis le minimum, sans bruit de flottant", () => {
    expect(borner(-23.3, LUFS)).toBe(-23.5);
    expect(borner(-23.2, LUFS)).toBe(-23);
    expect(borner(0.1 + 0.2, { min: 0, max: 1, pas: 0.1 })).toBe(0.3);
    expect(borner(2, { min: 1, max: 10, pas: 2 })).toBe(3);
    // un maximum hors du pas n'est jamais dépassé
    expect(borner(10, { min: 1, max: 10, pas: 2 })).toBe(9);
  });
  it("sans pas : deux décimales sous 10, une au-delà", () => {
    expect(borner(1.23456, { min: 0, max: 100 })).toBe(1.23);
    expect(borner(12.3456, { min: 0, max: 100 })).toBe(12.3);
  });
  it("une valeur illisible devient le minimum", () => {
    expect(borner(Number.NaN, LUFS)).toBe(-40);
  });
  it("sans pas, l'arrondi ne sort jamais de la plage", () => {
    expect(borner(0.001, { min: 0.001, max: 1 })).toBe(0.001);
    expect(borner(99.95, { min: 0, max: 99.95 })).toBe(99.95);
    expect(borner(99.96, { min: 0, max: 99.95 })).toBe(99.95);
    expect(borner(-0.0004, { min: -0.0004, max: 0 })).toBe(-0.0004);
  });
  it("sans pas, une petite étendue garde assez de décimales", () => {
    expect(decimalesSansPas(0.01, { min: 0, max: 0.05 })).toBe(4);
    expect(decimalesSansPas(0.002, { min: 0, max: 0.004 })).toBe(5);
    // une étendue ordinaire ne change rien : 2 décimales sous 10, 1 au-delà
    expect(decimalesSansPas(2, { min: 0, max: 100 })).toBe(2);
    expect(decimalesSansPas(70, { min: 20, max: 20000 })).toBe(1);
    expect(borner(0.0123456, { min: 0, max: 0.05 })).toBe(0.0123);
    expect(borner(0.00234567, { min: 0, max: 0.004 })).toBe(0.00235);
  });
  it("aucune valeur bornée ne sort de la plage, avec ou sans pas", () => {
    const plages = [
      { min: 0.001, max: 1 },
      { min: 0, max: 99.95 },
      { min: -40, max: -5, pas: 0.5 },
      { min: 1, max: 10, pas: 2 },
      { min: 0, max: 0.004 },
      { min: 0.3, max: 0.7, pas: 0.1 },
      { min: 20, max: 20000 },
      { min: -0.05, max: 0.05 },
    ];
    for (const plage of plages) {
      for (let i = -20; i <= 120; i++) {
        const v = borner(plage.min + ((plage.max - plage.min) * i) / 100 + 1e-7 * i, plage);
        expect(v).toBeGreaterThanOrEqual(plage.min);
        expect(v).toBeLessThanOrEqual(plage.max);
      }
    }
  });
});

describe("échelle du curseur", () => {
  it("linéaire pour une plage ordinaire", () => {
    const e = echelle(-40, -5, -23);
    expect(e.nature).toBe("lineaire");
    expect(e.versPosition(-22.5)).toBeCloseTo(0.5);
    expect(e.versValeur(0.5)).toBeCloseTo(-22.5);
  });
  it("logarithmique quand la plage est très large devant la valeur usuelle", () => {
    const e = echelle(20, 20000, 70);
    expect(e.nature).toBe("logarithmique");
    expect(e.versValeur(0)).toBeCloseTo(20);
    expect(e.versValeur(1)).toBeCloseTo(20000);
    expect(e.versPosition(e.versValeur(0.37))).toBeCloseTo(0.37);
  });
  it("cubique quand la plage large touche zéro", () => {
    const e = echelle(0, 10000, 50);
    expect(e.nature).toBe("cubique");
    expect(e.versPosition(e.versValeur(0.6))).toBeCloseTo(0.6);
  });
  it("positions bornées à 0–1, plage vide sans division par zéro", () => {
    const e = echelle(20, 20000, 70);
    expect(e.versPosition(5)).toBe(0);
    expect(e.versPosition(1e9)).toBe(1);
    expect(echelle(3, 3).versPosition(3)).toBe(0);
  });
});

describe("touches", () => {
  const eLog = echelle(HZ.min, HZ.max, 70);
  const eLin = echelle(LUFS.min, LUFS.max, -23);

  it("les flèches du curseur font un pas, même sur une échelle logarithmique", () => {
    expect(valeurApresTouche("ArrowRight", 70, HZ, eLog, { curseur: true })).toBe(71);
    expect(valeurApresTouche("ArrowLeft", 70, HZ, eLog, { curseur: true })).toBe(69);
    expect(valeurApresTouche("ArrowUp", 70, HZ, eLog, { curseur: true })).toBe(71);
    expect(valeurApresTouche("ArrowDown", -23, LUFS, eLin, { curseur: true })).toBe(-23.5);
  });
  it("Maj multiplie le pas par dix", () => {
    expect(valeurApresTouche("ArrowUp", -23, LUFS, eLin, { maj: true })).toBe(-18);
  });
  it("Début et Fin vont aux bornes (curseur seulement)", () => {
    expect(valeurApresTouche("Home", 70, HZ, eLog, { curseur: true })).toBe(20);
    expect(valeurApresTouche("End", 70, HZ, eLog, { curseur: true })).toBe(20000);
    expect(valeurApresTouche("Home", 70, HZ, eLog)).toBeNull();
  });
  it("dans la valeur éditable, ← et → restent au texte", () => {
    expect(valeurApresTouche("ArrowLeft", 70, HZ, eLog)).toBeNull();
    expect(valeurApresTouche("ArrowRight", 70, HZ, eLog)).toBeNull();
    expect(valeurApresTouche("a", 70, HZ, eLog)).toBeNull();
  });
  it("Page↑ Page↓ : dix pas, ou un dixième de la course si c'est plus", () => {
    expect(valeurApresTouche("PageUp", -23, LUFS, eLin)).toBe(-18);
    expect(valeurApresTouche("PageDown", -23, LUFS, eLin)).toBe(-28);
    const haut = grandPas(1000, 1, HZ, eLog);
    expect(haut).toBeGreaterThan(1900);
    expect(grandPas(1000, -1, HZ, eLog)).toBeLessThan(600);
    expect(grandPas(19990, 1, HZ, eLog)).toBe(20000);
  });
  it("sans pas : 1 au-delà de 10, 0,1 en dessous", () => {
    expect(pasClavier(12, { min: 0, max: 100 })).toBe(1);
    expect(pasClavier(2, { min: 0, max: 100 })).toBe(0.1);
    expect(valeurApresTouche("ArrowUp", 2, { min: 0, max: 100 }, echelle(0, 100))).toBe(2.1);
  });
  it("sans pas, le clavier avance pas à pas sur une petite plage (ni bloqué, ni à la borne d'un coup)", () => {
    const petite = { min: 0, max: 0.05 };
    const e = echelle(petite.min, petite.max);
    expect(pasClavier(0.01, petite)).toBe(0.001);
    expect(valeurApresTouche("ArrowRight", 0.01, petite, e, { curseur: true })).toBe(0.011);
    expect(valeurApresTouche("ArrowLeft", 0.01, petite, e, { curseur: true })).toBe(0.009);
    expect(valeurApresTouche("PageUp", 0.01, petite, e, { curseur: true })).toBe(0.02);

    const minuscule = { min: 0, max: 0.004 };
    const e2 = echelle(minuscule.min, minuscule.max);
    expect(valeurApresTouche("ArrowRight", 0, minuscule, e2, { curseur: true })).toBe(0.0001);
    expect(valeurApresTouche("ArrowUp", 0.0001, minuscule, e2, { curseur: true, maj: true })).toBe(0.0011);
    expect(valeurApresTouche("End", 0, minuscule, e2, { curseur: true })).toBe(0.004);
    expect(valeurApresTouche("ArrowRight", 0.004, minuscule, e2, { curseur: true })).toBe(0.004);
    // le curseur (1000 positions) donne aussi des valeurs propres
    expect(borner(e2.versValeur(0.5), minuscule)).toBe(0.002);
  });
  it("chaque flèche change la valeur tant qu'une borne n'est pas atteinte, pour toute plage", () => {
    const plages = [
      { min: 0, max: 0.004 },
      { min: 0, max: 0.05 },
      { min: 0.001, max: 1 },
      { min: -1, max: 1 },
      { min: 0, max: 100 },
      { min: 20, max: 20000 },
      { min: -60, max: 0 },
    ];
    for (const plage of plages) {
      const e = echelle(plage.min, plage.max, plage.min);
      let v = plage.min;
      let n = 0;
      while (v < plage.max && n < 30000) {
        const suivant = valeurApresTouche("ArrowRight", v, plage, e, { curseur: true })!;
        expect(suivant).toBeGreaterThan(v);
        v = suivant;
        n++;
      }
      expect(v).toBe(plage.max);
    }
  });
});

describe("textes", () => {
  it("la valeur éditable garde le point décimal", () => {
    expect(texteSaisie(-23.5)).toBe("-23.5");
    expect(texteSaisie(-0)).toBe("0");
  });
  it("VoiceOver lit la valeur à la française, avec son unité", () => {
    expect(texteValeur(-23, "LUFS")).toBe("−23 LUFS");
    expect(texteValeur(-23.5, "LUFS")).toBe("−23,5 LUFS");
    expect(texteValeur(0.25)).toBe("0,25");
    expect(texteValeur(0.0001, "s")).toBe("0,0001\u00a0s");
    expect(texteValeur(0.1 + 0.2)).toBe("0,3");
  });
});
