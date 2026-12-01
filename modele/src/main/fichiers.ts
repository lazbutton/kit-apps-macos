/**
 * Fichiers d'entrée et de sortie.
 *  - developper() : transforme des fichiers et dossiers déposés en liste de fichiers acceptés (+ refus motivés).
 *  - cheminDeSortie() : dossier et nom d'une sortie selon les réglages (modèle {nom}_{etiquette}…).
 *  - Sorties : réservation d'un nom libre (suffixe -2, jamais d'écrasement silencieux), écriture dans un
 *    fichier temporaire caché puis renommage atomique ; la surveillance ignore tout ce que l'app produit.
 * La source n'est jamais modifiée.
 */
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { ReglagesSortie } from "@commun/reglages";
import type { Refus } from "@commun/types";

export const extensionDe = (chemin: string): string => path.extname(chemin).slice(1).toLowerCase();

const estCache = (nom: string) => nom.startsWith(".");

/** Fichier accepté en entrée : non caché, extension autorisée (null = toutes). */
export function estAccepte(chemin: string, extensions: readonly string[] | null): boolean {
  const nom = path.basename(chemin);
  if (estCache(nom)) return false;
  return extensions === null || extensions.includes(extensionDe(chemin));
}

export interface FichierEntree {
  chemin: string;
  taille: number;
}

export interface OptionsDeveloppement {
  extensions: readonly string[] | null;
  /**
   * Fichiers ou dossiers à ignorer (sorties de l'app, sous-dossier de sortie…). `racine` est le dossier
   * déposé quand le chemin a été trouvé en le parcourant ; il est absent pour un chemin choisi explicitement.
   */
  ignorer?: (chemin: string, racine?: string) => boolean;
  max?: number;
}

/** Parcourt fichiers et dossiers (récursivement), dans l'ordre alphabétique, sans doublon. */
export async function developper(chemins: readonly string[], options: OptionsDeveloppement): Promise<{ fichiers: FichierEntree[]; refus: Refus[] }> {
  const { extensions, ignorer = () => false, max = 5000 } = options;
  const fichiers: FichierEntree[] = [];
  const refus: Refus[] = [];
  const vus = new Set<string>();
  const formats = extensions ? extensions.join(", ") : "";

  async function visiter(chemin: string, racine?: string): Promise<void> {
    if (fichiers.length >= max) return;
    const explicite = racine === undefined;
    let stats: fs.Stats;
    try {
      stats = await fsp.stat(chemin);
    } catch {
      if (explicite) refus.push({ chemin, raison: "introuvable" });
      return;
    }
    let reel: string;
    try {
      reel = await fsp.realpath(chemin);
    } catch {
      reel = chemin;
    }
    if (vus.has(reel)) return;
    vus.add(reel);
    if (ignorer(chemin, racine)) {
      if (explicite) refus.push({ chemin, raison: "fichier produit par l'app" });
      return;
    }
    if (stats.isDirectory()) {
      const entrees = (await fsp.readdir(chemin)).filter((n) => !estCache(n)).sort((a, b) => a.localeCompare(b, "fr"));
      const avant = fichiers.length;
      for (const n of entrees) await visiter(path.join(chemin, n), racine ?? chemin);
      if (explicite && fichiers.length === avant) refus.push({ chemin, raison: "aucun fichier accepté dans ce dossier" });
      return;
    }
    if (!stats.isFile()) {
      if (explicite) refus.push({ chemin, raison: "ce n'est pas un fichier" });
      return;
    }
    if (!estAccepte(chemin, extensions)) {
      if (explicite) refus.push({ chemin, raison: estCache(path.basename(chemin)) ? "fichier caché" : `format non pris en charge (${formats})` });
      return;
    }
    fichiers.push({ chemin, taille: stats.size });
  }

  for (const c of chemins) {
    if (typeof c !== "string" || !path.isAbsolute(c)) {
      refus.push({ chemin: String(c), raison: "chemin invalide" });
      continue;
    }
    await visiter(path.normalize(c));
  }
  if (fichiers.length >= max) refus.push({ chemin: "", raison: `plus de ${max} fichiers : seuls les ${max} premiers sont ajoutés` });
  return { fichiers, refus };
}

// ------------------------------------------------------------------ noms de sortie

/** Nom de fichier sûr : sans « / », « : » ni caractères de contrôle, 200 caractères au plus. */
export function nettoyerNom(texte: string): string {
  const propre = texte
    .normalize("NFC")
    .replace(/[/:\u0000-\u001f\u007f]/g, "-")
    .replace(/^[.\s]+|[\s.]+$/g, "")
    .slice(0, 200);
  return propre || "sans-nom";
}

