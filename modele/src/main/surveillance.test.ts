import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { MemoireTraites, Surveillance } from "./surveillance";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-surveillance-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("dossier surveillé", () => {
  it("traite un fichier une fois stable, une seule fois, et ignore les sorties", async () => {
    const recus: string[] = [];
    const surveillance = new Surveillance({
      accepte: (c) => c.endsWith(".wav"),
      ignore: (c, dossier) => path.relative(dossier, c).split(path.sep).includes("Traités") || c.includes("_RADIO"),
      surFichier: (c) => recus.push(path.basename(c)),
      surEtat: () => {},
      memoire: new MemoireTraites(null),
      stabiliteMs: 300,
    });
    await surveillance.demarrer(racine, "p");
    await attendre(300);

    // Un export qui s'écrit en plusieurs fois n'est lu qu'à la fin.
    const export_ = path.join(racine, "export en cours.wav");
    fs.writeFileSync(export_, "a");
    for (let i = 0; i < 4; i++) {
      await attendre(100);
      fs.appendFileSync(export_, "b");
    }
    expect(recus).toEqual([]);

    fs.mkdirSync(path.join(racine, "Traités"));
    fs.writeFileSync(path.join(racine, "Traités", "sortie.wav"), "x");
    fs.writeFileSync(path.join(racine, "export_RADIO.wav"), "x");
    fs.writeFileSync(path.join(racine, "notes.txt"), "x");
    await attendre(1500);
    expect(recus).toEqual(["export en cours.wav"]);

    // Même fichier (chemin, taille, date) : pas de second traitement.
    fs.utimesSync(export_, fs.statSync(export_).atime, fs.statSync(export_).mtime);
    await attendre(800);
    expect(recus).toHaveLength(1);
    expect(surveillance.etat()).toMatchObject({ active: true, dossier: racine, traites: 1 });
    await surveillance.arreter();
    expect(surveillance.etat().active).toBe(false);
  });

  it("refuse un dossier inexistant", async () => {
    const s = new Surveillance({ accepte: () => true, ignore: () => false, surFichier: () => {}, surEtat: () => {}, memoire: new MemoireTraites(null) });
    await expect(s.demarrer(path.join(racine, "absent"), "p")).rejects.toThrow(/introuvable/);
  });
});
