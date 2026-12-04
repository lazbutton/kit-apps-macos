import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { developper, dossierDeSortie, ErreurConflit, nettoyerNom, nomDeSortie, Sorties, verifierEspace } from "./fichiers";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-fichiers-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));

const creer = (rel: string, contenu = "x") => {
  const chemin = path.join(racine, rel);
  fs.mkdirSync(path.dirname(chemin), { recursive: true });
  fs.writeFileSync(chemin, contenu);
  return chemin;
};

describe("entrées", () => {
  it("parcourt les dossiers, filtre les extensions et motive les refus", async () => {
    const a = creer("lot/b.wav");
    const b = creer("lot/sous/a.mp3");
    creer("lot/.cache.wav");
    creer("lot/notes.txt");
    const texte = creer("seul.txt");
    const { fichiers, refus } = await developper([path.join(racine, "lot"), texte, path.join(racine, "absent.wav")], {
      extensions: ["wav", "mp3"],
    });
    expect(fichiers.map((f) => f.chemin)).toEqual([a, b]);
    expect(refus.map((r) => r.raison)).toEqual(["format non pris en charge (wav, mp3)", "introuvable"]);
  });

  it("ne compte pas deux fois le même fichier", async () => {
    const a = creer("double/x.wav");
    const { fichiers } = await developper([a, path.join(racine, "double")], { extensions: null });
    expect(fichiers).toHaveLength(1);
  });
});

describe("sorties", () => {
  it("applique le modèle de nom et nettoie les caractères interdits", () => {
    const date = new Date(2026, 10, 26, 9, 5);
    expect(nomDeSortie("{nom}_{etiquette}", { entree: "/x/ITV 26/11.mp3", etiquette: "RADIO", prereglage: "Interview" })).toBe("11_RADIO");
    expect(nomDeSortie("{date}-{nom} ({prereglage})", { entree: "/x/l'émission.wav", etiquette: "R", prereglage: "Live", date })).toBe(
      "2026-11-26-l'émission (Live)",
    );
    expect(nomDeSortie("{nom}_{cible}LUFS", { entree: "/x/a.wav", etiquette: "R", prereglage: "P", jetons: { cible: "-23" } })).toBe("a_-23LUFS");
    expect(nettoyerNom("a/b:c")).toBe("a-b-c");
  });

  it("place les sorties selon l'emplacement choisi", () => {
    const base = { modele: "{nom}", conflit: "suffixe" as const, sousDossier: "RADIO", dossier: "/fixe" };
    expect(dossierDeSortie("/a/b.wav", { ...base, emplacement: "a-cote" })).toBe("/a");
    expect(dossierDeSortie("/a/b.wav", { ...base, emplacement: "sous-dossier" })).toBe("/a/RADIO");
    expect(dossierDeSortie("/a/b.wav", { ...base, emplacement: "dossier" })).toBe("/fixe");
  });

  it("n'écrase jamais en silence : suffixe -2, -3, y compris entre travaux parallèles", async () => {
    const s = new Sorties();
    const dossier = path.join(racine, "conflits");
    creer("conflits/f_R.wav");
    const un = await s.reserver(dossier, "f_R", ".wav", "suffixe");
    const deux = await s.reserver(dossier, "f_R", ".wav", "suffixe");
    expect(path.basename(un)).toBe("f_R-2.wav");
    expect(path.basename(deux)).toBe("f_R-3.wav");
    await expect(s.reserver(dossier, "f_R", ".wav", "ignorer")).rejects.toBeInstanceOf(ErreurConflit);
    expect(path.basename(await s.reserver(dossier, "f_R", ".wav", "remplacer"))).toBe("f_R.wav");
  });

  it("écrit dans un temporaire caché puis renomme ; abandonner() ne laisse rien", async () => {
    const s = new Sorties();
    const dossier = path.join(racine, "atomique");
    const chemin = await s.reserver(dossier, "sortie", ".txt", "suffixe");
    const e = await s.preparer(chemin);
    expect(path.basename(e.temporaire)).toMatch(/^\.sortie\.partiel-[0-9a-f]{8}\.txt$/);
    expect(s.estProduit(e.temporaire)).toBe(true);
    fs.writeFileSync(e.temporaire, "ok");
    expect(await e.finaliser()).toBe(chemin);
    expect(fs.readFileSync(chemin, "utf8")).toBe("ok");
    expect(s.estProduit(chemin)).toBe(true);

    const autre = await s.preparer(await s.reserver(dossier, "autre", ".txt", "suffixe"));
    fs.writeFileSync(autre.temporaire, "x");
    await autre.abandonner();
    expect(fs.readdirSync(dossier)).toEqual(["sortie.txt"]);
  });

  it("note les temporaires sur disque et les supprime au lancement suivant (arrêt brutal)", async () => {
    const registre = path.join(racine, "temporaires.json");
    const s = new Sorties(registre);
    const dossier = path.join(racine, "orphelins");
    const e = await s.preparer(await s.reserver(dossier, "x", ".wav", "suffixe"));
    fs.writeFileSync(e.temporaire, "partiel"); // l'app « plante » ici : le registre est déjà sur disque
    expect(new Sorties(registre).nettoyerOrphelins()).toBe(1);
    expect(fs.existsSync(e.temporaire)).toBe(false);
    expect(new Sorties(registre).nettoyerOrphelins()).toBe(0);
  });

  it("refuse d'écrire quand l'espace manque", async () => {
    await expect(verifierEspace(racine, 1e15)).rejects.toMatchObject({ code: "ESPACE" });
    await expect(verifierEspace(racine, 1000)).resolves.toBeUndefined();
  });
});
