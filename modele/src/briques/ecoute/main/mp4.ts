/**
 * Le son PCM d'un fichier MP4 (ISO/IEC 23003-5 : pistes « ipcm » en entier, « fpcm » en flottant). Des
 * logiciels l'écrivent ainsi (Logic Pro 12 pour l'aperçu d'un projet, PreviewMovie.mp4), et Core Audio
 * (afconvert) ne sait pas le lire. On lit l'arbre des boîtes jusqu'à la piste son, son format (pcmC)
 * et sa table des échantillons, pour dire où sont ses trames dans le fichier. Rien n'est décodé : c'est
 * déjà du PCM. Sans Electron : testé par vitest.
 */
import fs from "node:fs";
import type { FileHandle } from "node:fs/promises";
import { type FormatPcm, formatPcmLisible } from "./pcm";

/** Des trames contiguës dans le fichier. */
export interface Plage {
  position: number;
  octets: number;
}

export interface PistePcm {
  format: FormatPcm;
  trames: number;
  /** En secondes. */
  duree: number;
  /** Dans l'ordre de lecture. */
  plages: Plage[];
}

interface Boite {
  type: string;
  /** Début du contenu (après l'en-tête) et fin de la boîte, dans le tampon. */
  debut: number;
  fin: number;
}

/** La boîte `moov` (sa table des matières) ne pèse que quelques Ko ; au-delà de 64 Mo, le fichier est abîmé. */
const MOOV_MAX = 64 * 1024 * 1024;

/** Les boîtes de `o[debut, fin)` ; s'arrête à la première qui déborde (fichier abîmé). */
function* boites(o: Uint8Array, debut: number, fin: number): Generator<Boite> {
  const vue = new DataView(o.buffer, o.byteOffset, o.byteLength);
  for (let p = debut; p + 8 <= fin; ) {
    let taille = vue.getUint32(p);
    const type = String.fromCharCode(o[p + 4], o[p + 5], o[p + 6], o[p + 7]);
    let entete = 8;
    if (taille === 1) {
      if (p + 16 > fin) return;
      taille = Number(vue.getBigUint64(p + 8));
      entete = 16;
    } else if (taille === 0) {
      taille = fin - p;
    }
    if (taille < entete || p + taille > fin) return;
    yield { type, debut: p + entete, fin: p + taille };
    p += taille;
  }
}

function enfant(o: Uint8Array, b: Boite | undefined, ...types: string[]): Boite | undefined {
  for (const type of types) {
    if (!b) return undefined;
    let trouve: Boite | undefined;
    for (const e of boites(o, b.debut, b.fin)) {
      if (e.type === type) {
        trouve = e;
        break;
      }
    }
    b = trouve;
  }
  return b;
}

/**
 * La première piste son en PCM décrite par le contenu d'une boîte `moov` ; null s'il n'y en a pas, ou si
 * sa description est incohérente (on ne lit rien plutôt que du bruit).
 */
export function pistePcmDeMoov(moov: Uint8Array): PistePcm | null {
  const vue = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  const u32 = (p: number) => vue.getUint32(p);
  for (const trak of boites(moov, 0, moov.length)) {
    if (trak.type !== "trak") continue;
    const mdia = enfant(moov, trak, "mdia");
    const hdlr = enfant(moov, mdia, "hdlr");
    // hdlr : version et drapeaux, pre_defined, puis le genre de piste
    if (!hdlr || hdlr.fin - hdlr.debut < 12 || String.fromCharCode(...moov.subarray(hdlr.debut + 8, hdlr.debut + 12)) !== "soun") continue;
    const piste = lirePiste(moov, mdia!, u32);
    if (piste) return piste;
  }
  return null;
}