export interface ContexteNom {
  entree: string;
  etiquette: string;
  prereglage: string;
  date?: Date;
  /** Jetons propres au traitement ({cible} → "-23LUFS"). */
  jetons?: Record<string, string>;
}

/** Applique le modèle de nom (« {nom}_{etiquette} ») ; sans extension. */
export function nomDeSortie(modele: string, ctx: ContexteNom): string {
  const d = ctx.date ?? new Date();
  const deux = (n: number) => String(n).padStart(2, "0");
  const jetons: Record<string, string> = {
    nom: path.basename(ctx.entree, path.extname(ctx.entree)),
    etiquette: ctx.etiquette,
    prereglage: ctx.prereglage,
    date: `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`,
    heure: `${deux(d.getHours())}h${deux(d.getMinutes())}`,
    ...ctx.jetons,
  };
  return nettoyerNom(modele.replace(/\{(\w+)\}/g, (tout, cle: string) => jetons[cle] ?? tout));
}

/** Dossier des sorties d'une entrée selon les réglages. */
export function dossierDeSortie(entree: string, sortie: ReglagesSortie): string {
  const dossierSource = path.dirname(entree);
  if (sortie.emplacement === "sous-dossier") return path.join(dossierSource, nettoyerNom(sortie.sousDossier));
  if (sortie.emplacement === "dossier" && sortie.dossier) return sortie.dossier;
  return dossierSource;
}

// ------------------------------------------------------------------ réservation et écriture atomique

export class ErreurConflit extends Error {
  constructor(chemin: string) {
    super(`« ${path.basename(chemin)} » existe déjà (réglage : ne pas traiter le fichier).`);
    this.name = "ErreurConflit";
  }
}

const existe = (chemin: string) => fs.existsSync(chemin);

/**
 * Noms de sortie réservés par les travaux en cours (deux travaux parallèles ne prennent jamais le même
 * nom) et chemins produits par l'app (ignorés par la surveillance).
 */
export class Sorties {
  private reserves = new Set<string>();
  private produits = new Set<string>();

  /** Réserve un chemin libre pour « dossier/base + extension » selon la politique de conflit. */
  reserver(dossier: string, base: string, extension: string, politique: ReglagesSortie["conflit"]): string {
    const candidat = (i: number) => path.join(dossier, `${base}${i > 1 ? `-${i}` : ""}${extension}`);
    let chemin = candidat(1);
    if (politique === "ignorer" && (existe(chemin) || this.reserves.has(chemin))) throw new ErreurConflit(chemin);
    if (politique === "suffixe" || this.reserves.has(chemin)) {
      for (let i = 2; existe(chemin) || this.reserves.has(chemin); i++) chemin = candidat(i);
    }
    this.reserves.add(chemin);
    this.produits.add(chemin);
    return chemin;
  }

  liberer(chemin: string): void {
    this.reserves.delete(chemin);
  }

  /** Vrai pour un chemin produit par l'app ou un fichier temporaire d'écriture. */
  estProduit(chemin: string): boolean {
    return this.produits.has(chemin) || /^\..*\.partiel-[0-9a-f]{8}(\.[^.]+)?$/.test(path.basename(chemin));
  }

  /**
   * Prépare l'écriture d'une sortie : renvoie un chemin temporaire caché dans le même dossier, à
   * renommer avec finaliser() une fois le fichier complet. abandonner() supprime le temporaire.
   * Le temporaire garde l'extension finale (ffmpeg devine le format de sortie d'après elle).
   */
  async preparer(chemin: string): Promise<{ temporaire: string; finaliser: () => Promise<string>; abandonner: () => Promise<void> }> {
    await fsp.mkdir(path.dirname(chemin), { recursive: true });
    const extension = path.extname(chemin);
    const base = path.basename(chemin, extension);
    const temporaire = path.join(path.dirname(chemin), `.${base}.partiel-${randomBytes(4).toString("hex")}${extension}`);
    return {
      temporaire,
      finaliser: async () => {
        await fsp.rename(temporaire, chemin);
        this.liberer(chemin);
        return chemin;
      },
      abandonner: async () => {
        await fsp.rm(temporaire, { force: true });
        this.liberer(chemin);
        this.produits.delete(chemin);
      },
    };
  }
}

/** Vrai si le chemin est (ou est dans) un sous-dossier de sortie nommé « nom ». */
export function dansSousDossier(chemin: string, nom: string): boolean {
  return chemin.split(path.sep).includes(nettoyerNom(nom));
}
