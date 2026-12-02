import { spawn } from "node:child_process";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { GardienOutils } from "./gardien";

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const vivant = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
/** Un outil qui dure, avec un sous-processus (sh puis sleep), dans son propre groupe comme avec executer(). */
const outilLong = () => spawn("/bin/sh", ["-c", "sleep 30; :"], { detached: true, stdio: "ignore" }).pid!;

describe("gardien des outils", () => {
  it("arrête les outils encore en cours quand l'app disparaît, et s'arrête ensuite", async () => {
    const g = new GardienOutils();
    g.demarrer();
    const gardien = g.pid()!;
    const [un, deux, fini] = [outilLong(), outilLong(), outilLong()];
    for (const pid of [un, deux, fini]) g.ajouter(pid);
    g.retirer(fini);
    await attendre(100);
    expect([un, deux, gardien].every(vivant)).toBe(true);

    g.lacher(); // comme un arrêt brutal : le tube se ferme, la liste reste
    await attendre(500);
    expect(vivant(un) || vivant(deux)).toBe(false);
    expect(vivant(fini)).toBe(true);
    expect(vivant(gardien)).toBe(false);
    expect(fs.existsSync(g.fichier)).toBe(false);
    process.kill(-fini, "SIGKILL");
  });

  it("sortie normale : arrête lui-même les outils restants, le gardien s'arrête sans rien faire", async () => {
    const g = new GardienOutils();
    g.demarrer();
    const gardien = g.pid()!;
    const outil = outilLong();
    g.ajouter(outil);
    g.arreter();
    await attendre(300);
    expect(vivant(outil)).toBe(false);
    expect(vivant(gardien)).toBe(false);
  });
});
