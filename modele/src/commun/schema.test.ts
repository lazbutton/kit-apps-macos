import { describe, expect, it } from "vitest";
import { SCHEMA_REGLAGES } from "./reglages";
import { fusionner, valeurParDefaut, valider, verifierSchema, type SchemaObjet } from "./schema";
import { SCHEMA_PREREGLAGE } from "./traitement";

const SCHEMA = {
  type: "objet",
  libelle: "Essai",
  champs: {
    nom: { type: "texte", libelle: "Nom", defaut: "a", max: 5, motif: /^[a-z]+$/ },
    n: { type: "nombre", libelle: "N", defaut: 2, min: 1, max: 4, pas: 1 },
    f: { type: "nombre", libelle: "F", defaut: 0.5, min: 0, max: 1 },
    b: { type: "booleen", libelle: "B", defaut: true },
    c: { type: "choix", libelle: "C", defaut: "x", options: [{ valeur: "x", libelle: "X" }, { valeur: "y", libelle: "Y" }] },
    o: { type: "nombre", libelle: "O", defaut: 70, min: 20, max: 200, optionnel: true },
    l: {
      type: "liste",
      libelle: "L",
      min: 1,
      max: 2,
      defaut: [{ v: 1 }],
      element: { type: "objet", libelle: "E", champs: { v: { type: "nombre", libelle: "V", defaut: 1, min: 0, max: 9, pas: 1 } } },
    },
  },
} as const satisfies SchemaObjet;

describe("schéma", () => {
  it("produit la valeur par défaut (optionnel → null)", () => {
    expect(valeurParDefaut(SCHEMA)).toEqual({ nom: "a", n: 2, f: 0.5, b: true, c: "x", o: null, l: [{ v: 1 }] });
  });

  it("complète les champs absents sans erreur et ignore les inconnus", () => {
    const { valeur, erreurs } = valider(SCHEMA, { n: 3, inconnu: 1 });
    expect(erreurs).toEqual([]);
    expect(valeur.n).toBe(3);
    expect(valeur).not.toHaveProperty("inconnu");
  });

  it("répare et signale les valeurs invalides, avec le chemin du champ", () => {
    const { valeur, erreurs } = valider(SCHEMA, { nom: "ABC", n: 7.4, b: "oui", c: "z", l: [{ v: 12 }, { v: 1 }, { v: 2 }] });
    expect(valeur).toMatchObject({ nom: "a", n: 4, b: true, c: "x", l: [{ v: 9 }, { v: 1 }] });
    expect(erreurs.join("\n")).toMatch(/nom : format invalide/);
    expect(erreurs.join("\n")).toMatch(/n : nombre entier attendu/);
    expect(erreurs.join("\n")).toMatch(/l\[1\]\.v : entre 0 et 9/);
    expect(erreurs.join("\n")).toMatch(/l : 2 élément\(s\) au plus/);
  });

  it("accepte null pour un champ optionnel seulement", () => {
    expect(valider(SCHEMA, { o: null }).erreurs).toEqual([]);
    expect(valider(SCHEMA, { o: 90 }).valeur.o).toBe(90);
    expect(valider(SCHEMA, { n: null }).erreurs).toEqual(["n : valeur manquante"]);
  });

  it("fusionne en profondeur, les listes sont remplacées", () => {
    const base = { a: { b: 1, c: 2 }, l: [1, 2] };
    expect(fusionner(base, { a: { c: 3 }, l: [9] })).toEqual({ a: { b: 1, c: 3 }, l: [9] });
  });

  it("les schémas du kit sont cohérents (défauts valides)", () => {
    expect(verifierSchema(SCHEMA_REGLAGES)).toEqual([]);
    expect(verifierSchema(SCHEMA_PREREGLAGE)).toEqual([]);
    expect(valider(SCHEMA_REGLAGES, valeurParDefaut(SCHEMA_REGLAGES)).erreurs).toEqual([]);
  });
});
