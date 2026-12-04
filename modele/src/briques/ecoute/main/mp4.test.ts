import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AFCONVERT, Ecoute, picsDepuisMp4 } from "./ecoute";
import { lirePistePcm, sonEnPcm } from "./mp4";

const u16 = (n: number) => Buffer.from([n >> 8, n & 0xff]);
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const u64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(n));
  return b;
};
const boite = (type: string, ...contenu: (Buffer | string)[]): Buffer => {
  const corps = Buffer.concat(contenu.map((c) => (typeof c === "string" ? Buffer.from(c, "latin1") : c)));
  return Buffer.concat([u32(8 + corps.length), Buffer.from(type, "latin1"), corps]);
};
/** Une boîte « pleine » : version et drapeaux à 0, puis le contenu. */
const pleine = (type: string, ...contenu: (Buffer | string)[]) => boite(type, Buffer.alloc(4), ...contenu);

interface Options {
  type?: "ipcm" | "fpcm" | "mp4a";
  bits?: number;
  petitBoutiste?: boolean;
  frequence?: number;
  /** Échelle de temps de la piste (0 : la durée vient de la fréquence de l'entrée). */
  echelle?: number;
  tramesParMorceau?: number;
  co64?: boolean;
  /** La table des matières après les données (fichier non « faststart »). */
  moovALaFin?: boolean;
  /** Une taille par échantillon dans stsz, plutôt qu'une taille commune. */
  tailleParEchantillon?: boolean;
  /** Taille d'un échantillon annoncée dans stsz (par défaut : celle d'une trame). */
  tailleAnnoncee?: number;
}

/**
 * Un MP4 comme Logic Pro 12 enregistre l'aperçu d'un projet : une piste vidéo, puis une piste son en PCM dont les
 * morceaux sont entrelacés avec les images (ici 7 octets de « vidéo » avant chaque morceau).
 */
function mp4(canaux: number[][], o: Options = {}): Buffer {
  const type = o.type ?? "ipcm";
  const bits = o.bits ?? 16;
  const pb = o.petitBoutiste ?? true;
  const frequence = o.frequence ?? 8000;
  const trames = canaux[0].length;
  const tailleTrame = (bits / 8) * canaux.length;
  const pcm = Buffer.alloc(trames * tailleTrame);
  for (let t = 0; t < trames; t++) {
    canaux.forEach((c, k) => {
      const p = t * tailleTrame + (k * bits) / 8;
      const v = c[t];
      if (type === "fpcm") (pb ? pcm.writeFloatLE(v, p) : pcm.writeFloatBE(v, p));
      else if (bits === 8) pcm.writeInt8(Math.round(v * 127), p);
      else if (bits === 16) (pb ? pcm.writeInt16LE(Math.round(v * 32767), p) : pcm.writeInt16BE(Math.round(v * 32767), p));
      else if (bits === 24) (pb ? pcm.writeIntLE(Math.round(v * 8388607), p, 3) : pcm.writeIntBE(Math.round(v * 8388607), p, 3));
      else (pb ? pcm.writeInt32LE(Math.round(v * 2147483647), p) : pcm.writeInt32BE(Math.round(v * 2147483647), p));
    });
  }

  const tpm = o.tramesParMorceau ?? 3;
  const morceaux: Buffer[] = [];
  for (let t = 0; t < trames; t += tpm) morceaux.push(pcm.subarray(t * tailleTrame, Math.min(trames, t + tpm) * tailleTrame));
  const video = Buffer.from("video..");
  const mdat = boite("mdat", ...morceaux.flatMap((m) => [video, m]));

  const moov = (positions: number[]) => {
    const dernier = morceaux.length - 1;
    const stsc = [u32(1), u32(tpm), u32(1)];
    if (morceaux[dernier].length / tailleTrame !== tpm) stsc.push(u32(dernier + 1), u32(morceaux[dernier].length / tailleTrame), u32(1));
    const taille = o.tailleAnnoncee ?? tailleTrame;
    const stsz = o.tailleParEchantillon ? pleine("stsz", u32(0), u32(trames), ...Array.from({ length: trames }, () => u32(taille))) : pleine("stsz", u32(taille), u32(trames));
    const stco = o.co64 ? pleine("co64", u32(positions.length), ...positions.map(u64)) : pleine("stco", u32(positions.length), ...positions.map(u32));
    const entree = boite(type, Buffer.alloc(6), u16(1), Buffer.alloc(8), u16(canaux.length), u16(bits), u16(0), u16(0), u32(frequence * 65536), pleine("pcmC", Buffer.from([pb ? 1 : 0, bits])));
    const echelle = o.echelle ?? frequence;
    const son = boite(
      "trak",
      boite(
        "mdia",
        pleine("mdhd", u32(0), u32(0), u32(echelle), u32(trames), u16(0x55c4), u16(0)),
        pleine("hdlr", u32(0), "soun", Buffer.alloc(12), "\0"),
        boite("minf", boite("stbl", pleine("stsd", u32(1), entree), pleine("stts", u32(1), u32(trames), u32(1)), pleine("stsc", u32(stsc.length / 3), ...stsc), stsz, stco)),
      ),
    );
    const image = boite("trak", boite("mdia", pleine("hdlr", u32(0), "vide", Buffer.alloc(12), "\0")));
    return boite("moov", image, son);
  };

  const ftyp = boite("ftyp", "mp42", u32(1), "isommp41mp42");
  // la taille de moov ne dépend pas des positions : on la mesure, puis on place les morceaux
  const debutMdat = ftyp.length + (o.moovALaFin ? 0 : moov(morceaux.map(() => 0)).length) + 8;
  const positions: number[] = [];
  let p = debutMdat;
  for (const m of morceaux) {
    p += video.length;
    positions.push(p);
    p += m.length;
  }
  return o.moovALaFin ? Buffer.concat([ftyp, mdat, moov(positions)]) : Buffer.concat([ftyp, moov(positions), mdat]);
}

