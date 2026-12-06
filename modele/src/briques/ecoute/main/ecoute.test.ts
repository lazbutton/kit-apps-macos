import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AFCONVERT, Ecoute } from "./ecoute";
import { formatAudio } from "../commun/formats";
import { picsDepuisWav } from "./pcm";

/** Fichier WAV PCM minimal : `trames` valeurs par canal, entrelacées. */
function wav(canaux: number[][], options: { bits?: 16 | 24 | 32; flottant?: boolean; frequence?: number; extra?: boolean } = {}): Buffer {
  const bits = options.bits ?? 16;
  const frequence = options.frequence ?? 8000;
  const trames = canaux[0].length;
  const o = bits / 8;
  const donnees = Buffer.alloc(trames * canaux.length * o);
  for (let t = 0; t < trames; t++) {
    canaux.forEach((c, k) => {
      const p = (t * canaux.length + k) * o;
      const v = c[t];
      if (options.flottant) donnees.writeFloatLE(v, p);
      else if (bits === 16) donnees.writeInt16LE(Math.round(v * 32767), p);
      else if (bits === 24) donnees.writeIntLE(Math.round(v * 8388607), p, 3);
      else donnees.writeInt32LE(Math.round(v * 2147483647), p);
    });
  }
  const fmt = Buffer.alloc(24);
  fmt.write("fmt ", 0);
  fmt.writeUInt32LE(16, 4);
  fmt.writeUInt16LE(options.flottant ? 3 : 1, 8);
  fmt.writeUInt16LE(canaux.length, 10);
  fmt.writeUInt32LE(frequence, 12);
  fmt.writeUInt32LE(frequence * canaux.length * o, 16);
  fmt.writeUInt16LE(canaux.length * o, 20);
  fmt.writeUInt16LE(bits, 22);
  // un bloc inconnu (de longueur impaire) avant les données : il doit être sauté
  const extra = options.extra ? Buffer.concat([Buffer.from("LIST"), Buffer.from([3, 0, 0, 0, 1, 2, 3, 0])]) : Buffer.alloc(0);
  const data = Buffer.alloc(8);
  data.write("data", 0);
  data.writeUInt32LE(donnees.length, 4);
  const corps = Buffer.concat([Buffer.from("WAVE"), fmt, extra, data, donnees]);
  const riff = Buffer.alloc(8);
  riff.write("RIFF", 0);
  riff.writeUInt32LE(corps.length, 4);
  return Buffer.concat([riff, corps]);
}

describe("formats", () => {
  it("reconnaît les formats audio, et ceux que Chromium ne lit pas", () => {
    expect(formatAudio("/a/b.MP3")?.libelle).toBe("MP3");
    expect(formatAudio("/a/b.wav")?.natif).toBe(true);
    expect(formatAudio("/a/b.aif")?.natif).toBe(false);
    expect(formatAudio("/a/b.caf")?.libelle).toBe("CAF");
    expect(formatAudio("/a/b.txt")).toBeNull();
    // comme path.extname : un fichier caché n'a pas d'extension ; « constructor » n'est pas un format
    expect(formatAudio("/a/.wav")).toBeNull();
    expect(formatAudio("/a.wav/b")).toBeNull();
    expect(formatAudio("/a/b.constructor")).toBeNull();
  });
});

describe("picsDepuisWav", () => {
  it("donne une crête par colonne et la durée", () => {
    const signal = Array.from({ length: 8000 }, (_, i) => (i < 4000 ? 0.25 : -0.5) * (i % 2 ? 1 : 0));
    const f = picsDepuisWav(wav([signal]), 4);
    expect(f.duree).toBe(1);
    expect(f.pics).toHaveLength(4);
    expect(f.pics[0]).toBeCloseTo(0.25, 2);
    expect(f.pics[3]).toBeCloseTo(0.5, 2);
  });

  it("prend la crête de tous les canaux, en 24 bits, en flottant, après un bloc inconnu", () => {
    const gauche = [0, 0.1, 0, 0.1];
    const droite = [0, 0.9, 0, 0.2];
    expect(picsDepuisWav(wav([gauche, droite], { bits: 24, extra: true }), 2).pics).toEqual([0.9, 0.2]);
    expect(picsDepuisWav(wav([[0.5, -0.75]], { bits: 32, flottant: true }), 2).pics).toEqual([0.5, 0.75]);
  });

  it("ne donne pas plus de colonnes que de trames, et refuse ce qui n'est pas un WAV", () => {
    expect(picsDepuisWav(wav([[0.5, 0.5]]), 1000).pics).toHaveLength(2);
    expect(() => picsDepuisWav(Buffer.from("pas un wav du tout"))).toThrow(/WAV/);
  });
});

