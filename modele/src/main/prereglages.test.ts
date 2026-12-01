import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { validerPrereglage } from "@commun/prereglage";
import { Prereglages, prereglagesIntegres } from "./prereglages";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "kit-prereglages-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

describe("préréglages", () => {
  it("les préréglages intégrés sont tous valides, ordonnés, avec des identifiants uniques", () => {
    const { prereglages, erreurs } = prereglagesIntegres();
    expect(erreurs).toEqual([]);
    expect(prereglages.length).toBeGreaterThan(0);
    expect(new Set(prereglages.map((p) => p.id)).size).toBe(prereglages.length);
    expect(prereglages.every((p) => p.integre)).toBe(true);
  });

  it("refuse de modifier ou supprimer un préréglage intégré", () => {
    const magasin = new Prereglages(dossier);
    const premier = magasin.lister()[0];
    expect(() => magasin.enregistrer({ ...premier, nom: "Autre" })).toThrow(/lecture seule/);
    expect(() => magasin.supprimer(premier.id)).toThrow(/intégré/);
  });

  it("duplique, modifie, relit après redémarrage et supprime un préréglage personnel", () => {
    const magasin = new Prereglages(dossier);
    const source = magasin.lister()[0];
    const copie = magasin.dupliquer(source.id);
    expect(copie).toMatchObject({ integre: false, nom: `${source.nom} (copie)`, etiquette: source.etiquette });
    expect(copie.id).not.toBe(source.id);
    magasin.enregistrer({ ...copie, etiquette: "PERSO" });

    const relu = new Prereglages(dossier).lire(copie.id);
    expect(relu).toMatchObject({ etiquette: "PERSO", integre: false });

    expect(() => magasin.enregistrer({ ...copie, etiquette: "pas d'espace" })).toThrow(/étiquette/);
    magasin.supprimer(copie.id);
    expect(new Prereglages(dossier).lire(copie.id)).toBeUndefined();
  });

  it("valide l'enveloppe et les paramètres", () => {
    const { erreurs } = validerPrereglage({ id: "Mauvais Id", nom: "", etiquette: "x", sorties: [] });
    expect(erreurs.join("\n")).toMatch(/id :/);
    expect(erreurs.join("\n")).toMatch(/nom : obligatoire/);
    expect(erreurs.join("\n")).toMatch(/sorties : 1 élément\(s\) au moins/);
  });
});
