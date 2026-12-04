/**
 * Tests de bout en bout du traitement d'exemple (à remplacer avec le traitement) : ils passent par les
 * services, comme l'app, dans un dossier de données temporaire.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { afterAll, describe, expect, it } from "vitest";
import { creerServices } from "../services";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-traitement-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const empreinte = (chemin: string) => createHash("sha256").update(fs.readFileSync(chemin)).digest("hex");

function preparer(nom: string, contenu: Buffer | string) {
  const dossier = fs.mkdtempSync(path.join(racine, "src-"));
  const chemin = path.join(dossier, nom);
  fs.writeFileSync(chemin, contenu);
  return chemin;
}

describe("traitement d'exemple", () => {
  it("produit une copie et une archive vérifiées, sans toucher à la source", async () => {
    const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const source = preparer("l'émission du 26 novembre.txt", "texte compressible ".repeat(20_000));
    const avant = empreinte(source);
    const { ajoutes } = await s.ajouterFichiers([source], "copie-archive", "manuel");
    await s.file.attendreFin();
    const t = s.file.lire(ajoutes[0])!;

    expect(t.etat).toBe("ok");
    expect(t.sorties.map((x) => path.relative(path.dirname(source), x))).toEqual([
      path.join("Traités", "l'émission du 26 novembre_PRET.txt"),
      path.join("Traités", "l'émission du 26 novembre_PRET.txt.gz"),
    ]);
    expect(empreinte(t.sorties[0])).toBe(avant);
    expect(createHash("sha256").update(gunzipSync(fs.readFileSync(t.sorties[1]))).digest("hex")).toBe(avant);
    expect(empreinte(source)).toBe(avant);
    expect(t.controles.find((c) => c.id === "source")?.niveau).toBe("ok");
    expect(fs.readdirSync(path.dirname(t.sorties[0])).filter((f) => f.startsWith("."))).toEqual([]);
  });

  it("ajoute un suffixe quand la sortie existe déjà, et le signale", async () => {
    const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const source = preparer("a.txt", "x".repeat(1000));
    for (let i = 0; i < 2; i++) {
      await s.ajouterFichiers([source], "copie", "manuel");
      await s.file.attendreFin();
    }
    const [premier, second] = s.file.lister();
    expect(path.basename(premier.sorties[0])).toBe("a_COPIE.txt");
    expect(path.basename(second.sorties[0])).toBe("a_COPIE-2.txt");
    expect(second.controles.find((c) => c.id === "nom")?.niveau).toBe("info");
  });

  it("dans un dossier déposé, ignore les sorties d'un traitement précédent", async () => {
    const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const source = preparer("b.txt", "y".repeat(1000));
    await s.ajouterFichiers([source], "copie-archive", "manuel");
    await s.file.attendreFin();
    const relance = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const { ajoutes, refus } = await relance.ajouterFichiers([path.dirname(source)], "copie", "manuel");
    expect(ajoutes).toHaveLength(1);
    expect(relance.file.lire(ajoutes[0])?.entree).toBe(source);
    expect(refus).toEqual([]);
  });

  it("met en attention un fichier vide et une archive sans gain", async () => {
    const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const vide = preparer("vide.txt", "");
    const hasard = preparer("hasard.bin", Buffer.from(Array.from({ length: 50_000 }, () => Math.floor(Math.random() * 256))));
    await s.ajouterFichiers([vide], "copie", "manuel");
    await s.ajouterFichiers([hasard], "archive", "manuel");
    await s.file.attendreFin();
    const [a, b] = s.file.lister();
    expect(a.etat).toBe("attention");
    expect(a.controles.find((c) => c.id === "vide")?.niveau).toBe("attention");
    expect(b.etat).toBe("attention");
    expect(b.controles.find((c) => c.id === "gain")?.niveau).toBe("attention");
  });

  it("annulé en cours de route : aucun fichier, même temporaire, ne reste", async () => {
    const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")));
    const source = preparer("long.txt", "y".repeat(4_000_000));
    const { ajoutes } = await s.ajouterFichiers([source], "demonstration", "manuel");
    await new Promise((r) => setTimeout(r, 250));
    s.file.annuler(ajoutes[0]);
    await s.file.attendreFin();
    expect(s.file.lire(ajoutes[0])?.etat).toBe("annule");
    const sortie = path.join(path.dirname(source), "Traités");
    expect(fs.existsSync(sortie) ? fs.readdirSync(sortie) : []).toEqual([]);
  });
});
