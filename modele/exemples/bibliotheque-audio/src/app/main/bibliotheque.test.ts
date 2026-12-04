import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cheminDeUrl } from "@briques/apercus/main/adresse";
import { ServiceBibliotheque, trouverSons } from "./bibliotheque";

const dossiers: string[] = [];
afterEach(() => {
  for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
function racine(): string {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "bibliotheque-audio-")));
  dossiers.push(d);
  return d;
}
function ecrire(chemin: string, contenu = "son"): void {
  fs.mkdirSync(path.dirname(chemin), { recursive: true });
  fs.writeFileSync(chemin, contenu);
}

describe("trouverSons", () => {
  it("trouve les sons des sous-dossiers, jusqu'à la profondeur réglée", async () => {
    const r = racine();
    ecrire(path.join(r, "Ambiance.wav"));
    ecrire(path.join(r, "Prises", "Basse.AIFF"));
    ecrire(path.join(r, "Prises", "Mardi", "Voix.mp3"));
    ecrire(path.join(r, "Prises", "Mardi", "Loin", "Trop loin.wav"));
    // ni texte, ni fichier vide, ni fichier caché, ni l'intérieur d'un paquet
    ecrire(path.join(r, "Notes.txt"));
    ecrire(path.join(r, "Vide.wav"), "");
    ecrire(path.join(r, ".cache", "x.wav"));
    ecrire(path.join(r, "Morceau.logicx", "Bounces", "Dedans.wav"));

    const sons = await trouverSons(r, 2);
    expect(sons.map((s) => s.nom).sort()).toEqual(["Ambiance.wav", "Basse.AIFF", "Voix.mp3"]);
    const voix = sons.find((s) => s.nom === "Voix.mp3")!;
    expect(voix).toMatchObject({ format: "MP3", taille: 3, racine: r, dossier: path.join("Prises", "Mardi") });
    expect(cheminDeUrl(voix.url)).toBe(voix.chemin);
    expect((await trouverSons(r, 3)).map((s) => s.nom)).toContain("Trop loin.wav");
  });
});

describe("ServiceBibliotheque", () => {
  const service = (dossiersSuivis: string[] = []) => {
    const memorises: string[][] = [];
    const s = new ServiceBibliotheque({ dossiers: dossiersSuivis, surDossiers: (d) => memorises.push(d), profondeur: () => 4, surMaj: () => undefined });
    return { s, memorises };
  };

  it("suit un dossier, connaît ses sons, puis l'oublie sans rien toucher sur le disque", async () => {
    const r = racine();
    const son = path.join(r, "Prise.wav");
    ecrire(son);
    const { s, memorises } = service();
    const b = await s.ajouter(r);
    expect(b.sons.map((x) => x.nom)).toEqual(["Prise.wav"]);
    expect(memorises.at(-1)).toEqual([r]);
    expect(s.connu(son)).toBe(true);
    expect(s.connu(path.join(r, "Autre.wav"))).toBe(false);

    expect((await s.retirer(r)).sons).toEqual([]);
    expect(s.connu(son)).toBe(false);
    expect(fs.existsSync(son)).toBe(true);
  });

  it("refuse un fichier, un dossier absent, un dossier déjà suivi ; un dossier englobant remplace ceux qu'il contient", async () => {
    const r = racine();
    ecrire(path.join(r, "A", "un.wav"));
    ecrire(path.join(r, "B", "deux.wav"));
    const { s } = service();
    await expect(s.ajouter(path.join(r, "A", "un.wav"))).rejects.toMatchObject({ code: "PAS_UN_DOSSIER" });
    await expect(s.ajouter(path.join(r, "absent"))).rejects.toMatchObject({ code: "ENOENT" });
    await s.ajouter(path.join(r, "A"));
    await expect(s.ajouter(path.join(r, "A"))).rejects.toMatchObject({ code: "DEJA_SUIVI" });
    const b = await s.ajouter(r);
    expect(b.dossiers.map((d) => d.chemin)).toEqual([r]);
    expect(b.sons.map((x) => x.nom).sort()).toEqual(["deux.wav", "un.wav"]);
  });

  it("dit en clair qu'un dossier suivi a disparu", () => {
    const r = racine();
    const { s } = service([path.join(r, "Débranché")]);
    expect(s.etat().dossiers[0].erreur).toMatch(/introuvable/);
  });
});
