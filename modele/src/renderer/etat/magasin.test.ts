import { afterEach, describe, expect, it, vi } from "vitest";
import { creerMagasinMemorise, relireMemorise } from "./magasin";

describe("relireMemorise", () => {
  const defaut = { barre: true, inspecteur: true };

  it("rien de gardé, ou JSON abîmé : le défaut", () => {
    expect(relireMemorise(null, defaut)).toBe(defaut);
    expect(relireMemorise("{barre: true", defaut)).toBe(defaut);
    expect(relireMemorise("", defaut)).toBe(defaut);
  });

  it("une valeur d'un autre type que le défaut : le défaut", () => {
    expect(relireMemorise('"oui"', defaut)).toBe(defaut);
    expect(relireMemorise("[true, false]", defaut)).toBe(defaut);
    expect(relireMemorise("null", defaut)).toBe(defaut);
    expect(relireMemorise("12", "date")).toBe("date");
    expect(relireMemorise('{"a":1}', [1, 2])).toEqual([1, 2]);
  });

  it("un objet est complété clé par clé ; une clé d'un autre type reprend son défaut", () => {
    expect(relireMemorise('{"barre":false}', defaut)).toEqual({ barre: false, inspecteur: true });
    expect(relireMemorise('{"barre":"non","inspecteur":false}', defaut)).toEqual({ barre: true, inspecteur: false });
  });

  it("une clé dont le défaut est null accepte toute valeur ; une clé inconnue est gardée", () => {
    expect(relireMemorise('{"id":"/sons/a.wav"}', { id: null as string | null })).toEqual({ id: "/sons/a.wav" });
    expect(relireMemorise('{"reglages":true}', {} as Record<string, boolean>)).toEqual({ reglages: true });
  });

  it("une clé __proto__ relue est ignorée : le prototype ne change pas", () => {
    const relu = relireMemorise('{"__proto__":{"pollue":true},"a":1}', { a: 0 }) as Record<string, unknown>;
    expect(relu).toEqual({ a: 1 });
    expect(Object.getPrototypeOf(relu)).toBe(Object.prototype);
    expect(relu.pollue).toBeUndefined();
    const dico = relireMemorise('{"__proto__":{"x":true},"ouverte":true}', {} as Record<string, boolean>);
    expect(Object.getPrototypeOf(dico)).toBe(Object.prototype);
    expect(Object.keys(dico)).toEqual(["ouverte"]);
  });

  it("une variante d'union se garde entière (pas de fusion profonde)", () => {
    const vue = { v: { type: "tous" } as { type: "tous" } | { type: "dossier"; chemin: string } };
    expect(relireMemorise('{"v":{"type":"dossier","chemin":"/a"}}', vue)).toEqual({ v: { type: "dossier", chemin: "/a" } });
  });

  it("valeurs simples et tableaux", () => {
    expect(relireMemorise('"nom"', "date")).toBe("nom");
    expect(relireMemorise("[3]", [1, 2])).toEqual([3]);
    expect(relireMemorise('{"x":1}', null)).toEqual({ x: 1 });
  });

  it("valider : false ou une exception ramènent le défaut", () => {
    const tri = { par: "date" as "date" | "nom" };
    const valider = (v: typeof tri) => ["date", "nom"].includes(v.par);
    expect(relireMemorise('{"par":"nom"}', tri, valider)).toEqual({ par: "nom" });
    expect(relireMemorise('{"par":"taille"}', tri, valider)).toBe(tri);
    expect(
      relireMemorise('{"par":"nom"}', tri, () => {
        throw new Error("abîmé");
      }),
    ).toBe(tri);
  });
});

describe("creerMagasinMemorise", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stockage(initial: Record<string, string> = {}) {
    const donnees = new Map(Object.entries(initial));
    const s = {
      getItem: vi.fn((cle: string) => donnees.get(cle) ?? null),
      setItem: vi.fn((cle: string, v: string) => void donnees.set(cle, v)),
      donnees,
    };
    vi.stubGlobal("localStorage", s);
    return s;
  }

  it("relit, vérifie, puis enregistre chaque écriture", () => {
    const s = stockage({ panneaux: '{"barre":false,"inspecteur":"abîmé"}' });
    const m = creerMagasinMemorise("panneaux", { barre: true, inspecteur: true });
    expect(m.lire()).toEqual({ barre: false, inspecteur: true });
    m.ecrire((p) => ({ ...p, inspecteur: false }));
    expect(s.donnees.get("panneaux")).toBe('{"barre":false,"inspecteur":false}');
  });

  it("un stockage qui refuse ne casse rien", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("refusé");
      },
      setItem: () => {
        throw new Error("plein");
      },
    });
    const m = creerMagasinMemorise("tri", { par: "date" });
    expect(m.lire()).toEqual({ par: "date" });
    m.ecrire({ par: "nom" });
    expect(m.lire()).toEqual({ par: "nom" });
  });

  it("option valider", () => {
    stockage({ file: '{"filtre":"inconnu"}' });
    const m = creerMagasinMemorise("file", { filtre: "tous" }, { valider: (v) => ["tous", "ok"].includes(v.filtre) });
    expect(m.lire()).toEqual({ filtre: "tous" });
  });
});
