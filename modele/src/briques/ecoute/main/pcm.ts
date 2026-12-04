/**
 * Les crêtes d'échantillons PCM (ce que dessine la forme d'onde), quelle que soit leur source : un WAV
 * converti par afconvert, ou le son PCM d'un MP4 lu directement (mp4.ts). Sans Electron : testé par vitest.
 */
import { ErreurApp } from "@principal/erreurs";
import type { FormeOnde } from "../commun/types";

/**
 * Échantillons PCM entrelacés, canal après canal dans chaque trame : ce qu'il faut savoir pour les lire.
 * En 8 bits, les échantillons sont non signés (comme en WAV).
 */
export interface FormatPcm {
  canaux: number;
  /** 8, 16, 24 ou 32 en entier ; 32 ou 64 en flottant. */
  bits: number;
  flottant: boolean;
  petitBoutiste: boolean;
}

/** Le format est-il de ceux que Cretes sait lire ? */
export function formatPcmLisible(f: FormatPcm): boolean {
  return f.canaux > 0 && (f.flottant ? f.bits === 32 || f.bits === 64 : [8, 16, 24, 32].includes(f.bits));
}

/** Lecteur de la valeur absolue (de 0 à 1) d'un échantillon, à la position p d'un tampon. */
function lecteur(f: FormatPcm, octets: Uint8Array): (p: number) => number {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const pb = f.petitBoutiste;
  if (f.flottant) return f.bits === 64 ? (p) => Math.abs(vue.getFloat64(p, pb)) : (p) => Math.abs(vue.getFloat32(p, pb));
  switch (f.bits) {
    case 8:
      return (p) => Math.abs(octets[p] - 128) / 128;
    case 16:
      return (p) => Math.abs(vue.getInt16(p, pb)) / 32768;
    case 24:
      return (p) => {
        const v = pb ? octets[p] | (octets[p + 1] << 8) | (octets[p + 2] << 16) : octets[p + 2] | (octets[p + 1] << 8) | (octets[p] << 16);
        return Math.abs(v & 0x800000 ? v - 0x1000000 : v) / 8388608;
      };
    default:
      return (p) => Math.abs(vue.getInt32(p, pb)) / 2147483648;
  }
}

/**
 * Crêtes d'une suite de `trames` trames PCM reçue par morceaux, dans l'ordre : `colonnes` valeurs de 0 à 1
 * (crête de tous les canaux sur chaque tranche), jamais plus que de trames.
 */
export class Cretes {
  private readonly n: number;
  private readonly octetsEchantillon: number;
  readonly tailleTrame: number;
  private readonly valeurs: number[] = [];
  private t = 0;
  /** Première trame de la colonne suivante. */
  private fin: number;
  private max = 0;

  constructor(
    private readonly f: FormatPcm,
    private readonly trames: number,
    colonnes = 1000,
  ) {
    this.n = Math.max(0, Math.min(colonnes, trames));
    this.octetsEchantillon = f.bits / 8;
    this.tailleTrame = this.octetsEchantillon * f.canaux;
    this.fin = this.n ? Math.floor(trames / this.n) : 0;
  }

  /** Ajoute les trames entières de `octets[debut, debut + longueur)`. */
  ajouter(octets: Uint8Array, debut = 0, longueur = octets.length - debut): void {
    const lire = lecteur(this.f, octets);
    const trames = Math.floor(Math.min(longueur, octets.length - debut) / this.tailleTrame);
    for (let k = 0; k < trames && this.valeurs.length < this.n; k++) {
      const base = debut + k * this.tailleTrame;
      for (let c = 0; c < this.f.canaux; c++) {
        const v = lire(base + c * this.octetsEchantillon);
        if (v > this.max) this.max = v;
      }
      if (++this.t >= this.fin) this.fermerColonne();
    }
  }

  private fermerColonne(): void {
    this.valeurs.push(Math.round(Math.min(1, this.max) * 1000) / 1000);
    this.max = 0;
    this.fin = Math.floor(((this.valeurs.length + 1) * this.trames) / this.n);
  }

  /** Les crêtes ; celles des trames qui ont manqué (fichier tronqué) valent 0. */
  pics(): number[] {
    while (this.valeurs.length < this.n) this.fermerColonne();
    return this.valeurs;
  }
}

/**
 * Crêtes d'un fichier WAV PCM (entier 8 à 32 bits ou flottant 32 bits, n canaux) : `colonnes` valeurs
 * de 0 à 1 (crête de tous les canaux sur chaque tranche), et la durée en secondes.
 */
export function picsDepuisWav(octets: Uint8Array, colonnes = 1000): FormeOnde {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const quatre = (p: number) => String.fromCharCode(octets[p], octets[p + 1], octets[p + 2], octets[p + 3]);
  if (octets.length < 12 || quatre(0) !== "RIFF" || quatre(8) !== "WAVE") throw new ErreurApp("Fichier WAV illisible.", "FORMAT");

  let format = 0;
  let canaux = 0;
  let frequence = 0;
  let bits = 0;
  let debut = -1;
  let taille = 0;
  for (let p = 12; p + 8 <= octets.length; ) {
    const id = quatre(p);
    const longueur = vue.getUint32(p + 4, true);
    if (id === "fmt ") {
      format = vue.getUint16(p + 8, true);
      canaux = vue.getUint16(p + 10, true);
      frequence = vue.getUint32(p + 12, true);
      bits = vue.getUint16(p + 22, true);
      // WAVE_FORMAT_EXTENSIBLE : le vrai format est dans le sous-format
      if (format === 0xfffe && longueur >= 26) format = vue.getUint16(p + 32, true);
    } else if (id === "data") {
      debut = p + 8;
      taille = Math.min(longueur, octets.length - debut);
      break;
    }
    p += 8 + longueur + (longueur % 2);
  }
  const pcm: FormatPcm = { canaux, bits, flottant: format === 3, petitBoutiste: true };
  if (debut < 0 || !frequence || !(format === 1 || (format === 3 && bits === 32)) || !formatPcmLisible(pcm)) {
    throw new ErreurApp("Fichier WAV dans un format non pris en charge.", "FORMAT");
  }

  const tailleTrame = (bits / 8) * canaux;
  const trames = Math.floor(taille / tailleTrame);
  const cretes = new Cretes(pcm, trames, colonnes);
  cretes.ajouter(octets, debut, trames * tailleTrame);
  return { duree: trames / frequence, pics: cretes.pics() };
}
