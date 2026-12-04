/**
 * Fichiers d'entrée et de sortie.
 *  - developper() : transforme des fichiers et dossiers déposés en liste de fichiers acceptés (+ refus motivés).
 *  - cheminDeSortie() : dossier et nom d'une sortie selon les réglages (modèle {nom}_{etiquette}…).
 *  - Sorties : réservation d'un nom libre (suffixe -2, jamais d'écrasement silencieux, jamais le nom d'une
 *    source), écriture dans un fichier temporaire caché puis mise en place sans écraser (placerSortie) ;
 *    la surveillance ignore tout ce que l'app produit.
 * La source n'est jamais modifiée.
 */
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { taille } from "@commun/format";
import { nettoyerNom, nomDeSortie, type ContexteNom } from "../commun/nommage";
import type { ReglagesSortie } from "../commun/reglages";
import type { Refus } from "../commun/types";
import { ErreurApp } from "@principal/erreurs";
import { ecrireJson, lireJson } from "@principal/stockage";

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

// La logique de nommage est partagée avec l'interface (exemple de nom, destination) : voir ../commun/nommage.ts.
export { nettoyerNom, nomDeSortie, type ContexteNom };

/** Dossier des sorties d'une entrée selon les réglages. */
export function dossierDeSortie(entree: string, sortie: ReglagesSortie): string {
  const dossierSource = path.dirname(entree);
  if (sortie.emplacement === "sous-dossier") return path.join(dossierSource, nettoyerNom(sortie.sousDossier));
  if (sortie.emplacement === "dossier" && sortie.dossier) return sortie.dossier;
  return dossierSource;
}

// ------------------------------------------------------------------ réservation et écriture atomique

const existe = (chemin: string) => fs.existsSync(chemin);

/** Clé de comparaison de deux chemins : APFS (comme HFS+) ignore la casse et la forme Unicode des noms. */
const cle = (chemin: string) => path.normalize(chemin).normalize("NFC").toLowerCase();

/** Clés des sources d'un travail : leur chemin tel quel et, si elles existent, leur chemin réel (liens résolus). */
function clesDesSources(sources: readonly string[]): Set<string> {
  const cles = new Set<string>();
  for (const s of sources) {
    cles.add(cle(s));
    try {
      cles.add(cle(fs.realpathSync.native(s)));
    } catch {
      // source absente : son chemin suffit
    }
  }
  return cles;
}

/** Vrai si `chemin` désigne l'une des sources (même nom à la casse près, ou même fichier par un lien). */
function designeUneSource(chemin: string, sources: Set<string>): boolean {
  if (!sources.size) return false;
  if (sources.has(cle(chemin))) return true;
  try {
    return sources.has(cle(fs.realpathSync.native(chemin)));
  } catch {
    return false; // n'existe pas : ne peut pas être une source existante
  }
}

export type PolitiqueConflit = ReglagesSortie["conflit"];

export class ErreurConflit extends ErreurApp {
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
 * le processus de traitement isolé (brique processus-isoles, main/coeur.ts), qui délègue la réservation au principal.
 */
export interface SortiesTraitement {
  /**
   * Réserve un chemin libre pour « dossier/base + extension » selon la politique de conflit. `sources` : les
   * fichiers d'entrée du travail, jamais rendus (en « remplacer », ErreurApp `SOURCE`).
   */
  reserver(dossier: string, base: string, extension: string, politique: PolitiqueConflit, sources?: readonly string[]): Promise<string>;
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
    throw new ErreurApp(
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

/** Erreurs de link() quand le système de fichiers ne connaît pas les liens physiques (exFAT, certains partages…). */
const SANS_LIEN = new Set(["EPERM", "ENOTSUP", "EOPNOTSUPP", "ENOSYS", "EXDEV", "EINVAL"]);

/** Met `temporaire` sous le nom `chemin` sans jamais écraser : false si le nom est déjà pris. */
async function placerSansEcraser(temporaire: string, chemin: string): Promise<boolean> {
  try {
    await fsp.link(temporaire, chemin); // atomique : échoue (EEXIST) si le nom est pris
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "EEXIST") return false;
    if (!code || !SANS_LIEN.has(code)) throw e;
    // pas de lien physique possible : vérifier puis renommer, au mieux
    if (await fsp.lstat(chemin).then(() => true, () => false)) return false;
    await fsp.rename(temporaire, chemin);
    return true;
  }
  await fsp.unlink(temporaire).catch(() => {}); // le contenu est en place : un temporaire resté ici est caché
  return true;
}

/**
 * Donne à une sortie terminée (`temporaire`) son nom final et renvoie le chemin obtenu. Hors « remplacer »,
 * n'écrase jamais un fichier apparu depuis la réservation (autre app, autre instance) : en « suffixe »,
 * `autreNom(pris)` réserve le suffixe libre suivant (et libère `pris`) ; en « ignorer », ErreurConflit.
 * Partagée par Sorties et par le processus de traitement isolé (brique processus-isoles).
 */
export async function placerSortie(
  temporaire: string,
  chemin: string,
  politique: PolitiqueConflit,
  autreNom: (pris: string) => Promise<string>,
): Promise<string> {
  if (politique === "remplacer") {
    await fsp.rename(temporaire, chemin);
    return chemin;
  }
  for (let essai = 1; ; essai++) {
    if (await placerSansEcraser(temporaire, chemin)) return chemin;
    if (politique === "ignorer" || essai >= 100) throw new ErreurConflit(chemin);
    chemin = await autreNom(chemin);
  }
}

interface Reservation {
  dossier: string;
  base: string;
  extension: string;
  politique: PolitiqueConflit;
  sources: readonly string[];
}

/**
 * Registre des sorties (processus principal) : noms réservés par les travaux en cours (deux travaux
 * parallèles ne prennent jamais le même nom), chemins produits par l'app (ignorés par la surveillance) et
 * temporaires en cours d'écriture, notés sur disque pour être supprimés après un arrêt brutal.
 */
export class Sorties implements SortiesTraitement {
  /** Par clé de chemin (casse et forme Unicode ignorées, comme APFS) : de quoi trouver un autre nom à finaliser(). */
  private reserves = new Map<string, Reservation>();
  /** Clés des chemins produits par l'app. */
  private produits = new Set<string>();
  private temporaires = new Set<string>();
  private minuterie: NodeJS.Timeout | undefined;

