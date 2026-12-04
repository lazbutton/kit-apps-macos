/**
 * Dossier surveillé : tout fichier accepté qui y arrive est confié à la file, sans intervention.
 *  - un fichier en cours de copie ou d'export n'est lu qu'une fois stable (awaitWriteFinish) ; une copie
 *    qui reprend après une pause donne une nouvelle version (taille, date), traitée elle aussi ; une copie
 *    du Finder pas encore finie (date de création au 24/01/1984) est laissée de côté jusqu'à sa fin ;
 *  - les fichiers produits par l'app (et son sous-dossier de sortie) sont ignorés : pas de boucle ;
 *  - chaque version d'un fichier n'est traitée qu'une fois (chemin + taille + date de modification,
 *    mémorisés sur disque) ; elle n'est notée qu'après avoir été confiée à l'app (surFichier), et la
 *    mémoire n'est écrite qu'après `avantEnregistrement` : un arrêt brutal ne perd aucun fichier ;
 *  - volumes réseau (SMB, AFP, NFS…) : le Mac n'y signale pas les changements, ils sont scrutés ;
 *  - dossier disparu (volume déconnecté) : la surveillance attend son retour et reprend seule ;
 *  - au lancement, les fichiers arrivés pendant que l'app était fermée sont traités ; si le volume n'est
 *    pas encore monté (NAS à l'ouverture de session), la surveillance attend qu'il le soit.
 */
import fs from "node:fs";
import path from "node:path";
import { watch, type FSWatcher } from "chokidar";
import type { EtatSurveillance } from "../commun/types";
import { journal, messageErreur } from "@principal/journal";
import { executer } from "@briques/outils-externes/main/processus";
import { ecrireJson, lireJson } from "@principal/stockage";

export interface OptionsMemoire {
  /** Nombre de fichiers retenus (les plus anciens sont oubliés). */
  max?: number;
  /**
   * Appelé juste avant d'écrire la mémoire sur disque : l'app y enregistre ce qu'elle a fait des fichiers
   * notés (ex. `file.enregistrerMaintenant()`). Un fichier n'est ainsi « déjà vu » sur disque qu'une fois
   * son travail sur disque. S'il lève, la mémoire n'est pas écrite (nouvel essai au prochain fichier).
   */
  avantEnregistrement?: () => void;
}

/** Mémoire des fichiers déjà vus (bornée aux 20 000 derniers). */
export class MemoireTraites {
  private cles: string[];
  private ensemble: Set<string>;
  private minuterie: NodeJS.Timeout | undefined;
  private max: number;

  constructor(
    private fichier: string | null,
    private options: OptionsMemoire = {},
  ) {
    const max = (this.max = options.max ?? 20_000);
    const brut = fichier ? lireJson(fichier) : undefined;
    this.cles = Array.isArray(brut) ? brut.filter((c): c is string => typeof c === "string").slice(-max) : [];
    this.ensemble = new Set(this.cles);
  }

  static cle(chemin: string, stats: { size: number; mtimeMs: number }): string {
    return `${chemin}|${stats.size}|${Math.round(stats.mtimeMs)}`;
  }

  connait(cle: string): boolean {
    return this.ensemble.has(cle);
  }

  noter(cle: string): void {
    if (this.ensemble.has(cle)) return;
    this.cles.push(cle);
    this.ensemble.add(cle);
    if (this.cles.length > this.max) this.ensemble.delete(this.cles.shift()!);
    // au plus une écriture par seconde, même si des fichiers arrivent sans arrêt
    this.minuterie ??= setTimeout(() => {
      try {
        this.enregistrer();
      } catch (e) {
        journal.erreur("surveillance : mémoire des fichiers vus non enregistrée", e);
      }
    }, 1000);
  }

  /** Écrit la mémoire sur disque, après `avantEnregistrement` (qui peut lever : rien n'est alors écrit). */
  enregistrer(): void {
    clearTimeout(this.minuterie);
    this.minuterie = undefined;
    if (!this.fichier) return;
    this.options.avantEnregistrement?.();
    ecrireJson(this.fichier, this.cles);
  }
}

