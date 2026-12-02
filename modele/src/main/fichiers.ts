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
import { taille } from "@commun/format";
import type { ReglagesSortie } from "@commun/reglages";
import type { Refus } from "@commun/types";
import { ErreurTravail } from "./erreurs";
import { ecrireJson, lireJson } from "./stockage";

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

const existe = (chemin: string) => fs.existsSync(chemin);

export type PolitiqueConflit = ReglagesSortie["conflit"];

export class ErreurConflit extends ErreurTravail {
  constructor(chemin: string) {
    super(`« ${path.basename(chemin)} » existe déjà (réglage : ne pas traiter le fichier).`, "EXISTE");
    this.name = "ErreurConflit";
  }
}

/** Une sortie en cours d'écriture : un temporaire caché, renommé par finaliser(), supprimé par abandonner(). */
export interface EcritureSortie {
  temporaire: string;
  finaliser(): Promise<string>;
  abandonner(): Promise<void>;
}

/**
 * Ce que le traitement utilise pour écrire ses sorties. Implémenté par Sorties (même processus) et par
 * le processus de traitement isolé (src/main/travailleurs/coeur.ts), qui délègue la réservation au principal.
 */
export interface SortiesTraitement {
  /** Réserve un chemin libre pour « dossier/base + extension » selon la politique de conflit. */
  reserver(dossier: string, base: string, extension: string, politique: PolitiqueConflit): Promise<string>;
  /** Prépare l'écriture : vérifie l'espace disque (si la taille est estimée) et donne un temporaire caché. */
  preparer(chemin: string, options?: { tailleEstimee?: number }): Promise<EcritureSortie>;
}

const MARGE_ESPACE = 50_000_000;

/** Lève une erreur claire s'il manque de la place pour écrire `octets` dans `dossier`. */
export async function verifierEspace(dossier: string, octets: number): Promise<void> {
  if (!(octets > 0)) return;
  let libre: number;
  try {
    const s = await fsp.statfs(dossier);
    libre = s.bavail * s.bsize;
  } catch {
    return; // système de fichiers qui ne renseigne pas l'espace libre : on tente quand même
  }
  if (libre < octets + MARGE_ESPACE) {
    throw new ErreurTravail(
      `Espace insuffisant pour écrire dans « ${path.basename(dossier)} » : ${taille(libre)} libres, ${taille(octets)} nécessaires.`,
      "ESPACE",
    );
  }
}

/** Chemin temporaire caché d'une sortie, dans le même dossier ; il garde l'extension finale (ffmpeg devine le format). */
export function cheminTemporaire(chemin: string): string {
  const extension = path.extname(chemin);
  return path.join(path.dirname(chemin), `.${path.basename(chemin, extension)}.partiel-${randomBytes(4).toString("hex")}${extension}`);
}

export const estTemporaire = (chemin: string): boolean => /^\..*\.partiel-[0-9a-f]{8}(\.[^.]+)?$/.test(path.basename(chemin));

/**
 * Registre des sorties (processus principal) : noms réservés par les travaux en cours (deux travaux
 * parallèles ne prennent jamais le même nom), chemins produits par l'app (ignorés par la surveillance) et
 * temporaires en cours d'écriture, notés sur disque pour être supprimés après un arrêt brutal.
 */
export class Sorties implements SortiesTraitement {
  private reserves = new Set<string>();
  private produits = new Set<string>();
  private temporaires = new Set<string>();
  private minuterie: NodeJS.Timeout | undefined;

  /** `fichier` : où noter les temporaires en cours (userData/temporaires.json) ; rien n'est noté sans lui. */
  constructor(private fichier?: string) {}

  reserverSync(dossier: string, base: string, extension: string, politique: PolitiqueConflit): string {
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

  async reserver(dossier: string, base: string, extension: string, politique: PolitiqueConflit): Promise<string> {
    return this.reserverSync(dossier, base, extension, politique);
  }

  /** Libère une réservation ; `produit: false` quand rien n'a été écrit (le chemin n'est plus une sortie de l'app). */
  liberer(chemin: string, produit = true): void {
    this.reserves.delete(chemin);
    if (!produit) this.produits.delete(chemin);
  }

  /** Vrai pour un chemin produit par l'app ou un fichier temporaire d'écriture. */
  estProduit(chemin: string): boolean {
    return this.produits.has(chemin) || estTemporaire(chemin);
  }

  /** À appeler avant de créer le temporaire : il est noté sur disque tout de suite. */
  noterTemporaire(chemin: string): void {
    this.temporaires.add(chemin);
    this.enregistrer(true);
  }

  oublierTemporaire(chemin: string): void {
    if (this.temporaires.delete(chemin)) this.enregistrer();
  }

  /** Supprime des temporaires (travail arrêté brutalement) et les oublie. */
  async supprimerTemporaires(chemins: Iterable<string>): Promise<void> {
    for (const c of [...chemins]) {
      await fsp.rm(c, { force: true }).catch(() => {});
      this.temporaires.delete(c);
    }
    this.enregistrer();
  }

  /** Au démarrage, avant tout travail : supprime les temporaires laissés par un arrêt brutal. Renvoie leur nombre. */
  nettoyerOrphelins(): number {
    if (!this.fichier) return 0;
    const brut = lireJson(this.fichier);
    const chemins = Array.isArray(brut) ? brut.filter((c): c is string => typeof c === "string" && estTemporaire(c)) : [];
    let n = 0;
    for (const c of chemins) {
      try {
        if (existe(c)) {
          fs.rmSync(c, { force: true });
          n++;
        }
      } catch {
        // volume absent : le fichier sera ignoré (caché, nom de temporaire)
      }
    }
    this.temporaires.clear();
    if (chemins.length) this.enregistrer(true);
    return n;
  }

  /** Écrit le registre des temporaires : tout de suite avec `immediat`, sinon au plus une fois par seconde. */
  enregistrer(immediat = false): void {
    const f = this.fichier;
    if (!f) return;
    if (!immediat) {
      this.minuterie ??= setTimeout(() => this.enregistrer(true), 1000);
      return;
    }
    clearTimeout(this.minuterie);
    this.minuterie = undefined;
    ecrireJson(f, [...this.temporaires]);
  }

  async preparer(chemin: string, options: { tailleEstimee?: number } = {}): Promise<EcritureSortie> {
    const dossier = path.dirname(chemin);
    await fsp.mkdir(dossier, { recursive: true });
    if (options.tailleEstimee) await verifierEspace(dossier, options.tailleEstimee);
    const temporaire = cheminTemporaire(chemin);
    this.noterTemporaire(temporaire);
    return {
      temporaire,
      finaliser: async () => {
        await fsp.rename(temporaire, chemin);
        this.oublierTemporaire(temporaire);
        this.liberer(chemin);
        return chemin;
      },
      abandonner: async () => {
        await fsp.rm(temporaire, { force: true });
        this.oublierTemporaire(temporaire);
        this.liberer(chemin, false);
      },
    };
  }
}
