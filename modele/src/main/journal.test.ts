import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { initialiserJournal, journal } from "./journal";

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "kit-journal-"));
afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

describe("journal", () => {
  it("écrit chaque ligne tout de suite et tourne en cours de route au-delà de la taille maximale", () => {
    const fichier = initialiserJournal(dossier, { console: false, tailleMax: 2000 });
    for (let i = 0; i < 30; i++) journal.info(`ligne ${String(i).padStart(2, "0")} ${"x".repeat(60)}`);
    const actuel = fs.readFileSync(fichier, "utf8");
    const ancien = fs.readFileSync(`${fichier}.1`, "utf8");
    expect(Buffer.byteLength(actuel)).toBeLessThan(2000);
    expect(actuel).toMatch(/ligne 29/);
    expect(`${ancien}${actuel}`.match(/ligne \d\d/g)?.length).toBeGreaterThan(10);
  });
});
