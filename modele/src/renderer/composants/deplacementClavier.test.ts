import { describe, expect, it } from "vitest";
import { arretTabulation, indexApresTouche } from "./deplacementClavier";

const H = { orientation: "horizontale", boucle: true } as const;

describe("déplacement dans un groupe à arrêt unique", () => {
  it("← → avancent et reculent en bouclant (segment, onglets)", () => {
    expect(indexApresTouche("ArrowRight", 0, 3, H)).toBe(1);
    expect(indexApresTouche("ArrowRight", 2, 3, H)).toBe(0);
    expect(indexApresTouche("ArrowLeft", 0, 3, H)).toBe(2);
  });
  it("Début et Fin vont à la première et à la dernière option", () => {
    expect(indexApresTouche("Home", 2, 4, H)).toBe(0);
    expect(indexApresTouche("End", 0, 4, H)).toBe(3);
  });
  it("respecte l'orientation : ↑ ↓ ignorés par des onglets horizontaux", () => {
    expect(indexApresTouche("ArrowDown", 0, 3, H)).toBeNull();
    expect(indexApresTouche("ArrowDown", 0, 3, { orientation: "verticale", boucle: true })).toBe(1);
    expect(indexApresTouche("ArrowRight", 0, 3, { orientation: "verticale" })).toBeNull();
    expect(indexApresTouche("ArrowUp", 1, 3, { orientation: "les-deux" })).toBe(0);
    expect(indexApresTouche("ArrowRight", 1, 3, { orientation: "les-deux" })).toBe(2);
  });
  it("sans boucle, s'arrête aux extrémités", () => {
    expect(indexApresTouche("ArrowRight", 2, 3, { orientation: "horizontale" })).toBeNull();
    expect(indexApresTouche("ArrowLeft", 0, 3, { orientation: "horizontale" })).toBeNull();
  });
  it("saute les options désactivées", () => {
    const desactives = [false, true, false, true];
    expect(indexApresTouche("ArrowRight", 0, 4, { ...H, desactives })).toBe(2);
    expect(indexApresTouche("ArrowRight", 2, 4, { ...H, desactives })).toBe(0);
    expect(indexApresTouche("End", 0, 4, { ...H, desactives })).toBe(2);
    expect(indexApresTouche("Home", 2, 4, { ...H, desactives: [true, false, false, false] })).toBe(1);
    expect(indexApresTouche("ArrowRight", 0, 2, { ...H, desactives: [true, true] })).toBeNull();
  });
  it("les autres touches ne concernent pas le groupe", () => {
    expect(indexApresTouche("Enter", 0, 3, H)).toBeNull();
    expect(indexApresTouche(" ", 0, 3, H)).toBeNull();
  });
});

describe("arrêt de tabulation", () => {
  it("l'option choisie, sinon la première disponible", () => {
    expect(arretTabulation(2, 3)).toBe(2);
    expect(arretTabulation(-1, 3)).toBe(0);
    expect(arretTabulation(0, 3, [true, false, false])).toBe(1);
    expect(arretTabulation(-1, 2, [true, true])).toBe(-1);
  });
});
