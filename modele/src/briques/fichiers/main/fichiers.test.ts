import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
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

  it("ne rend jamais le nom d'une source : SOURCE en « remplacer », suffixe sinon", async () => {
    const s = new Sorties();
    const source = creer("sources/Interview.wav");
    const dossier = path.dirname(source);
    await expect(s.reserver(dossier, "Interview", ".wav", "remplacer", [source])).rejects.toMatchObject({ code: "SOURCE" });
    // même fichier à la casse et à la forme Unicode près, ou par un lien vers son dossier
    await expect(s.reserver(dossier, "INTERVIEW", ".wav", "remplacer", [source])).rejects.toMatchObject({ code: "SOURCE" });
    const lien = path.join(racine, "lien-sources");
    fs.symlinkSync(dossier, lien);
    await expect(s.reserver(lien, "Interview", ".wav", "remplacer", [source])).rejects.toMatchObject({ code: "SOURCE" });
    expect(path.basename(await s.reserver(dossier, "Interview", ".wav", "suffixe", [source]))).toBe("Interview-2.wav");
    await expect(s.reserver(dossier, "Interview", ".wav", "ignorer", [source])).rejects.toMatchObject({ code: "EXISTE" });
    expect(fs.readFileSync(source, "utf8")).toBe("x");
  });

  it("deux réservations qui ne diffèrent que par la casse ou la forme Unicode prennent des noms distincts", async () => {
    const s = new Sorties();
    const dossier = path.join(racine, "casse");
    const un = await s.reserver(dossier, "Interview", ".wav", "suffixe");
    const deux = await s.reserver(dossier, "interview", ".wav", "suffixe");
    expect(path.basename(un)).toBe("Interview.wav");
    expect(path.basename(deux)).toBe("interview-2.wav");
    expect(path.basename(await s.reserver(dossier, "INTERVIEW", ".wav", "remplacer"))).toBe("INTERVIEW-3.wav");
    await s.reserver(dossier, "e\u0301t\u00e9", ".wav", "suffixe"); // « été », é décomposé puis composé
    expect(path.basename(await s.reserver(dossier, "\u00e9t\u00e9", ".wav", "suffixe"))).toBe("\u00e9t\u00e9-2.wav");
    expect(s.estProduit(path.join(dossier, "INTERVIEW.WAV"))).toBe(true);
  });

  it("finaliser() n'écrase pas un fichier apparu depuis la réservation (sauf « remplacer »)", async () => {
    const dossier = path.join(racine, "apparu");
    const ecrire = async (s: Sorties, politique: "suffixe" | "ignorer" | "remplacer") => {
      const chemin = await s.reserver(dossier, politique, ".txt", politique);
      const e = await s.preparer(chemin);
      fs.writeFileSync(e.temporaire, "app");
      fs.writeFileSync(chemin, "autre"); // une autre app écrit le même nom entre-temps
      return { chemin, e };
    };

    const s = new Sorties();
    const suffixe = await ecrire(s, "suffixe");
    const final = await suffixe.e.finaliser();
    expect(path.basename(final)).toBe("suffixe-2.txt");
    expect(fs.readFileSync(suffixe.chemin, "utf8")).toBe("autre");
    expect(fs.readFileSync(final, "utf8")).toBe("app");
    expect(s.estProduit(final)).toBe(true);
    expect(s.estProduit(suffixe.chemin)).toBe(false);

    const ignorer = await ecrire(s, "ignorer");
    await expect(ignorer.e.finaliser()).rejects.toMatchObject({ code: "EXISTE" });
    await ignorer.e.abandonner();
    expect(fs.readFileSync(ignorer.chemin, "utf8")).toBe("autre");

    const remplacer = await ecrire(s, "remplacer");
    expect(await remplacer.e.finaliser()).toBe(remplacer.chemin);
    expect(fs.readFileSync(remplacer.chemin, "utf8")).toBe("app");
    expect(fs.readdirSync(dossier).sort()).toEqual(["ignorer.txt", "remplacer.txt", "suffixe-2.txt", "suffixe.txt"]);
  });

  it("sans lien physique (exFAT, partage réseau), finaliser() vérifie puis renomme", async () => {
    const lien = vi.spyOn(fsp, "link").mockRejectedValue(Object.assign(new Error("lien impossible"), { code: "ENOTSUP" }));
    try {
      const s = new Sorties();
      const dossier = path.join(racine, "sans-lien");
      const chemin = await s.reserver(dossier, "f", ".txt", "suffixe");
      const e = await s.preparer(chemin);
      fs.writeFileSync(e.temporaire, "app");
      fs.writeFileSync(chemin, "autre");
      expect(path.basename(await e.finaliser())).toBe("f-2.txt");
      expect(lien).toHaveBeenCalled();
      expect(fs.readdirSync(dossier).sort()).toEqual(["f-2.txt", "f.txt"]);
      expect(fs.readFileSync(chemin, "utf8")).toBe("autre");
    } finally {
      lien.mockRestore();
    }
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
