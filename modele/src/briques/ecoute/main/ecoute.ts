/**
 * Pré-écouter des fichiers audio : leur forme d'onde (crêtes, gardées en cache sur disque) et leur
 * conversion en WAV quand Chromium ne les lit pas (AIFF, CAF, Apple Lossless). Le décodage passe par
 * afconvert, fourni avec macOS, lancé sans shell (brique outils-externes) ; le son PCM d'un MP4, qu'il ne lit
 * pas, est lu directement (mp4.ts). Sans Electron : testé par vitest.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { executer } from "@briques/outils-externes/main/processus";
import { ErreurApp } from "@principal/erreurs";
import { ecrireJson, lireJson } from "@principal/stockage";
import type { FormeOnde } from "../commun/types";
import { formatAudio } from "./formats";
import { lirePistePcm } from "./mp4";
import { Cretes, picsDepuisWav } from "./pcm";
import { creerTemporaire, nettoyerRestes } from "./temporaires";

/** Décodeur audio de macOS (Core Audio) : lit WAV, AIFF, CAF, MP3, AAC, Apple Lossless, FLAC… */
export const AFCONVERT = "/usr/bin/afconvert";

/** Lecture d'un fichier par tranches de 4 Mo au plus (des trames entières). */
const TRANCHE = 4 * 1024 * 1024;

/**
 * Crêtes du son PCM d'un MP4 (que Core Audio ne lit pas), lu directement dans le fichier ; null s'il n'a
 * pas de piste son en PCM (AAC : afconvert s'en charge).
 */
export async function picsDepuisMp4(chemin: string, colonnes = 1000): Promise<FormeOnde | null> {
  const fichier = await fs.promises.open(chemin, "r");
  try {
    const piste = await lirePistePcm(fichier);
    if (!piste) return null;
    const cretes = new Cretes(piste.format, piste.trames, colonnes);
    const tranche = Math.max(1, Math.floor(TRANCHE / cretes.tailleTrame)) * cretes.tailleTrame;
    const tampon = Buffer.alloc(Math.min(tranche, piste.plages.reduce((m, p) => Math.max(m, p.octets), 0)));
    lecture: for (const plage of piste.plages) {
      for (let fait = 0; fait < plage.octets; ) {
        const voulu = Math.min(tampon.length, plage.octets - fait);
        const { bytesRead } = await fichier.read(tampon, 0, voulu, plage.position + fait);
        cretes.ajouter(tampon, 0, bytesRead);
        // fichier tronqué : les crêtes qui manquent restent à 0
        if (bytesRead < voulu) break lecture;
        fait += voulu;
      }
    }
    return { duree: piste.duree, pics: cretes.pics() };
  } finally {
    await fichier.close();
  }
}

/** Limite le nombre de décodages simultanés (afconvert est rapide, mais une liste entière peut défiler). */
function limiteur(max: number) {
  let actifs = 0;
  const attente: (() => void)[] = [];
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    if (actifs >= max) await new Promise<void>((r) => attente.push(r));
    actifs++;
    try {
      return await fn();
    } finally {
      actifs--;
      attente.shift()?.();
    }
  };
}

async function convertir(entree: string, sortie: string, format: string[]): Promise<void> {
  if (!fs.existsSync(AFCONVERT)) throw new ErreurApp("afconvert est introuvable : il est fourni avec macOS (/usr/bin/afconvert).", "OUTIL_ABSENT");
  const res = await executer(AFCONVERT, { args: ["-f", "WAVE", ...format, entree, sortie], delaiMs: 120_000 });
  if (res.code !== 0) {
    await fs.promises.rm(sortie, { force: true });
    const detail = res.erreurs.trim().split("\n").pop() ?? "";
    throw new ErreurApp(`macOS ne sait pas lire « ${path.basename(entree)} »${detail ? ` (${detail})` : ""}.`, "FORMAT");
  }
}

export interface OptionsEcoute {
  /** Dossier des formes d'onde calculées (dans ctx.donnees) ; null : rien sur disque (capture, tests). */
  cache: string | null;
  /** Début du nom des dossiers temporaires (conversions) : propre à l'app, « mon-app-ecoute- ». */
  prefixe: string;
}

