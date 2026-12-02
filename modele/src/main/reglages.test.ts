import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { MagasinReglages } from "./reglages";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "kit-reglages-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

describe("réglages", () => {
  it("donne les valeurs par défaut sans fichier, puis enregistre une mise à jour partielle (droits 600)", () => {
    const fichier = path.join(dossier, "a.json");
    const m = new MagasinReglages(fichier);
    expect(m.lire().traitement.simultanes).toBe(2);
    m.ecrire({ traitement: { simultanes: 3 } });
    expect(new MagasinReglages(fichier).lire().traitement).toMatchObject({ simultanes: 3, notifier: true });
    expect(fs.statSync(fichier).mode & 0o777).toBe(0o600);
  });

  it("refuse une valeur invalide avec un message en français", () => {
    const m = new MagasinReglages(path.join(dossier, "b.json"));
    expect(() => m.ecrire({ sortie: { modele: "sans jeton" } })).toThrow(/doit contenir \{nom\}/);
    expect(() => m.ecrire({ traitement: { simultanes: 99 } })).toThrow(/entre 1 et 8/);
  });

  it("répare un fichier abîmé avec les valeurs par défaut", () => {
    const fichier = path.join(dossier, "c.json");
    fs.writeFileSync(fichier, '{"traitement": {"simultanes": "beaucoup"}, "sortie": {"conflit": "remplacer"}}');
    const r = new MagasinReglages(fichier).lire();
    expect(r.traitement.simultanes).toBe(2);
    expect(r.sortie.conflit).toBe("remplacer");
  });
});