// deux canaux, huit trames, quatre colonnes : les crêtes attendues sont 0,75 · 0,5 · 0 · 0,3
const gauche = [0.1, 0.1, 0.5, 0.1, 0, 0, 0, 0.25];
const droite = [0, -0.75, 0, 0, 0, 0, 0.3, 0];
const attendu = [0.75, 0.5, 0, 0.3];

const dossiers: string[] = [];
afterEach(() => {
  for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
function fichier(octets: Buffer, nom = "PreviewMovie.mp4"): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-mp4-"));
  dossiers.push(d);
  const f = path.join(d, nom);
  fs.writeFileSync(f, octets);
  return f;
}

describe("son PCM d'un MP4 (ipcm, fpcm)", () => {
  it("lit une piste ipcm 16 bits entrelacée avec la vidéo, morceau après morceau", async () => {
    const f = await picsDepuisMp4(fichier(mp4([gauche, droite])), 4);
    expect(f).toEqual({ duree: 8 / 8000, pics: attendu });
  });

  it("lit le 24 bits gros-boutiste, les positions sur 64 bits, la table des matières à la fin, une taille par échantillon", async () => {
    const octets = mp4([gauche, droite], { bits: 24, petitBoutiste: false, co64: true, moovALaFin: true, tailleParEchantillon: true, tramesParMorceau: 5 });
    expect((await picsDepuisMp4(fichier(octets), 4))?.pics).toEqual(attendu);
  });

  it("lit le flottant (fpcm), et prend la durée de la fréquence quand la piste n'a pas d'échelle de temps", async () => {
    const f = await picsDepuisMp4(fichier(mp4([gauche, droite], { type: "fpcm", bits: 32, echelle: 0, frequence: 4 })), 4);
    expect(f).toEqual({ duree: 2, pics: attendu });
  });

  it("un fichier tronqué : les crêtes qui manquent valent 0", async () => {
    const octets = mp4([gauche, droite]);
    // coupé avant le dernier morceau (2 trames de 4 octets, et 7 octets de « vidéo »)
    expect((await picsDepuisMp4(fichier(octets.subarray(0, octets.length - 15)), 4))?.pics).toEqual([0.75, 0.5, 0, 0]);
  });

  it("dit si le son d'un MP4 est en PCM", async () => {
    expect(await sonEnPcm(fichier(mp4([gauche, droite])))).toBe(true);
    expect(await sonEnPcm(fichier(mp4([gauche], { type: "mp4a" })))).toBe(false);
    expect(await sonEnPcm(path.join(os.tmpdir(), "kit-absent", "PreviewMovie.mp4"))).toBe(false);
  });

  it("rend null sans piste PCM, ou si sa description est incohérente", async () => {
    expect(await picsDepuisMp4(fichier(mp4([gauche], { type: "mp4a" })))).toBeNull();
    expect(await picsDepuisMp4(fichier(mp4([gauche], { bits: 8 })))).toBeNull();
    expect(await picsDepuisMp4(fichier(mp4([gauche, droite], { tailleAnnoncee: 3 })))).toBeNull();
    expect(await picsDepuisMp4(fichier(Buffer.from("RIFF....WAVEfmt ")))).toBeNull();
    expect(await picsDepuisMp4(fichier(Buffer.alloc(0)))).toBeNull();
    // une boîte qui annonce plus d'octets que le fichier n'en a
    const f = await fs.promises.open(fichier(Buffer.concat([boite("ftyp", "mp42"), u32(1 << 30), Buffer.from("moov")])), "r");
    expect(await lirePistePcm(f)).toBeNull();
    await f.close();
  });
});

describe.runIf(fs.existsSync(AFCONVERT))("Ecoute : forme d'onde d'un MP4", () => {
  it("lit directement le PCM (Core Audio ne le lit pas), et laisse l'AAC à afconvert", async () => {
    const ecoute = new Ecoute({ cache: null, prefixe: "kit-test-ecoute-" });
    const pcm = fichier(mp4([Array.from({ length: 4000 }, (_, i) => (i < 2000 ? 0.2 : 0.8) * Math.sin(i))]));
    const forme = await ecoute.forme(pcm);
    expect(forme.duree).toBeCloseTo(0.5, 3);
    expect(Math.max(...forme.pics.slice(0, 400))).toBeLessThan(0.21);
    expect(Math.max(...forme.pics.slice(-400))).toBeGreaterThan(0.75);

    // un WAV mono 16 bits, converti en AAC dans un MP4 par afconvert lui-même
    const n = 8000;
    const wav = Buffer.alloc(44 + n * 2);
    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + n * 2, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / 4) * 16000), 44 + i * 2);
    const source = fichier(wav, "source.wav");
    const aac = path.join(path.dirname(source), "aac.mp4");
    const { execFileSync } = await import("node:child_process");
    execFileSync(AFCONVERT, ["-f", "mp4f", "-d", "aac", source, aac]);
    expect(await picsDepuisMp4(aac)).toBeNull();
    expect((await ecoute.forme(aac)).duree).toBeCloseTo(1, 1);
    await ecoute.nettoyer();
  });
});
