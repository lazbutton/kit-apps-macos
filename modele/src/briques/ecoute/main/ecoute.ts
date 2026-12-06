/**
 * Pré-écouter des fichiers audio : leur forme d'onde (crêtes, gardées en cache sur disque) et leur
 * conversion en WAV quand Chromium ne les lit pas (AIFF, CAF, Apple Lossless). Le décodage passe par
 * afconvert, fourni avec macOS, lancé sans shell (brique outils-externes) ; le son PCM d'un MP4, qu'il ne lit
 * pas, est lu directement (mp4.ts). Les conversions sont arrêtées quand plus personne n'en attend le
 * résultat, et gardées dans une place bornée (les moins récemment écoutées effacées). Sans Electron :
 * testé par vitest.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { executer } from "@briques/outils-externes/main/processus";
import { ErreurApp, erreurAnnulation } from "@principal/erreurs";
import { ecrireJson, lireJson } from "@principal/stockage";
import { formatAudio } from "../commun/formats";
import type { FormeOnde } from "../commun/types";
import { lirePistePcm } from "./mp4";
import { Cretes, picsDepuisWav } from "./pcm";
import { creerTemporaire, nettoyerRestes } from "./temporaires";

/** Décodeur audio de macOS (Core Audio) : lit WAV, AIFF, CAF, MP3, AAC, Apple Lossless, FLAC… */
export const AFCONVERT = "/usr/bin/afconvert";

/** Place gardée par défaut pour les conversions (octets) : au-delà, les moins récemment écoutées sont effacées. */
export const PLACE_CONVERSIONS = 1024 ** 3;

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

/** Décode `entree` en WAV dans `sortie` ; en cas d'échec ou d'abandon (`signal`), rien de partiel ne reste. */
async function convertir(entree: string, sortie: string, format: string[], signal?: AbortSignal): Promise<void> {
  try {
    const res = await executer(AFCONVERT, { args: ["-f", "WAVE", ...format, entree, sortie], delaiMs: 120_000, signal });
    if (res.code !== 0) {
      const detail = res.erreurs.trim().split("\n").pop() ?? "";
      throw new ErreurApp(`macOS ne sait pas lire « ${path.basename(entree)} »${detail ? ` (${detail})` : ""}.`, "FORMAT");
    }
  } catch (e) {
    await fs.promises.rm(sortie, { force: true });
    if (e instanceof ErreurApp && e.code === "OUTIL_ABSENT") throw new ErreurApp("afconvert est introuvable : il est fourni avec macOS (/usr/bin/afconvert).", "OUTIL_ABSENT");
    throw e;
  }
}

/** Un fichier converti pour l'écoute, ou en train de l'être. */
interface Conversion {
  chemin: string;
  sortie: string;
  promesse: Promise<string>;
  arret: AbortController;
  /** Taille du fichier converti ; null tant que la conversion n'est pas finie. */
  taille: number | null;
  /** Demandes qui attendent la fin de la conversion. */
  attentes: number;
}

export interface OptionsEcoute {
  /** Dossier des formes d'onde calculées (dans ctx.donnees) ; null : rien sur disque (capture, tests). */
  cache: string | null;
  /** Début du nom des dossiers temporaires (conversions) : propre à l'app, « mon-app-ecoute- ». */
  prefixe: string;
  /**
   * Place maximale des conversions gardées, en octets (défaut PLACE_CONVERSIONS : 1 Go) ; au-delà, les moins
   * récemment écoutées sont effacées (jamais celle qu'on vient de convertir, même plus grande).
   */
  placeConversions?: number;
}

/**
 * Formes d'onde (gardées en mémoire et sur disque, selon le fichier, sa taille et sa date) et fichiers
 * convertis pour l'écoute (dans un dossier temporaire, effacé à la fermeture ou au lancement suivant).
 */
export class Ecoute {
  private readonly formes = new Map<string, Promise<FormeOnde>>();
  /** De la moins récemment demandée à la plus récente : l'effacement commence par le début. */
  private readonly conversions = new Map<string, Conversion>();
  private readonly limite = limiteur(2);
  // l'écoute n'attend pas les formes d'onde d'une liste qu'on parcourt
  private readonly limiteEcoute = limiteur(2);
  /** Demandes du lecteur (source) en cours : une seule écoute à la fois. */
  private readonly demandes = new Set<{ chemin: string; arret: AbortController }>();
  private numero = 0;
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

  /**
   * Fichier que Chromium sait lire : l'original, ou sa conversion en WAV (`forcer` : même un format réputé
   * lisible). `signal` : la demande est abandonnée (AbortError) ; si plus personne n'attend la conversion,
   * elle s'arrête et son fichier partiel est effacé.
   */
  async lisible(chemin: string, forcer = false, signal?: AbortSignal): Promise<string> {
    if (!forcer && formatAudio(chemin)?.natif) return chemin;
    const cle = await this.cle(chemin);
    if (signal?.aborted) throw erreurAnnulation();
    let c = this.conversions.get(cle);
    // effacée entre-temps (macOS vide son dossier temporaire des fichiers anciens) : refaite
    if (c && c.taille !== null && !fs.existsSync(c.sortie)) c = undefined;
    c ??= this.convertirPourEcoute(chemin, cle);
    // la plus récemment demandée passe en dernier
    this.conversions.delete(cle);
    this.conversions.set(cle, c);
    return this.attendre(c, signal);
  }