describe.runIf(fs.existsSync(AFCONVERT))("Ecoute (afconvert)", () => {
  const dossiers: string[] = [];
  const temporaire = () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-test-"));
    dossiers.push(d);
    return d;
  };
  afterEach(() => {
    for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it("calcule la forme d'onde d'un fichier, puis la reprend du cache", async () => {
    const d = temporaire();
    const fichier = path.join(d, "bounce é.wav");
    fs.writeFileSync(fichier, wav([Array.from({ length: 16000 }, (_, i) => Math.sin(i / 3) * (i < 8000 ? 0.2 : 0.8))]));
    const cache = path.join(d, "formes");
    const forme = await new Ecoute({ cache, prefixe: "kit-test-ecoute-" }).forme(fichier);
    expect(forme.duree).toBeCloseTo(2, 1);
    expect(forme.pics.length).toBeGreaterThan(500);
    expect(Math.max(...forme.pics.slice(0, 200))).toBeLessThan(0.3);
    expect(Math.max(...forme.pics.slice(-200))).toBeGreaterThan(0.7);
    expect(fs.readdirSync(cache)).toHaveLength(1);
    // une autre instance relit le cache sans relancer afconvert
    expect(await new Ecoute({ cache, prefixe: "kit-test-ecoute-" }).forme(fichier)).toEqual(forme);
  });

  it("convertit pour l'écoute ce que Chromium ne lit pas, et nettoie", async () => {
    const d = temporaire();
    const source = path.join(d, "source.wav");
    fs.writeFileSync(source, wav([Array.from({ length: 800 }, (_, i) => Math.sin(i))]));
    const ecoute = new Ecoute({ cache: null, prefixe: "kit-test-ecoute-" });
    expect(await ecoute.lisible(source)).toBe(source);
    const converti = await ecoute.lisible(source, true);
    expect(converti).not.toBe(source);
    expect(fs.readFileSync(converti).subarray(0, 4).toString()).toBe("RIFF");
    await ecoute.nettoyer();
    expect(fs.existsSync(converti)).toBe(false);
  });

  it("une demande abandonnée ne laisse rien de converti, et la suivante convertit", async () => {
    const d = temporaire();
    const source = path.join(d, "source.wav");
    fs.writeFileSync(source, wav([Array.from({ length: 8000 }, (_, i) => Math.sin(i / 5))]));
    const aiff = path.join(d, "prise 1.aif");
    execFileSync(AFCONVERT, ["-f", "AIFF", "-d", "BEI16", source, aiff]);
    const prefixe = `kit-test-ecoute-${process.pid}-abandon-`;
    const ecoute = new Ecoute({ cache: null, prefixe });
    const convertis = () =>
      fs
        .readdirSync(os.tmpdir())
        .filter((n) => n.startsWith(prefixe))
        .flatMap((n) => fs.readdirSync(path.join(os.tmpdir(), n)).filter((f) => f.endsWith(".wav")));
    try {
      const arret = new AbortController();
      const p = ecoute.lisible(aiff, false, arret.signal);
      arret.abort();
      await expect(p).rejects.toMatchObject({ name: "AbortError" });
      expect(convertis()).toEqual([]);
      // le lecteur : un AIFF est servi converti, un WAV tel quel
      const converti = await ecoute.source(aiff, new URL("apercu://f/x"));
      expect(fs.readFileSync(converti).subarray(0, 4).toString()).toBe("RIFF");
      expect(ecoute.source(source, new URL("apercu://f/x"))).toBe(source);
      expect(convertis()).toHaveLength(1);
    } finally {
      await ecoute.nettoyer();
    }
    expect(convertis()).toEqual([]);
  });

  it("dit en clair qu'un fichier est illisible", async () => {
    const d = temporaire();
    const faux = path.join(d, "faux.mp3");
    fs.writeFileSync(faux, "ceci n'est pas de l'audio");
    await expect(new Ecoute({ cache: null, prefixe: "kit-test-ecoute-" }).forme(faux)).rejects.toThrow(/ne sait pas lire « faux\.mp3 »/);
  });
});
