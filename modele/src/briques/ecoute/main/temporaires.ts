/**
 * Dossiers temporaires qui ne survivent pas à un arrêt brutal : chacun porte le numéro du processus qui l'a
 * créé ; au lancement, ceux dont le processus n'existe plus sont effacés. Sans Electron : testé par vitest.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MARQUE = ".proprietaire";

/** Crée un dossier temporaire marqué au nom de ce processus. */
export function creerTemporaire(prefixe: string, racine = os.tmpdir()): string {
  const dossier = fs.mkdtempSync(path.join(racine, prefixe));
  fs.writeFileSync(path.join(dossier, MARQUE), String(process.pid), { mode: 0o600 });
  return dossier;
}

function vivant(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // EPERM : le processus existe, mais appartient à un autre utilisateur
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Efface les dossiers temporaires laissés par un processus disparu ; rend leur nombre. */
export async function nettoyerRestes(prefixes: readonly string[], racine = os.tmpdir()): Promise<number> {
  let n = 0;
  let noms: string[];
  try {
    noms = await fs.promises.readdir(racine);
  } catch {
    return 0;
  }
  for (const nom of noms) {
    if (!prefixes.some((p) => nom.startsWith(p))) continue;
    const dossier = path.join(racine, nom);
    let pid = Number.NaN;
    try {
      pid = Number((await fs.promises.readFile(path.join(dossier, MARQUE), "utf8")).trim());
    } catch {
      // sans marque (version antérieure, création interrompue) : effacé
    }
    if (Number.isInteger(pid) && pid > 0 && vivant(pid)) continue;
    await fs.promises.rm(dossier, { recursive: true, force: true }).then(
      () => n++,
      () => undefined,
    );
  }
  return n;
}