/**
 * Formes d'onde (gardées en mémoire et sur disque, selon le fichier, sa taille et sa date) et fichiers
 * convertis pour l'écoute (dans un dossier temporaire, effacé à la fermeture ou au lancement suivant).
 */
export class Ecoute {
  private readonly formes = new Map<string, Promise<FormeOnde>>();
  private readonly conversions = new Map<string, Promise<string>>();
  private readonly limite = limiteur(2);
  private temporaire: string | null = null;

  constructor(private readonly o: OptionsEcoute) {}

  private async cle(chemin: string): Promise<string> {
    const s = await fs.promises.stat(chemin);
    return createHash("sha1").update(`${chemin}\0${s.size}\0${Math.round(s.mtimeMs)}`).digest("hex");
  }

  private dossierTemporaire(): string {
    this.temporaire ??= creerTemporaire(this.o.prefixe);
    return this.temporaire;
  }

  /** Forme d'onde d'un fichier audio (1000 crêtes). */
  async forme(chemin: string): Promise<FormeOnde> {
    const cle = await this.cle(chemin);
    let p = this.formes.get(cle);
    if (!p) {
      p = this.calculer(chemin, cle);
      this.formes.set(cle, p);
      p.catch(() => this.formes.delete(cle));
    }
    return p;
  }

  private async calculer(chemin: string, cle: string): Promise<FormeOnde> {
    const fichier = this.o.cache ? path.join(this.o.cache, `${cle}.json`) : null;
    const lu = fichier ? (lireJson(fichier) as FormeOnde | undefined) : undefined;
    if (lu && Array.isArray(lu.pics) && typeof lu.duree === "number") return lu;
    const forme = await this.limite(async () => {
      // un MP4 dont le son est en PCM : lu directement, Core Audio ne le lit pas
      if (formatAudio(chemin)?.mime === "audio/mp4") {
        const pcm = await picsDepuisMp4(chemin).catch(() => null);
        if (pcm) return pcm;
      }
      // mono, 11 kHz : quelques Mo à lire, et des crêtes fidèles à l'œil
      const sortie = path.join(this.dossierTemporaire(), `${cle}-forme.wav`);
      try {
        await convertir(chemin, sortie, ["-d", "LEI16@11025", "-c", "1"]);
        return picsDepuisWav(await fs.promises.readFile(sortie));
      } finally {
        await fs.promises.rm(sortie, { force: true });
      }
    });
    if (fichier) ecrireJson(fichier, forme, 0o644);
    return forme;
  }

  /** Fichier que Chromium sait lire : l'original, ou sa conversion en WAV (`forcer` : même un format réputé lisible). */
  async lisible(chemin: string, forcer = false): Promise<string> {
    if (!forcer && formatAudio(chemin)?.natif) return chemin;
    const cle = await this.cle(chemin);
    let p = this.conversions.get(cle);
    if (!p) {
      const sortie = path.join(this.dossierTemporaire(), `${cle}.wav`);
      p = this.limite(() => convertir(chemin, sortie, ["-d", "LEI16"])).then(() => sortie);
      this.conversions.set(cle, p);
      p.catch(() => this.conversions.delete(cle));
    }
    return p;
  }

  /**
   * Pour la brique apercus : le fichier à servir à la place d'un fichier audio (sa conversion si Chromium ne
   * le lit pas, ou si l'interface la demande avec ?convertir) ; les autres fichiers sont servis tels quels.
   *   brancherApercus({ connu, source: ecoute.source })
   */
  readonly source = (chemin: string, adresse: URL): string | Promise<string> =>
    formatAudio(chemin) ? this.lisible(chemin, adresse.searchParams.has("convertir")) : chemin;

  /** Efface les conversions laissées par un arrêt brutal (au lancement) ; rend leur nombre. */
  nettoyerRestes(): Promise<number> {
    return nettoyerRestes([this.o.prefixe]);
  }

  /** Efface les fichiers convertis (à la fermeture : crochet fermer de creerApp). */
  async nettoyer(): Promise<void> {
    if (this.temporaire) await fs.promises.rm(this.temporaire, { recursive: true, force: true });
    this.temporaire = null;
    this.conversions.clear();
  }
}
