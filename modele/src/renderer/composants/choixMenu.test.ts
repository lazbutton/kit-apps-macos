import { describe, expect, it } from "vitest";
import { elementsDuChoix, optionChoisie, positionSous } from "./choixMenu";

const TRIS = [
  { valeur: "nom", libelle: "Nom" },
  { valeur: "date", libelle: "Date de modification" },
  { valeur: "duree", libelle: "Durée", desactive: true },
] as const;

describe("bouton à menu", () => {
  it("coche la valeur courante, décoche les autres, garde les options désactivées", () => {
    expect(elementsDuChoix(TRIS, "date")).toEqual([
      { id: "0", libelle: "Nom", coche: false, actif: true },
      { id: "1", libelle: "Date de modification", coche: true, actif: true },
      { id: "2", libelle: "Durée", coche: false, actif: false },
    ]);
  });
  it("retrouve l'option choisie, y compris pour des valeurs numériques", () => {
    expect(optionChoisie(TRIS, "1")?.valeur).toBe("date");
    expect(optionChoisie([{ valeur: 1, libelle: "Un" }, { valeur: 2, libelle: "Deux" }], "1")?.valeur).toBe(2);
    expect(optionChoisie(TRIS, null)).toBeNull();
    expect(optionChoisie(TRIS, "9")).toBeNull();
    expect(optionChoisie(TRIS, "nom")).toBeNull();
  });
  it("place le menu sous le bouton, en pixels entiers", () => {
    expect(positionSous({ left: 120.4, bottom: 51.6 })).toEqual({ x: 120, y: 56 });
    expect(positionSous({ left: 10, bottom: 20 }, 0)).toEqual({ x: 10, y: 20 });
  });
});
