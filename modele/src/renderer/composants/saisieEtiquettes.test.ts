import { describe, expect, it } from "vitest";
import { ajouterEtiquettes, cleEtiquette, decouperSaisie, filtrerSuggestions, indexDoublon, nettoyerEtiquette, suggestionSuivante } from "./saisieEtiquettes";

describe("doublons", () => {
  it("ignore les accents, la casse et les espaces", () => {
    expect(cleEtiquette("  Émission   spéciale ")).toBe("emission speciale");
    expect(indexDoublon(["Interview", "Émission"], "emission")).toBe(1);
    expect(indexDoublon(["Interview", "Émission"], "EMISSION ")).toBe(1);
    expect(indexDoublon(["Interview"], "Live")).toBe(-1);
    expect(indexDoublon(["Interview"], "   ")).toBe(-1);
  });
  it("nettoie le texte gardé", () => {
    expect(nettoyerEtiquette("  Fa♯   mineur ")).toBe("Fa♯ mineur");
  });
});

describe("ajout", () => {
  it("ajoute dans l'ordre, sans doublon ni texte vide", () => {
    const r = ajouterEtiquettes(["Interview"], ["Live", " interview ", "", "live", "Émission"]);
    expect(r.valeurs).toEqual(["Interview", "Live", "Émission"]);
    expect(r.ajoutees).toEqual(["Live", "Émission"]);
    expect(r.ecartees).toEqual(["interview", "live"]);
  });
  it("ne dépasse pas le maximum", () => {
    const r = ajouterEtiquettes(["a", "b"], ["c", "d"], 3);
    expect(r.valeurs).toEqual(["a", "b", "c"]);
    expect(r.ecartees).toEqual(["d"]);
  });
  it("ne modifie pas la liste reçue", () => {
    const avant = ["a"];
    ajouterEtiquettes(avant, ["b"]);
    expect(avant).toEqual(["a"]);
  });
});

describe("découpage de la saisie", () => {
  it("une virgule termine une étiquette, le reste attend", () => {
    expect(decouperSaisie("Live")).toEqual({ completes: [], reste: "Live" });
    expect(decouperSaisie("Live,")).toEqual({ completes: ["Live"], reste: "" });
    expect(decouperSaisie("Live, Interview, Ém")).toEqual({ completes: ["Live", "Interview"], reste: "Ém" });
  });
  it("un collage sur plusieurs lignes donne plusieurs étiquettes", () => {
    expect(decouperSaisie("Un\nDeux\n")).toEqual({ completes: ["Un", "Deux"], reste: "" });
  });
  it("les morceaux vides sont ignorés", () => {
    expect(decouperSaisie(",, ,a,")).toEqual({ completes: ["a"], reste: "" });
  });
});

describe("suggestions", () => {
  const S = ["Interview", "Émission", "Live", "Musique", "Mission", "Émission"];
  it("commence-par d'abord, puis contient, sans celles déjà présentes ni doublons", () => {
    expect(filtrerSuggestions(S, "mi", [])).toEqual(["Mission", "Émission"]);
    expect(filtrerSuggestions(S, "emi", [])).toEqual(["Émission"]);
    expect(filtrerSuggestions(S, "", ["live"])).toEqual(["Interview", "Émission", "Musique", "Mission"]);
    expect(filtrerSuggestions(S, "zz", [])).toEqual([]);
  });
  it("limite le nombre de suggestions", () => {
    expect(filtrerSuggestions(S, "", [], 2)).toEqual(["Interview", "Émission"]);
  });
  it("↑ ↓ bouclent dans la liste", () => {
    expect(suggestionSuivante(-1, 1, 3)).toBe(0);
    expect(suggestionSuivante(-1, -1, 3)).toBe(2);
    expect(suggestionSuivante(2, 1, 3)).toBe(0);
    expect(suggestionSuivante(0, -1, 3)).toBe(2);
    expect(suggestionSuivante(0, 1, 0)).toBe(-1);
  });
});
