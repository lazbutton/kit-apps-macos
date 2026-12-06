import { describe, expect, it } from "vitest";
import { ariaSort, comparerValeurs, trier, triSuivant, triValide } from "./tri";

const noms = (l: readonly { nom: string }[]) => l.map((x) => x.nom);

describe("comparaison", () => {
  it("nombres dans le texte rangés comme des nombres", () => {
    expect(comparerValeurs("piste 2", "piste 10")).toBeLessThan(0);
    expect(comparerValeurs("Prise 9 v2", "Prise 10 v1")).toBeLessThan(0);
  });

  it("sans tenir compte des accents ni de la casse", () => {
    expect(comparerValeurs("été", "Ete")).toBe(0);
    expect(comparerValeurs("Éclair", "dune")).toBeGreaterThan(0);
    expect(comparerValeurs("écho", "fa")).toBeLessThan(0);
  });

  it("nombres entre eux, vides à la fin", () => {
    expect(comparerValeurs(9, 10)).toBeLessThan(0);
    expect(comparerValeurs(-1.5, -2)).toBeGreaterThan(0);
    expect(comparerValeurs(null, 3)).toBeGreaterThan(0);
    expect(comparerValeurs("", "a")).toBeGreaterThan(0);
    expect(comparerValeurs(undefined, null)).toBe(0);
  });
});

describe("tri", () => {
  const pistes = [
    { nom: "piste 10", duree: 30 },
    { nom: "Piste 2", duree: 125 },
    { nom: "piste 1", duree: null },
    { nom: "Écho", duree: 30 },
    { nom: "echo", duree: 7 },
  ];

  it("croissant : naturel, sans accents ; décroissant : l'inverse", () => {
    expect(noms(trier(pistes, (p) => p.nom, "croissant"))).toEqual(["Écho", "echo", "piste 1", "Piste 2", "piste 10"]);
    // « Écho » et « echo » sont égaux : ils gardent leur ordre d'origine, dans les deux sens
    expect(noms(trier(pistes, (p) => p.nom, "decroissant"))).toEqual(["piste 10", "Piste 2", "piste 1", "Écho", "echo"]);
  });

  it("stable : des valeurs égales gardent l'ordre d'arrivée", () => {
    expect(noms(trier(pistes, (p) => p.duree, "croissant"))).toEqual(["echo", "piste 10", "Écho", "Piste 2", "piste 1"]);
    expect(noms(trier(pistes, (p) => p.duree, "decroissant"))).toEqual(["Piste 2", "piste 10", "Écho", "echo", "piste 1"]);
  });

  it("les valeurs vides restent à la fin dans les deux sens", () => {
    const l = [{ nom: "a", v: "" }, { nom: "b", v: "x" }, { nom: "c", v: null }, { nom: "d", v: "y" }];
    expect(noms(trier(l, (x) => x.v, "croissant"))).toEqual(["b", "d", "a", "c"]);
    expect(noms(trier(l, (x) => x.v, "decroissant"))).toEqual(["d", "b", "a", "c"]);
  });

  it("ne touche pas au tableau reçu", () => {
    const copie = [...pistes];
    trier(pistes, (p) => p.nom, "decroissant");
    expect(pistes).toEqual(copie);
  });

  it("20 000 éléments en un instant", () => {
    const beaucoup = Array.from({ length: 20_000 }, (_, i) => ({ nom: `Prise ${(i * 7919) % 20_000}` }));
    const t0 = performance.now();
    const tries = trier(beaucoup, (x) => x.nom, "croissant");
    // ~110 ms sur un Mac au calme : la marge tient sous la charge (tests en parallèle, captures), un tri
    // quadratique (des minutes) échoue quand même
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(tries[0].nom).toBe("Prise 0");
    expect(tries[1].nom).toBe("Prise 1");
    expect(tries.at(-1)?.nom).toBe("Prise 19999");
  });
});

describe("clic sur un titre", () => {
  it("une autre colonne : croissant (ou le sens initial de la colonne) ; la même : inverse", () => {
    expect(triSuivant(null, "nom")).toEqual({ colonne: "nom", sens: "croissant" });
    expect(triSuivant({ colonne: "nom", sens: "croissant" }, "nom")).toEqual({ colonne: "nom", sens: "decroissant" });
    expect(triSuivant({ colonne: "nom", sens: "decroissant" }, "nom")).toEqual({ colonne: "nom", sens: "croissant" });
    expect(triSuivant({ colonne: "nom", sens: "decroissant" }, "modifie", "decroissant")).toEqual({ colonne: "modifie", sens: "decroissant" });
  });

  it("aria-sort seulement sur la colonne qui trie", () => {
    expect(ariaSort({ colonne: "nom", sens: "croissant" }, "nom")).toBe("ascending");
    expect(ariaSort({ colonne: "nom", sens: "decroissant" }, "nom")).toBe("descending");
    expect(ariaSort({ colonne: "nom", sens: "croissant" }, "taille")).toBeUndefined();
    expect(ariaSort(null, "nom")).toBeUndefined();
  });
});

describe("tri mémorisé", () => {
  it("gardé seulement s'il vise une colonne triable, dans un sens connu", () => {
    expect(triValide({ colonne: "nom", sens: "croissant" }, ["nom", "taille"])).toBe(true);
    expect(triValide({ colonne: "genre", sens: "croissant" }, ["nom", "taille"])).toBe(false);
    expect(triValide({ colonne: "nom", sens: "haut" }, ["nom"])).toBe(false);
    expect(triValide("nom", ["nom"])).toBe(false);
    expect(triValide(null, ["nom"])).toBe(false);
  });
});