  private convertirPourEcoute(chemin: string, cle: string): Conversion {
    const arret = new AbortController();
    // un nom par conversion : celle qu'on abandonne efface son fichier sans toucher à la suivante
    const sortie = path.join(this.dossierTemporaire(), `${cle}-${++this.numero}.wav`);
    const promesse = this.limiteEcoute(() => convertir(chemin, sortie, ["-d", "LEI16"], arret.signal)).then(async () => {
      // abandonnée juste après la fin d'afconvert
      if (arret.signal.aborted) {
        await fs.promises.rm(sortie, { force: true });
        throw erreurAnnulation();
      }
      c.taille = (await fs.promises.stat(sortie)).size;
      await this.borner(c);
      return sortie;
    });
    const c: Conversion = { chemin, sortie, promesse, arret, taille: null, attentes: 0 };
    promesse.catch(() => {
      if (this.conversions.get(cle) === c) this.conversions.delete(cle);
    });
    return c;
  }

  /** Attend une conversion ; la dernière demande abandonnée l'arrête. */
  private attendre(c: Conversion, signal?: AbortSignal): Promise<string> {
    if (c.taille !== null) return c.promesse;
    c.attentes++;
    return new Promise<string>((ok, echec) => {
      let fini = false;
      const finir = () => {
        if (fini) return false;
        fini = true;
        c.attentes--;
        signal?.removeEventListener("abort", abandon);
        return true;
      };
      const abandon = () => {
        if (!finir()) return;
        echec(erreurAnnulation());
        if (c.attentes === 0) this.abandonner(c);
      };
      if (signal?.aborted) return abandon();
      signal?.addEventListener("abort", abandon, { once: true });
      c.promesse.then(
        (sortie) => finir() && ok(sortie),
        (e: unknown) => finir() && echec(e),
      );
    });
  }

  /** Arrête une conversion en cours (convertir() efface alors son fichier partiel). */
  private abandonner(c: Conversion): void {
    if (c.taille !== null) return;
    c.arret.abort();
    for (const [cle, x] of this.conversions) if (x === c) this.conversions.delete(cle);
  }

  /** Efface les conversions les moins récemment demandées tant que la place est dépassée (jamais `garder`). */
  private async borner(garder: Conversion): Promise<void> {
    const max = this.o.placeConversions ?? PLACE_CONVERSIONS;
    let total = 0;
    for (const c of this.conversions.values()) total += c.taille ?? 0;
    const effacees: string[] = [];
    for (const [cle, c] of this.conversions) {
      if (total <= max) break;
      if (c === garder || c.taille === null) continue;
      this.conversions.delete(cle);
      total -= c.taille;
      effacees.push(c.sortie);
    }
    await Promise.all(effacees.map((f) => fs.promises.rm(f, { force: true }).catch(() => undefined)));
  }

  /**
   * Pour la brique apercus : le fichier à servir à la place d'un fichier audio (sa conversion si Chromium ne
   * le lit pas, ou si l'interface la demande avec ?convertir) ; les autres fichiers sont servis tels quels.
   * Une seule écoute à la fois : quand le lecteur demande un autre fichier audio, il ne veut plus des
   * précédents, et leurs conversions en cours s'arrêtent (Electron 45 n'abandonne pas `signal` quand la
   * balise <audio> change de source ; il sert aussi, s'il l'est un jour).
   *   brancherApercus({ connu, source: ecoute.source })
   */
  readonly source = (chemin: string, adresse: URL, signal?: AbortSignal): string | Promise<string> => {
    const format = formatAudio(chemin);
    if (!format) return chemin;
    for (const d of this.demandes) if (d.chemin !== chemin) d.arret.abort();
    const forcer = adresse.searchParams.has("convertir");
    if (!forcer && format.natif) return chemin;
    const d = { chemin, arret: new AbortController() };
    this.demandes.add(d);
    return this.lisible(chemin, forcer, signal ? AbortSignal.any([signal, d.arret.signal]) : d.arret.signal).finally(() => this.demandes.delete(d));
  };

  /** Efface les conversions laissées par un arrêt brutal (au lancement) ; rend leur nombre. */
  nettoyerRestes(): Promise<number> {
    return nettoyerRestes([this.o.prefixe]);
  }

  /** Arrête les conversions en cours et efface les fichiers convertis (à la fermeture : crochet fermer de creerApp). */
  async nettoyer(): Promise<void> {
    for (const c of this.conversions.values()) c.arret.abort();
    this.conversions.clear();
    if (this.temporaire) await fs.promises.rm(this.temporaire, { recursive: true, force: true });
    this.temporaire = null;
  }
}