function lirePiste(o: Uint8Array, mdia: Boite, u32: (p: number) => number): PistePcm | null {
  const vue = new DataView(o.buffer, o.byteOffset, o.byteLength);
  const stbl = enfant(o, mdia, "minf", "stbl");
  const stsd = enfant(o, stbl, "stsd");
  if (!stbl || !stsd) return null;

  // stsd : version et drapeaux, nombre d'entrées, puis la première description (une AudioSampleEntry)
  const entree = [...boites(o, stsd.debut + 8, stsd.fin)][0];
  if (!entree || (entree.type !== "ipcm" && entree.type !== "fpcm") || entree.fin - entree.debut < 28) return null;
  // réservé (6), data_reference_index (2), réservé (8), puis le nombre de canaux ; les boîtes filles après 28 octets
  const canaux = vue.getUint16(entree.debut + 16);
  const frequenceEntree = u32(entree.debut + 24) / 65536;
  const pcmC = enfant(o, { type: entree.type, debut: entree.debut + 28, fin: entree.fin }, "pcmC");
  if (!pcmC || pcmC.fin - pcmC.debut < 6) return null;
  // pcmC : version et drapeaux, format_flags (bit 0 : petit-boutiste), taille d'un échantillon en bits
  const format: FormatPcm = { canaux, bits: o[pcmC.debut + 5], flottant: entree.type === "fpcm", petitBoutiste: (o[pcmC.debut + 4] & 1) === 1 };
  // en entier, un octet par échantillon serait signé ici (non signé en WAV) : refusé plutôt que mal lu
  if (!formatPcmLisible(format) || (!format.flottant && format.bits === 8)) return null;
  const tailleTrame = (format.bits / 8) * canaux;

  // mdhd : l'échelle de temps de la piste
  const mdhd = enfant(o, mdia, "mdhd");
  let echelle = 0;
  if (mdhd && mdhd.fin - mdhd.debut >= 24) echelle = o[mdhd.debut] === 1 ? u32(mdhd.debut + 20) : u32(mdhd.debut + 12);

  // une table : version et drapeaux, nombre d'entrées, puis les entrées (de `largeur` octets) ; null si elle déborde
  const table = (type: string, largeur: number, decalage = 4): { debut: number; n: number } | null => {
    const b = enfant(o, stbl, type);
    if (!b || b.fin - b.debut < decalage + 4) return null;
    const n = u32(b.debut + decalage);
    const debut = b.debut + decalage + 4;
    return debut + n * largeur <= b.fin ? { debut, n } : null;
  };

  // stsz : taille commune des échantillons (0 : une taille par échantillon, dans la table), nombre d'échantillons
  const stsz = enfant(o, stbl, "stsz");
  if (!stsz || stsz.fin - stsz.debut < 12) return null;
  const tailleCommune = u32(stsz.debut + 4);
  const tailles = tailleCommune ? null : table("stsz", 4, 8);
  const echantillons = u32(stsz.debut + 8);
  if (!tailleCommune && !tailles) return null;

  // stco (32 bits) ou co64 : la position de chaque morceau ; stsc : combien d'échantillons dans chaque morceau
  const stco = table("stco", 4);
  const co64 = stco ? null : table("co64", 8);
  const stsc = table("stsc", 12);
  if ((!stco && !co64) || !stsc || !stsc.n) return null;
  const morceaux = stco?.n ?? co64!.n;
  const position = (k: number) => (stco ? u32(stco.debut + 4 * k) : Number(vue.getBigUint64(co64!.debut + 8 * k)));

  const plages: Plage[] = [];
  let reste = echantillons;
  let s = 0; // échantillon courant (pour la table des tailles)
  let regle = 0; // entrée de stsc qui vaut pour ce morceau
  let octetsTotal = 0;
  for (let k = 0; k < morceaux && reste > 0; k++) {
    // les entrées de stsc commencent au morceau first_chunk (compté depuis 1)
    while (regle + 1 < stsc.n && u32(stsc.debut + 12 * (regle + 1)) - 1 <= k) regle++;
    const n = Math.min(u32(stsc.debut + 12 * regle + 4), reste);
    let octets = 0;
    if (tailleCommune) octets = n * tailleCommune;
    else for (let i = 0; i < n; i++) octets += u32(tailles!.debut + 4 * (s + i));
    if (octets % tailleTrame) return null;
    if (octets) plages.push({ position: position(k), octets });
    octetsTotal += octets;
    reste -= n;
    s += n;
  }
  const trames = octetsTotal / tailleTrame;
  if (!trames) return null;

  // la durée : celle que dit stts (en unités de l'échelle de temps), sinon le nombre de trames à la fréquence annoncée
  const stts = table("stts", 8);
  let unites = 0;
  for (let i = 0; stts && i < stts.n; i++) unites += u32(stts.debut + 8 * i) * u32(stts.debut + 8 * i + 4);
  const duree = echelle && unites ? unites / echelle : frequenceEntree ? trames / frequenceEntree : 0;
  if (!duree) return null;

  return { format, trames, duree, plages };
}

/** La piste son en PCM d'un fichier MP4 ouvert ; null s'il n'en a pas (ou si ce n'est pas un MP4). */
export async function lirePistePcm(fichier: FileHandle): Promise<PistePcm | null> {
  const { size } = await fichier.stat();
  const entete = Buffer.alloc(16);
  for (let p = 0; p + 8 <= size; ) {
    const { bytesRead } = await fichier.read(entete, 0, 16, p);
    if (bytesRead < 8) return null;
    let taille = entete.readUInt32BE(0);
    const type = entete.toString("latin1", 4, 8);
    let longueur = 8;
    if (taille === 1) {
      if (bytesRead < 16) return null;
      taille = Number(entete.readBigUInt64BE(8));
      longueur = 16;
    } else if (taille === 0) {
      taille = size - p;
    }
    if (taille < longueur || p + taille > size) return null;
    if (type === "moov") {
      if (taille - longueur > MOOV_MAX) return null;
      const moov = Buffer.alloc(taille - longueur);
      const lu = await fichier.read(moov, 0, moov.length, p + longueur);
      return lu.bytesRead === moov.length ? pistePcmDeMoov(moov) : null;
    }
    // un fichier qui ne commence pas par une boîte connue n'est pas un MP4
    if (p === 0 && type !== "ftyp") return null;
    p += taille;
  }
  return null;
}

/** Le son de ce MP4 est-il en PCM (Logic Pro 12, par exemple) ? Faux s'il est en AAC, ou illisible. */
export async function sonEnPcm(chemin: string): Promise<boolean> {
  const fichier = await fs.promises.open(chemin, "r").catch(() => null);
  if (!fichier) return false;
  try {
    return (await lirePistePcm(fichier).catch(() => null)) !== null;
  } finally {
    await fichier.close();
  }
}