/**
 * Copie du Finder pas encore finie : pendant la copie, macOS donne au fichier une date de création au
 * 24 janvier 1984 (jour de sortie du Macintosh) ; il la remplace par la vraie à la fin.
 */
export function copieFinderEnCours(stats: { birthtime: Date }): boolean {
  const ms = stats.birthtime.getTime();
  // le 24 janvier 1984, quel que soit le fuseau horaire
  return ms >= Date.UTC(1984, 0, 23, 12) && ms <= Date.UTC(1984, 0, 25, 12);
}

/** Stat d'un fichier, ou undefined s'il a disparu ou n'est pas lisible. */
function lireStats(chemin: string): fs.Stats | undefined {
  try {
    return fs.statSync(chemin, { throwIfNoEntry: false });
  } catch {
    return undefined;
  }
}

const VOLUMES_RESEAU = new Set(["smbfs", "afpfs", "nfs", "webdav", "cifs", "ftp", "cd9660"]);

/** Type du volume qui contient un dossier (« apfs », « smbfs »…), lu dans la table des montages de macOS. */
export async function typeDeVolume(dossier: string): Promise<string | null> {
  try {
    const reel = fs.realpathSync(dossier);
    const { sortie } = await executer("/sbin/mount", { delaiMs: 5000 });
    let meilleur: { point: string; type: string } | null = null;
    for (const ligne of sortie.split("\n")) {
      const m = /^.+ on (.+) \(([^,)]+)/.exec(ligne);
      if (!m) continue;
      const [, point, type] = m;
      const dedans = reel === point || reel.startsWith(point.endsWith("/") ? point : `${point}/`);
      if (dedans && (!meilleur || point.length > meilleur.point.length)) meilleur = { point, type };
    }
    return meilleur?.type ?? null;
  } catch {
    return null;
  }
}

export interface OptionsSurveillance {
  /** Le fichier est-il d'un type accepté ? */
  accepte: (chemin: string) => boolean;
  /** À ignorer : fichiers produits, temporaires, sous-dossier de sortie (relatif au dossier surveillé). */
  ignore: (chemin: string, dossier: string) => boolean;
  /**
   * Un nouveau fichier (ou une nouvelle version d'un fichier) stable est arrivé : l'app le prend en charge
   * (le confie à sa file). Il n'est noté comme vu qu'au retour (promesse tenue) ; s'il lève, il n'est pas
   * noté et sera repris à son prochain changement ou au prochain démarrage. Ce qui est fait ici doit être
   * sur disque avant la mémoire : voir `OptionsMemoire.avantEnregistrement`.
   * `modifieLe` (date de modification, ms) distingue deux versions de même taille (ré-export, copie qui
   * préalloue le fichier) : comparer la taille seule ne suffit pas pour reconnaître une version déjà confiée.
   */
  surFichier: (chemin: string, taille: number, prereglageId: string, modifieLe: number) => void | Promise<void>;
  surEtat: (etat: EtatSurveillance) => void;
  memoire: MemoireTraites;
  /** Délai sans changement de taille avant de lire un fichier (ms). */
  stabiliteMs?: () => number;
  /** « auto » : scrutation pour les volumes réseau seulement ; « toujours » : scrutation partout. */
  scrutation?: () => "auto" | "toujours";
  /** Intervalle de vérification de la présence du dossier (ms). */
  intervalleSante?: number;
}

export interface OptionsDemarrage {
  /**
   * Fichiers déjà présents : « traiter » ceux qui n'ont jamais été vus (reprise au lancement, ou choix de
   * l'utilisateur), « ignorer » (ils sont seulement mémorisés : seuls les nouveaux arrivants seront traités).
   */
  existants: "traiter" | "ignorer";
  /** Dossier absent : attendre qu'il apparaisse (reprise au lancement) au lieu de refuser. */
  attendre?: boolean;
}

