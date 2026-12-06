import { describe, expect, it } from "vitest";
import { reconcilierCles } from "./clesListe";

const compteur = () => {
  let n = 100;
  return () => ++n;
};

describe("clés stables d'une liste éditée", () => {
  const a = { nom: "a" };
  const b = { nom: "b" };
  const c = { nom: "c" };

  it("donne une clé à chaque élément au départ", () => {
    expect(reconcilierCles(null, [a, b, c], compteur())).toEqual([101, 102, 103]);
  });
  it("retirer l'élément du milieu garde la clé des autres", () => {
    const cles = reconcilierCles({ elements: [a, b, c], cles: [1, 2, 3] }, [a, c], compteur());
    expect(cles).toEqual([1, 3]);
  });
  it("un élément modifié garde la clé de sa place", () => {
    const b2 = { ...b, nom: "b modifié" };
    expect(reconcilierCles({ elements: [a, b, c], cles: [1, 2, 3] }, [a, b2, c], compteur())).toEqual([1, 2, 3]);
  });
  it("un élément ajouté reçoit une clé neuve", () => {
    const d = { nom: "d" };
    expect(reconcilierCles({ elements: [a, b], cles: [1, 2] }, [a, b, d], compteur())).toEqual([1, 2, 101]);
  });
  it("un déplacement suit l'élément", () => {
    expect(reconcilierCles({ elements: [a, b, c], cles: [1, 2, 3] }, [c, a, b], compteur())).toEqual([3, 1, 2]);
  });
  it("une liste remplacée entière garde les clés par position", () => {
    expect(reconcilierCles({ elements: [a, b], cles: [1, 2] }, [{}, {}, {}], compteur())).toEqual([1, 2, 101]);
  });
  it("des valeurs égales répétées reçoivent des clés distinctes", () => {
    const cles = reconcilierCles({ elements: ["x", "x", "y"], cles: [1, 2, 3] }, ["x", "y"], compteur());
    expect(cles).toEqual([1, 3]);
    expect(new Set(reconcilierCles(null, ["x", "x"], compteur())).size).toBe(2);
  });
  it("une valeur simple modifiée pour égaler une valeur plus loin ne lui vole pas sa clé", () => {
    // « mp » devient « mp3 » : l'élément en cours d'édition garde sa clé (et son focus), l'autre aussi
    expect(reconcilierCles({ elements: ["mp", "mp3"], cles: [1, 2] }, ["mp3", "mp3"], compteur())).toEqual([1, 2]);
    expect(reconcilierCles({ elements: [1, 2, 3], cles: [1, 2, 3] }, [3, 2, 3], compteur())).toEqual([1, 2, 3]);
    expect(reconcilierCles({ elements: ["a", "b"], cles: [1, 2] }, ["b", "b"], compteur())).toEqual([1, 2]);
  });
  it("valeurs simples : retrait au début ou au milieu, ajout au milieu", () => {
    expect(reconcilierCles({ elements: ["a", "b", "c"], cles: [1, 2, 3] }, ["b", "c"], compteur())).toEqual([2, 3]);
    expect(reconcilierCles({ elements: ["a", "b", "c"], cles: [1, 2, 3] }, ["a", "c"], compteur())).toEqual([1, 3]);
    expect(reconcilierCles({ elements: ["a", "b"], cles: [1, 2] }, ["a", "x", "b"], compteur())).toEqual([1, 101, 2]);
  });
  it("les clés rendues sont toujours distinctes", () => {
    const listes: unknown[][] = [["x", "x", "x"], ["x", "y", "x"], [1, 1], ["y"], [], ["x", "x", "y", "y"]];
    let memo = { elements: listes[0] as readonly unknown[], cles: reconcilierCles(null, listes[0]) };
    for (const l of listes.slice(1)) {
      const cles = reconcilierCles(memo, l);
      expect(new Set(cles).size).toBe(l.length);
      memo = { elements: l, cles };
    }
  });
});
