import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { SchemaObjet } from "@commun/schema";
import { identifiantLibre, MOTIF_ID, nomLibre, validerPrereglage } from "../commun/prereglage";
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

  it("trouve un nom libre de 40 caractères au plus, même pour un nom déjà au maximum", () => {
    const a = (n: number) => "a".repeat(n);
    expect(nomLibre("Interview", new Set())).toBe("Interview (copie)");
    expect(nomLibre("Interview", new Set(["Interview (copie)"]))).toBe("Interview (copie 2)");
    // le nom est coupé avant le suffixe, qui reste entier ; ni espace en trop, ni émoji coupé en deux
    expect(nomLibre(a(40), new Set())).toBe(`${a(32)} (copie)`);
    expect(nomLibre(`${a(31)} bbbbbbbb`, new Set())).toBe(`${a(31)} (copie)`);
    expect(nomLibre(`${a(31)}🎙bbbbbb`, new Set())).toBe(`${a(31)} (copie)`);

    // autrefois : boucle sans fin (tous les candidats coupés à 40 caractères étaient identiques)
    const pris = new Set<string>([a(40)]);
    for (let i = 0; i < 12; i++) {
      const nom = nomLibre(a(40), pris);
      expect(nom.length).toBeLessThanOrEqual(40);
      expect(pris.has(nom)).toBe(false);
      pris.add(nom);
    }
    expect(pris.has(`${a(30)} (copie 2)`)).toBe(true);
    expect(pris.has(`${a(29)} (copie 12)`)).toBe(true);
  });

  it("trouve un identifiant libre et valide", () => {
    const pris = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const id = identifiantLibre("Un très long nom de préréglage — pour la radio (copie)", pris);
      expect(id).toMatch(MOTIF_ID);
      expect(pris.has(id)).toBe(false);
      pris.add(id);
    }
    expect(identifiantLibre("Mastering pour la diffusion radio — (copie)", new Set())).toBe("mastering-pour-la-diffusion-radio");
  });

  it("duplique plusieurs fois un préréglage au nom de 40 caractères", () => {
    const magasin = new Prereglages(dossier, OPTIONS);
    const source = magasin.enregistrer({ ...magasin.lister()[0], id: "nom-maximal", nom: "N".repeat(40), integre: false });
    const copies = [1, 2, 3, 4].map(() => magasin.dupliquer(source.id));
    const noms = copies.map((c) => c.nom);
    expect(new Set(noms).size).toBe(4);
    expect(noms.every((n) => n.length <= 40)).toBe(true);
    expect(noms[0]).toBe(`${"N".repeat(32)} (copie)`);
    expect(noms[3]).toBe(`${"N".repeat(30)} (copie 4)`);
    for (const c of [...copies, source]) magasin.supprimer(c.id);
  });

  it("valide l'enveloppe et les paramètres de l'app", () => {
    const { erreurs } = validerPrereglage({ id: "Mauvais Id", nom: "", etiquette: "x", formats: [] }, SCHEMA);
    expect(erreurs.join("\n")).toMatch(/id :/);
    expect(erreurs.join("\n")).toMatch(/nom : obligatoire/);
    expect(erreurs.join("\n")).toMatch(/formats : 1 élément\(s\) au moins/);
  });
});