const ETAT_INACTIF: EtatSurveillance = { active: false, dossier: null, prereglageId: null, traites: 0, mode: null, erreur: null };
const ABSENT = "Dossier introuvable (volume déconnecté ?) : la surveillance reprendra à son retour.";
const estDossier = (chemin: string) => fs.statSync(chemin, { throwIfNoEntry: false })?.isDirectory() ?? false;

export class Surveillance {
  private observateur: FSWatcher | null = null;
  private courant: EtatSurveillance = { ...ETAT_INACTIF };
  private minuterieSante: NodeJS.Timeout | undefined;
  private generation = 0;
  /** Versions confiées à l'app dont le rappel n'est pas encore revenu (pas de doublon entre-temps). */
  private enCours = new Set<string>();
  /** Que faire des fichiers présents quand le dossier (ré)apparaît. */
  private existantsAuRetour: OptionsDemarrage["existants"] = "traiter";

  constructor(private options: OptionsSurveillance) {}

  etat(): EtatSurveillance {
    return { ...this.courant };
  }

  async demarrer(dossier: string, prereglageId: string, demarrage: OptionsDemarrage = { existants: "ignorer" }): Promise<EtatSurveillance> {
    const present = path.isAbsolute(dossier) && estDossier(dossier);
    if (!present && !(demarrage.attendre && path.isAbsolute(dossier))) throw new Error(`Dossier introuvable : ${dossier}`);
    await this.fermer();
    this.courant = { active: true, dossier, prereglageId, traites: 0, mode: null, erreur: null };
    if (present) {
      await this.observer(demarrage.existants);
      journal.info(`surveillance de ${dossier} (${prereglageId}, ${this.courant.mode})`);
    } else {
      this.existantsAuRetour = demarrage.existants;
      this.courant.erreur = ABSENT;
      journal.attention(`surveillance de ${dossier} : dossier absent, en attente de son arrivée`);
      this.publier();
    }
    this.armerSante();
    return this.etat();
  }

  async arreter(): Promise<EtatSurveillance> {
    await this.fermer();
    if (this.courant.active) journal.info("surveillance arrêtée");
    this.courant = { ...ETAT_INACTIF };
    this.publier();
    return this.etat();
  }

  /** Ferme l'observateur sans changer l'état publié (sortie de l'app : la surveillance reprendra). */
  async liberer(): Promise<void> {
    await this.fermer();
  }

  /** Change le préréglage appliqué aux prochains fichiers, sans redémarrer. */
  changerPrereglage(prereglageId: string): void {
    if (!this.courant.active) return;
    this.courant.prereglageId = prereglageId;
    this.publier();
  }

  private async fermer(): Promise<void> {
    this.generation++;
    clearInterval(this.minuterieSante);
    this.minuterieSante = undefined;
    const o = this.observateur;
    this.observateur = null;
    await o?.close();
  }

  private async observer(existants: OptionsDemarrage["existants"]): Promise<void> {
    const dossier = this.courant.dossier!;
    const generation = ++this.generation;
    const type = this.options.scrutation?.() === "toujours" ? "force" : await typeDeVolume(dossier);
    if (generation !== this.generation) return;
    const scrutation = type === "force" || (type !== null && VOLUMES_RESEAU.has(type));
    const stabilite = this.options.stabiliteMs?.() ?? 2000;
    if (existants === "ignorer") this.memoriserExistants(dossier);
    const observateur = watch(dossier, {
      ignoreInitial: false,
      depth: 8,
      ...(scrutation ? { backend: "polling" as const, pollingInterval: 2000 } : {}),
      awaitWriteFinish: { stabilityThreshold: stabilite, pollInterval: Math.min(250, Math.max(50, stabilite / 4)) },
      ignored: (chemin) => chemin !== dossier && (path.basename(chemin).startsWith(".") || this.options.ignore(chemin, dossier)),
    });
    // « change » : une copie qui reprend après une pause (SMB…) donne une nouvelle version, stable à son tour
    observateur.on("add", (chemin) => void this.recevoir(chemin));
    observateur.on("change", (chemin) => void this.recevoir(chemin));
    observateur.on("error", (e) => {
      journal.erreur("surveillance", e);
      this.courant.erreur = messageErreur(e);
      this.publier();
    });
    this.observateur = observateur;
    this.courant.mode = scrutation ? "scrutation" : "natif";
    this.courant.erreur = null;
    this.publier();
  }

