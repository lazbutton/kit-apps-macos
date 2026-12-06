import { describe, expect, it } from "vitest";
import { cibleTabulation, creerPile, entreeValide } from "./dialogues";

describe("pile des dialogues", () => {
  it("le dernier ouvert est au-dessus ; on peut retirer celui du dessous", () => {
    const p = creerPile<string>();
    expect(p.dessus()).toBeUndefined();
    p.empiler("reglages");
    p.empiler("confirmation");
    p.empiler("confirmation");
    expect(p.taille).toBe(2);
    expect(p.dessus()).toBe("confirmation");
    p.retirer("reglages");
    expect(p.dessus()).toBe("confirmation");
    p.retirer("confirmation");
    p.retirer("absent");
    expect(p.taille).toBe(0);
  });
});

describe("cibleTabulation", () => {
  it("Tab sur le dernier revient au premier, Maj+Tab sur le premier va au dernier", () => {
    expect(cibleTabulation(3, 2, false)).toBe(0);
    expect(cibleTabulation(3, 0, true)).toBe(2);
  });

  it("au milieu, le navigateur fait le reste", () => {
    expect(cibleTabulation(3, 1, false)).toBeNull();
    expect(cibleTabulation(3, 1, true)).toBeNull();
    expect(cibleTabulation(3, 0, false)).toBeNull();
    expect(cibleTabulation(3, 2, true)).toBeNull();
  });

  it("focus hors du dialogue (ou sur lui) : le premier, ou le dernier à rebours", () => {
    expect(cibleTabulation(3, -1, false)).toBe(0);
    expect(cibleTabulation(3, -1, true)).toBe(2);
  });

  it("un seul élément : il garde le focus ; aucun : le dialogue lui-même", () => {
    expect(cibleTabulation(1, 0, false)).toBe(0);
    expect(cibleTabulation(1, 0, true)).toBe(0);
    expect(cibleTabulation(0, -1, false)).toBe(-1);
  });
});

describe("entreeValide", () => {
  it("valide depuis un champ d'une ligne, une case, un interrupteur, ou le dialogue lui-même", () => {
    expect(entreeValide({ balise: "input", type: "text" })).toBe(true);
    expect(entreeValide({ balise: "input" })).toBe(true);
    expect(entreeValide({ balise: "input", type: "number" })).toBe(true);
    expect(entreeValide({ balise: "input", type: "checkbox", role: "switch" })).toBe(true);
    expect(entreeValide({ balise: "input", type: "search", role: "textbox" })).toBe(true);
    expect(entreeValide({ balise: "div" })).toBe(true);
  });

  it("laisse Entrée aux éléments qui s'en servent", () => {
    expect(entreeValide({ balise: "textarea" })).toBe(false);
    expect(entreeValide({ balise: "button" })).toBe(false);
    expect(entreeValide({ balise: "a" })).toBe(false);
    expect(entreeValide({ balise: "select" })).toBe(false);
    expect(entreeValide({ balise: "summary" })).toBe(false);
    expect(entreeValide({ balise: "input", type: "submit" })).toBe(false);
    expect(entreeValide({ balise: "input", type: "FILE" })).toBe(false);
    expect(entreeValide({ balise: "div", role: "listbox" })).toBe(false);
    expect(entreeValide({ balise: "div", role: "textbox" })).toBe(false);
    expect(entreeValide({ balise: "span", editable: true })).toBe(false);
  });
});