  /** `fichier` : où noter les temporaires en cours (userData/temporaires.json) ; rien n'est noté sans lui. */
  constructor(private fichier?: string) {}

  reserverSync(dossier: string, base: string, extension: string, politique: PolitiqueConflit, sources: readonly string[] = []): string {
    const candidat = (i: number) => path.join(dossier, `${base}${i > 1 ? `-${i}` : ""}${extension}`);
    const interdits = clesDesSources(sources);
    const estSource = (c: string) => designeUneSource(c, interdits);
    const reserve = (c: string) => this.reserves.has(cle(c));
    const pris = (c: string) => existe(c) || reserve(c) || estSource(c);
    let chemin = candidat(1);
    // Un fichier de l'utilisateur ne se modifie jamais en place : la sortie ne remplace pas sa source.
    if (politique === "remplacer" && estSource(chemin)) {
      throw new ErreurApp(
        `La sortie remplacerait le fichier source « ${path.basename(chemin)} » : changez le modèle de nom ou l'emplacement des sorties.`,
        "SOURCE",
      );
    }
    if (politique === "ignorer" && pris(chemin)) throw new ErreurConflit(chemin);
    if (politique === "suffixe" || reserve(chemin)) {
      for (let i = 2; pris(chemin); i++) chemin = candidat(i);
    }
    this.reserves.set(cle(chemin), { dossier, base, extension, politique, sources: [...sources] });
    this.produits.add(cle(chemin));
    return chemin;
  }

  async reserver(dossier: string, base: string, extension: string, politique: PolitiqueConflit, sources?: readonly string[]): Promise<string> {
    return this.reserverSync(dossier, base, extension, politique, sources);
  }

  /** Libère une réservation ; `produit: false` quand rien n'a été écrit (le chemin n'est plus une sortie de l'app). */
  liberer(chemin: string, produit = true): void {
    this.reserves.delete(cle(chemin));
    if (!produit) this.produits.delete(cle(chemin));
  }

  /** Vrai pour un chemin produit par l'app ou un fichier temporaire d'écriture. */
  estProduit(chemin: string): boolean {
    return this.produits.has(cle(chemin)) || estTemporaire(chemin);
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
    // Un chemin non réservé ne connaît pas sa politique : il n'écrase rien (« ignorer »).
    const r = this.reserves.get(cle(chemin));
    let actuel = chemin;
    return {
      temporaire,
      finaliser: async () => {
        const final = await placerSortie(temporaire, actuel, r?.politique ?? "ignorer", async (pris) => {
          if (!r) throw new ErreurConflit(pris);
          actuel = this.reserverSync(r.dossier, r.base, r.extension, "suffixe", r.sources);
          this.liberer(pris, false);
          return actuel;
        });
        this.oublierTemporaire(temporaire);
        this.liberer(final);
        return final;
      },
      abandonner: async () => {
        await fsp.rm(temporaire, { force: true });
        this.oublierTemporaire(temporaire);
        this.liberer(actuel, false);
      },
    };
  }
}
