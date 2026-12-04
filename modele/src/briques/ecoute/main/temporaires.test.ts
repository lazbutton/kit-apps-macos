import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { creerTemporaire, nettoyerRestes } from "./temporaires";

const racines: string[] = [];
function racine(): string {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), "kit-temporaires-"));
  racines.push(r);
  return r;
}
afterEach(() => racines.splice(0).forEach((r) => fs.rmSync(r, { recursive: true, force: true })));

describe("restes d'un arrêt brutal", () => {
  it("efface les dossiers d'un processus disparu ou sans marque, garde ceux d'un processus vivant", async () => {
    const r = racine();
    const vivant = creerTemporaire("mon-app-ecoute-", r);
    const mort = fs.mkdtempSync(path.join(r, "mon-app-ecoute-"));
    fs.writeFileSync(path.join(mort, ".proprietaire"), "999999999");
    fs.writeFileSync(path.join(mort, "conversion.wav"), "x");
    const sansMarque = fs.mkdtempSync(path.join(r, "mon-app-demo-"));
    const autre = fs.mkdtempSync(path.join(r, "autre-app-"));

    expect(await nettoyerRestes(["mon-app-ecoute-", "mon-app-demo-"], r)).toBe(2);
    expect(fs.existsSync(vivant)).toBe(true);
    expect(fs.existsSync(mort)).toBe(false);
    expect(fs.existsSync(sansMarque)).toBe(false);
    expect(fs.existsSync(autre)).toBe(true);
  });

  it("ne lève pas d'erreur sur une racine absente", async () => {
    expect(await nettoyerRestes(["mon-app-"], path.join(racine(), "absente"))).toBe(0);
  });
});
