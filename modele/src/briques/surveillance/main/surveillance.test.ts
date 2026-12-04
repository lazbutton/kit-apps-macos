import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { EtatSurveillance } from "../commun/types";
import { MemoireTraites, Surveillance, typeDeVolume, type OptionsSurveillance } from "./surveillance";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-surveillance-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const dossier = (nom: string) => {
  const d = path.join(racine, nom);
  fs.mkdirSync(d, { recursive: true });
  return d;
};

function surveillance(recus: string[], options: Partial<OptionsSurveillance> = {}, etats: EtatSurveillance[] = []) {
  return new Surveillance({
    accepte: (c) => c.endsWith(".wav"),
    ignore: (c, d) => path.relative(d, c).split(path.sep).includes("Traités") || c.includes("_RADIO"),
    surFichier: (c) => recus.push(path.basename(c)),
    surEtat: (e) => etats.push(e),
    memoire: new MemoireTraites(null),
    stabiliteMs: () => 300,
    ...options,
  });
}

describe("dossier surveillé", () => {
  it("traite un fichier une fois stable, une seule fois, et ignore les sorties et les fichiers déjà là", async () => {
    const d = dossier("base");
    fs.writeFileSync(path.join(d, "déjà là.wav"), "x");
    const recus: string[] = [];
    const s = surveillance(recus);
    await s.demarrer(d, "p");
    await attendre(300);

    // Un export qui s'écrit en plusieurs fois n'est lu qu'à la fin.
    const export_ = path.join(d, "export en cours.wav");
    fs.writeFileSync(export_, "a");
    for (let i = 0; i < 4; i++) {
      await attendre(100);
      fs.appendFileSync(export_, "b");
    }
    expect(recus).toEqual([]);

    fs.mkdirSync(path.join(d, "Traités"));
    fs.writeFileSync(path.join(d, "Traités", "sortie.wav"), "x");
    fs.writeFileSync(path.join(d, "export_RADIO.wav"), "x");
    fs.writeFileSync(path.join(d, "notes.txt"), "x");
    await attendre(1500);
    expect(recus).toEqual(["export en cours.wav"]);

    // Même fichier (chemin, taille, date) : pas de second traitement.
    fs.utimesSync(export_, fs.statSync(export_).atime, fs.statSync(export_).mtime);
    await attendre(800);
    expect(recus).toHaveLength(1);
    expect(s.etat()).toMatchObject({ active: true, dossier: d, traites: 1, mode: "natif", erreur: null });
    await s.arreter();
    expect(s.etat().active).toBe(false);
  });

  it("traite les fichiers déjà présents si on le demande (reprise au lancement), sans doublon", async () => {
    const d = dossier("existants");
    fs.writeFileSync(path.join(d, "arrivé pendant la fermeture.wav"), "x");
    const memoire = new MemoireTraites(null);
    const recus: string[] = [];
    const s = surveillance(recus, { memoire });
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(1200);
    expect(recus).toEqual(["arrivé pendant la fermeture.wav"]);
    await s.arreter();
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(1000);
    expect(recus).toHaveLength(1);
    await s.arreter();
  });

  it("dossier disparu (volume déconnecté) : signalé, puis reprise automatique à son retour", async () => {
    const d = dossier("volume");
    const ailleurs = path.join(racine, "volume-debranche");
    const recus: string[] = [];
    const etats: EtatSurveillance[] = [];
    const s = surveillance(recus, { intervalleSante: 100 }, etats);
    await s.demarrer(d, "p");
    await attendre(200);
    fs.renameSync(d, ailleurs);
    await attendre(400);
    expect(s.etat().erreur).toMatch(/introuvable/);
    fs.writeFileSync(path.join(ailleurs, "copié pendant l'absence.wav"), "x");
    fs.renameSync(ailleurs, d);
    await attendre(1500);
    expect(s.etat()).toMatchObject({ active: true, erreur: null });
    expect(recus).toEqual(["copié pendant l'absence.wav"]);
    await s.arreter();
  });

  it("reprise au lancement sur un volume pas encore monté : attend le dossier, puis traite ce qu'il contient", async () => {
    const d = path.join(racine, "nas-pas-encore-monte");
    const recus: string[] = [];
    const s = surveillance(recus, { intervalleSante: 100 });
    await expect(s.demarrer(d, "p")).rejects.toThrow(/introuvable/);
    await s.demarrer(d, "p", { existants: "traiter", attendre: true });
    expect(s.etat()).toMatchObject({ active: true, dossier: d, mode: null });
    expect(s.etat().erreur).toMatch(/introuvable/);
    fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, "déjà sur le NAS.wav"), "x");
    await attendre(1500);
    expect(s.etat()).toMatchObject({ active: true, erreur: null, mode: "natif" });
    expect(recus).toEqual(["déjà sur le NAS.wav"]);
    await s.arreter();
  });

  it("scrutation (volumes réseau) : les fichiers sont trouvés sans événement du système", async () => {
    const d = dossier("reseau");
    const recus: string[] = [];
    const s = surveillance(recus, { scrutation: () => "toujours" });
    await s.demarrer(d, "p");
    expect(s.etat().mode).toBe("scrutation");
    await attendre(300);
    fs.writeFileSync(path.join(d, "sur le NAS.wav"), "x");
    await attendre(3500);
    expect(recus).toEqual(["sur le NAS.wav"]);
    await s.arreter();
  });

  it("refuse un dossier inexistant ; lit le type du volume", async () => {
    const s = surveillance([]);
    await expect(s.demarrer(path.join(racine, "absent"), "p")).rejects.toThrow(/introuvable/);
    expect(await typeDeVolume(racine)).toMatch(/^(apfs|hfs)$/);
  });
});
