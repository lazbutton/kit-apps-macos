import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { SchemaObjet } from "@commun/schema";
import { MagasinReglages } from "./reglages";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "kit-reglages-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

/** Un schéma de réglages d'app, pour l'essai (le magasin prend celui de l'app par défaut). */
const SCHEMA = {
  type: "objet",
  libelle: "Réglages",
  champs: {
    traitement: {
      type: "objet",
      libelle: "Traitement",
      champs: {
        simultanes: { type: "nombre", libelle: "Travaux simultanés", defaut: 2, min: 1, max: 8, pas: 1 },
        notifier: { type: "booleen", libelle: "Notifier", defaut: true },
      },
    },
    sortie: {
      type: "objet",
      libelle: "Sortie",
      champs: {
        modele: { type: "texte", libelle: "Nom des fichiers", defaut: "{nom}_{etiquette}", motif: /\{nom\}/, messageMotif: "le modèle doit contenir {nom}" },
        conflit: {
          type: "choix",
          libelle: "Si le fichier existe",
          defaut: "suffixe",
          options: [
            { valeur: "suffixe", libelle: "Ajouter un suffixe" },
            { valeur: "remplacer", libelle: "Remplacer" },
          ],
        },
      },
    },
  },
} as const satisfies SchemaObjet;

describe("réglages", () => {
  it("donne les valeurs par défaut sans fichier, puis enregistre une mise à jour partielle (droits 600)", () => {
    const fichier = path.join(dossier, "a.json");
    const m = new MagasinReglages(fichier, SCHEMA);
    expect(m.lire().traitement.simultanes).toBe(2);
    m.ecrire({ traitement: { simultanes: 3 } });
    expect(new MagasinReglages(fichier, SCHEMA).lire().traitement).toMatchObject({ simultanes: 3, notifier: true });
    expect(fs.statSync(fichier).mode & 0o777).toBe(0o600);
  });

  it("refuse une valeur invalide avec un message en français", () => {
    const m = new MagasinReglages(path.join(dossier, "b.json"), SCHEMA);
    expect(() => m.ecrire({ sortie: { modele: "sans jeton" } })).toThrow(/doit contenir \{nom\}/);
    expect(() => m.ecrire({ traitement: { simultanes: 99 } })).toThrow(/entre 1 et 8/);
  });

  it("répare un fichier abîmé avec les valeurs par défaut", () => {
    const fichier = path.join(dossier, "c.json");
    fs.writeFileSync(fichier, '{"traitement": {"simultanes": "beaucoup"}, "sortie": {"conflit": "remplacer"}}');
    const r = new MagasinReglages(fichier, SCHEMA).lire();
    expect(r.traitement.simultanes).toBe(2);
    expect(r.sortie.conflit).toBe("remplacer");
  });

  it("prévient les abonnés d'un changement, pas d'une surcharge en mémoire", () => {
    const m = new MagasinReglages(null, SCHEMA);
    const vus: number[] = [];
    m.surChangement((r) => vus.push(r.traitement.simultanes));
    m.surcharger({ traitement: { simultanes: 4 } });
    m.ecrire({ traitement: { simultanes: 5 } });
    expect(vus).toEqual([5]);
    expect(m.lire().traitement.simultanes).toBe(5);
  });
});