  /** Vérifie régulièrement que le dossier est là (volume déconnecté, dossier renommé) et reprend à son retour. */
  private armerSante(): void {
    clearInterval(this.minuterieSante);
    this.minuterieSante = setInterval(() => {
      const dossier = this.courant.dossier;
      if (!this.courant.active || !dossier) return;
      const present = estDossier(dossier);
      if (!present && this.observateur) {
        const o = this.observateur;
        this.observateur = null;
        void o.close();
        this.existantsAuRetour = "traiter";
        this.courant.erreur = ABSENT;
        journal.attention(`surveillance : ${dossier} introuvable`);
        this.publier();
      } else if (present && !this.observateur) {
        journal.info(`surveillance : ${dossier} disponible`);
        // les fichiers arrivés pendant l'absence sont traités (la mémoire évite les doublons)
        const existants = this.existantsAuRetour;
        this.existantsAuRetour = "traiter";
        void this.observer(existants);
      }
    }, this.options.intervalleSante ?? 5000);
  }

  /** Mémorise les fichiers déjà présents sans les traiter : seuls les nouveaux arrivants le seront. */
  private memoriserExistants(dossier: string): void {
    let entrees: fs.Dirent[] = [];
    try {
      entrees = fs.readdirSync(dossier, { recursive: true, withFileTypes: true });
    } catch (e) {
      journal.attention("surveillance : lecture du dossier impossible", e);
    }
    for (const entree of entrees) {
      if (!entree.isFile()) continue;
      const chemin = path.join(entree.parentPath, entree.name);
      const relatif = path.relative(dossier, chemin).split(path.sep);
      if (relatif.length > 9 || relatif.some((morceau) => morceau.startsWith("."))) continue;
      if (this.options.ignore(chemin, dossier) || !this.options.accepte(chemin)) continue;
      const s = lireStats(chemin);
      // une copie du Finder en cours est un nouvel arrivant : elle sera traitée une fois finie
      if (s && !copieFinderEnCours(s)) this.options.memoire.noter(MemoireTraites.cle(chemin, s));
    }
  }

  private async recevoir(chemin: string): Promise<void> {
    const prereglageId = this.courant.prereglageId;
    if (!this.courant.active || !prereglageId || !this.options.accepte(chemin)) return;
    const s = lireStats(chemin);
    if (!s?.isFile()) return;
    // copie du Finder pas finie : rien n'est noté, le « change » de la fin de copie la présentera de nouveau
    if (copieFinderEnCours(s)) return;
    const cle = MemoireTraites.cle(chemin, s);
    if (this.options.memoire.connait(cle) || this.enCours.has(cle)) return;
    const generation = this.generation;
    this.enCours.add(cle);
    try {
      // d'abord confié à l'app, ensuite seulement noté (voir OptionsMemoire.avantEnregistrement)
      await this.options.surFichier(chemin, s.size, prereglageId, s.mtimeMs);
    } catch (e) {
      journal.erreur(`surveillance : ${path.basename(chemin)} non pris en charge, il sera repris à son prochain changement ou au prochain démarrage`, e);
      return;
    } finally {
      this.enCours.delete(cle);
    }
    this.options.memoire.noter(cle);
    if (generation !== this.generation) return;
    this.courant.traites++;
    this.publier();
  }

  private publier(): void {
    this.options.surEtat(this.etat());
  }
}
