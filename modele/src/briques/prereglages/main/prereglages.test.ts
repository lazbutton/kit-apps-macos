import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { SchemaObjet } from "@commun/schema";
import { validerPrereglage } from "../commun/prereglage";
import { Prereglages, prereglagesIntegres, type OptionsPrereglages } from "./prereglages";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "kit-prereglages-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

/** Un schéma de paramètres d'app, pour l'essai : une cible et une liste de formats. */
const SCHEMA = {
  type: "objet",
  libelle: "Préréglage",
  champs: {
    cible: { type: "nombre", libelle: "Cible", defaut: -23, min: -40, max: -5, pas: 0.5 },
    formats: {
      type: "liste",
      libelle: "Formats",
      min: 1,
      max: 3,
      defaut: [{ format: "wav" }],
      element: { type: "objet", libelle: "Format", champs: { format: { type: "choix", libelle: "Format", defaut: "wav", options: [{ valeur: "wav", libelle: "WAV" }, { valeur: "mp3", libelle: "MP3" }] } } },
    },
  },
} as const satisfies SchemaObjet;

const OPTIONS: OptionsPrereglages = {
  schema: SCHEMA,
  integres: {
    "interview.json": { id: "interview", nom: "Interview", description: "Parole", etiquette: "RADIO", ordre: 1, cible: -23 },
    "podcast.json": { id: "podcast", nom: "Podcast", description: "Web", etiquette: "WEB", ordre: 2, cible: -16, formats: [{ format: "mp3" }] },
  },
};

describe("préréglages", () => {
  it("valide les préréglages intégrés, les ordonne et signale ceux qui sont invalides", () => {
    const { prereglages, erreurs } = prereglagesIntegres(OPTIONS);
    expect(erreurs).toEqual([]);
    expect(prereglages.map((p) => p.id)).toEqual(["interview", "podcast"]);
    expect(prereglages.every((p) => p.integre)).toBe(true);
    expect(prereglages[0]).toMatchObject({ cible: -23, formats: [{ format: "wav" }] });

    const casse = prereglagesIntegres({ ...OPTIONS, integres: { "faux.json": { id: "Faux Id", nom: "", etiquette: "x", cible: 99 } } });
    expect(casse.prereglages).toEqual([]);
    expect(casse.erreurs.join("\n")).toMatch(/faux\.json : .*id :/);
  });

  it("refuse de modifier ou supprimer un préréglage intégré", () => {
    const magasin = new Prereglages(dossier, OPTIONS);
    const premier = magasin.lister()[0];
    expect(() => magasin.enregistrer({ ...premier, nom: "Autre" })).toThrow(/lecture seule/);
    expect(() => magasin.supprimer(premier.id)).toThrow(/intégré/);
  });

  it("duplique, modifie, relit après redémarrage et supprime un préréglage personnel", () => {
    const magasin = new Prereglages(dossier, OPTIONS);
    const source = magasin.lister()[0];
    const copie = magasin.dupliquer(source.id);
    expect(copie).toMatchObject({ integre: false, nom: `${source.nom} (copie)`, etiquette: source.etiquette });
    expect(copie.id).not.toBe(source.id);
    magasin.enregistrer({ ...copie, etiquette: "PERSO", cible: -18 });

    const relu = new Prereglages(dossier, OPTIONS).lire(copie.id);
    expect(relu).toMatchObject({ etiquette: "PERSO", integre: false, cible: -18 });

    expect(() => magasin.enregistrer({ ...copie, etiquette: "pas d'espace" })).toThrow(/étiquette/);
    magasin.supprimer(copie.id);
    expect(new Prereglages(dossier, OPTIONS).lire(copie.id)).toBeUndefined();
  });

  it("valide l'enveloppe et les paramètres de l'app", () => {
    const { erreurs } = validerPrereglage({ id: "Mauvais Id", nom: "", etiquette: "x", formats: [] }, SCHEMA);
    expect(erreurs.join("\n")).toMatch(/id :/);
    expect(erreurs.join("\n")).toMatch(/nom : obligatoire/);
    expect(erreurs.join("\n")).toMatch(/formats : 1 élément\(s\) au moins/);
  });
});
