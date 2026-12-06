import { describe, expect, it } from "vitest";
import { apresCondition, estOuverte, lireOuvertures } from "./sections";

describe("sections repliables", () => {
  it("relit la mémoire avec prudence : seulement des booléens", () => {
    expect(lireOuvertures(null)).toEqual({});
    expect(lireOuvertures("")).toEqual({});
    expect(lireOuvertures("{abîmé")).toEqual({});
    expect(lireOuvertures("[true]")).toEqual({});
    expect(lireOuvertures("null")).toEqual({});
    expect(lireOuvertures("42")).toEqual({});
    expect(lireOuvertures('{"a":true,"b":false,"c":"oui","d":1,"e":null}')).toEqual({ a: true, b: false });
  });

  it("ouverte d'office quand la condition passe à vrai, par-dessus la mémoire", () => {
    // le travail échoue : le journal s'ouvre, même refermé auparavant
    const forcee = apresCondition(false, false, true);
    expect(forcee).toBe(true);
    expect(estOuverte({ forcee, choix: false, defaut: false })).toBe(true);
  });

  it("refermée à la main pendant que la condition tient : elle le reste", () => {
    // le clic de l'utilisateur annule l'ouverture d'office (Section le fait) ; la condition ne change pas
    expect(apresCondition(false, true, true)).toBe(false);
    expect(estOuverte({ forcee: false, choix: false, defaut: false })).toBe(false);
  });

  it("la condition retombe : la section reprend son état mémorisé", () => {
    const forcee = apresCondition(true, true, false);
    expect(forcee).toBe(false);
    expect(estOuverte({ forcee, choix: undefined, defaut: false })).toBe(false);
    expect(estOuverte({ forcee, choix: true, defaut: false })).toBe(true);
  });

  it("sans condition : la mémoire, sinon l'ouverture par défaut", () => {
    expect(estOuverte({ forcee: false, choix: undefined, defaut: true })).toBe(true);
    expect(estOuverte({ forcee: false, choix: undefined, defaut: false })).toBe(false);
    expect(estOuverte({ forcee: false, choix: true, defaut: false })).toBe(true);
    expect(estOuverte({ forcee: false, choix: false, defaut: true })).toBe(false);
  });
});
