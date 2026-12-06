/**
 * Dossier surveillé : tout fichier accepté qui y arrive est confié à la file, sans intervention.
 *  - un fichier en cours de copie ou d'export n'est lu qu'une fois stable (awaitWriteFinish) ; une copie
 *    qui reprend après une pause donne une nouvelle version (taille, date), traitée elle aussi ; une copie
 *    du Finder pas encore finie (date de création au 24/01/1984) est laissée de côté jusqu'à sa fin ;
 *  - les fichiers produits par l'app (et son sous-dossier de sortie) sont ignorés : pas de boucle ;
 *  - chaque version d'un fichier n'est traitée qu'une fois (chemin + taille + date de modification,
 *    mémorisés sur disque, une version par chemin) ; elle n'est notée qu'après avoir été confiée à l'app
 *    (surFichier), et la mémoire n'est écrite qu'après `avantEnregistrement` : un arrêt brutal ne perd
 *    aucun fichier ; un chemin n'est oublié que s'il a disparu du dossier (vérifié à chaque reprise, sauf
 *    si plus de la moitié manquent : dossier vide ou contenu injoignable, rien n'est oublié) ;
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
import { pluriel } from "@commun/format";

export interface OptionsMemoire {
  /**
   * Borne de sécurité : nombre de chemins retenus au plus (100 000 par défaut). Au-delà, sont oubliés
   * d'abord les fichiers signalés disparus, puis ceux vus le moins récemment (notés ou trouvés présents
   * à une reprise) : ceux d'un ancien dossier surveillé avant ceux du dossier courant. Si le dossier
   * contient à lui seul plus de fichiers que la borne, les plus anciens seraient retraités à la reprise.
   */
  max?: number;
  /**
   * Appelé juste avant d'écrire la mémoire sur disque : l'app y enregistre ce qu'elle a fait des fichiers
   * notés (ex. `file.enregistrerMaintenant()`). Un fichier n'est ainsi « déjà vu » sur disque qu'une fois
   * son travail sur disque. S'il lève, la mémoire n'est pas écrite (nouvel essai au prochain fichier).
   */
  avantEnregistrement?: () => void;
}

/** Clé « chemin|taille|date » → [chemin, version « taille|date »] (le chemin peut contenir « | »). */
function decouper(cle: string): [string, string] | null {
  const j = cle.lastIndexOf("|", cle.lastIndexOf("|") - 1);
  return j > 0 ? [cle.slice(0, j), cle.slice(j + 1)] : null;
}

/**
 * Mémoire des fichiers déjà vus : une version par chemin (taille + date de modification), remplacée à
 * chaque nouvelle version. Un chemin n'est oublié que s'il a disparu du dossier (élagage à la reprise,
 * `oublier`), ou au-delà de la borne de sécurité (`OptionsMemoire.max`).
 * Sur disque : la liste des clés « chemin|taille|date », du moins récemment vu au plus récent. C'est le
 * format d'avant, où un chemin pouvait avoir plusieurs versions : relu, il garde la dernière de chacun.
 */
export class MemoireTraites {
  /** Chemin → version, du moins récemment vu au plus récent (ordre d'insertion de la Map). */
  private versions = new Map<string, string>();
  /** Chemins signalés disparus pendant la surveillance : oubliés les premiers si la borne est atteinte. */
  private disparus = new Set<string>();
  private minuterie: NodeJS.Timeout | undefined;
  private max: number;
  private pleine = false;

  constructor(
    private fichier: string | null,
    private options: OptionsMemoire = {},
  ) {
    this.max = options.max ?? 100_000;
    const brut = fichier ? lireJson(fichier) : undefined;
    for (const cle of Array.isArray(brut) ? brut : []) {
      const v = typeof cle === "string" ? decouper(cle) : null;
      if (v) this.placer(v[0], v[1]);
    }
    this.borner();
  }

  static cle(chemin: string, stats: { size: number; mtimeMs: number }): string {
    return `${chemin}|${stats.size}|${Math.round(stats.mtimeMs)}`;
  }

  /** Nombre de chemins retenus. */
  get taille(): number {
    return this.versions.size;
  }

  connait(cle: string): boolean {
    const v = decouper(cle);
    return !!v && this.versions.get(v[0]) === v[1];
  }

  /** Note une version : elle remplace la précédente du même chemin. */
  noter(cle: string): void {
    const v = decouper(cle);
    if (!v || this.versions.get(v[0]) === v[1]) return;
    this.placer(v[0], v[1]);
    this.borner();
    this.planifier();
  }

  /** Fichiers retenus dans `dossier` et ses sous-dossiers : [chemin, version]. */
  retenusDans(dossier: string): [string, string][] {
    const prefixe = path.join(dossier, path.sep);
    return [...this.versions].filter(([chemin]) => chemin.startsWith(prefixe));
  }

  /** Chemins trouvés présents (parcours complet d'une reprise) : vus à l'instant, oubliés en dernier. */
  confirmer(chemins: Iterable<string>): void {
    for (const chemin of chemins) {
      const version = this.versions.get(chemin);
      if (version !== undefined) this.placer(chemin, version);
    }
  }

  /** Chemin signalé disparu (sans certitude : volume déconnecté…) : oublié le premier si la borne est atteinte. */
  disparu(chemin: string): void {
    if (this.versions.has(chemin)) this.disparus.add(chemin);
  }

  /** Oublie des fichiers disparus, si leur version n'a pas changé depuis ; rend le nombre d'oubliés. */
  oublier(fichiers: [chemin: string, version: string][]): number {
    let n = 0;
    for (const [chemin, version] of fichiers) {
      if (this.versions.get(chemin) !== version) continue;
      this.versions.delete(chemin);
      this.disparus.delete(chemin);
      n++;
    }
    if (n) this.planifier();
    return n;
  }

  /** Écrit la mémoire sur disque, après `avantEnregistrement` (qui peut lever : rien n'est alors écrit). */
  enregistrer(): void {
    clearTimeout(this.minuterie);
    this.minuterie = undefined;
    if (!this.fichier) return;
    this.options.avantEnregistrement?.();
    ecrireJson(this.fichier, Array.from(this.versions, ([chemin, version]) => `${chemin}|${version}`));
  }

  /** Place le chemin en dernier (le plus récemment vu). */
  private placer(chemin: string, version: string): void {
    this.versions.delete(chemin);
    this.versions.set(chemin, version);
    this.disparus.delete(chemin);
  }

  /** Borne de sécurité : oublie d'abord les chemins signalés disparus, puis les moins récemment vus. */
  private borner(): void {
    if (this.versions.size <= this.max) return;
    if (!this.pleine) journal.attention(`surveillance : plus de ${this.max} fichiers retenus, les moins récemment vus sont oubliés`);
    this.pleine = true;
    for (const chemin of this.disparus) {
      if (this.versions.size <= this.max) return;
      this.versions.delete(chemin);
      this.disparus.delete(chemin);
    }
    for (const chemin of this.versions.keys()) {
      if (this.versions.size <= this.max) return;
      this.versions.delete(chemin);
    }
  }

  /** Au plus une écriture par seconde, même si des fichiers arrivent sans arrêt. */
  private planifier(): void {
    this.minuterie ??= setTimeout(() => {
      try {
        this.enregistrer();
      } catch (e) {
        journal.erreur("surveillance : mémoire des fichiers vus non enregistrée", e);
      }
    }, 1000);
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
   * noté et sera repris à son prochain changement ou au prochain démarrage. Si une version plus récente
   * arrive pendant le rappel, seule celle-ci sera notée (à son propre retour). Ce qui est fait ici doit être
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
  /** Chemins dont un rappel est en cours : dernière version reçue (la seule qui sera notée), rappels en cours. */
  private recues = new Map<string, { derniere: string; rappels: number }>();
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
    // seulement un indice (un volume qui se déconnecte fait tout disparaître) : rien n'est oublié ici
    observateur.on("unlink", (chemin) => this.options.memoire.disparu(chemin));
    // une fois le dossier parcouru, on sait quels fichiers il contient : la mémoire oublie les disparus
    observateur.once("ready", () => void this.elaguer(observateur, dossier, generation));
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

  /**
   * Élagage de la mémoire à chaque reprise (lancement, retour du volume), une fois le dossier parcouru :
   * les fichiers trouvés sont confirmés (oubliés en dernier si la borne est atteinte) ; un fichier retenu
   * que le parcours n'a pas trouvé n'est oublié que si le disque confirme qu'il n'existe plus. Rien n'est
   * oublié si le dossier disparaît entre-temps (volume déconnecté pendant la vérification), ni si plus de
   * la moitié des fichiers retenus manquent : dossier vide ou contenu injoignable (point de montage resté
   * vide sans son volume, /Volumes/X resté après une coupure) ; une reprise suivante élaguera.
   */
  private async elaguer(observateur: FSWatcher, dossier: string, generation: number): Promise<void> {
    const memoire = this.options.memoire;
    const trouves = new Set<string>();
    for (const [repertoire, noms] of Object.entries(observateur.getWatched())) {
      for (const nom of noms) trouves.add(path.join(repertoire, nom));
    }
    memoire.confirmer(trouves);
    const retenus = memoire.retenusDans(dossier);
    const absents = retenus.filter(([chemin]) => !trouves.has(chemin));
    const toujours = () => generation === this.generation && this.observateur === observateur && estDossier(dossier);
    const disparus: [string, string][] = [];
    // par paquets : quelques milliers de vérifications sur un volume réseau ne bloquent rien
    for (let i = 0; i < absents.length; i += 64) {
      if (!toujours()) return;
      const paquet = absents.slice(i, i + 64);
      const existe = await Promise.all(paquet.map(([chemin]) => fs.promises.stat(chemin).then(() => true, (e: NodeJS.ErrnoException) => e.code !== "ENOENT" && e.code !== "ENOTDIR")));
      paquet.forEach((fichier, j) => existe[j] || disparus.push(fichier));
    }
    if (!toujours()) return;
    if (disparus.length * 2 > retenus.length) {
      journal.info(`surveillance : ${pluriel(disparus.length, "fichier retenu introuvable", "fichiers retenus introuvables")} sur ${retenus.length} dans ${dossier} (volume pas encore monté ?) : la mémoire n'en oublie aucun`);
      return;
    }
    const n = memoire.oublier(disparus);
    if (n) journal.info(`surveillance : ${pluriel(n, "fichier disparu oublié", "fichiers disparus oubliés")} par la mémoire`);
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
    // c'est désormais la version sur disque : un rappel en cours pour une version plus ancienne ne la notera pas
    const suivi = this.recues.get(chemin) ?? { derniere: cle, rappels: 0 };
    suivi.derniere = cle;
    if (this.options.memoire.connait(cle) || this.enCours.has(cle)) return;
    const generation = this.generation;
    this.enCours.add(cle);
    suivi.rappels++;
    this.recues.set(chemin, suivi);
    try {
      // d'abord confié à l'app, ensuite seulement noté (voir OptionsMemoire.avantEnregistrement)
      await this.options.surFichier(chemin, s.size, prereglageId, s.mtimeMs);
    } catch (e) {
      journal.erreur(`surveillance : ${path.basename(chemin)} non pris en charge, il sera repris à son prochain changement ou au prochain démarrage`, e);
      return;
    } finally {
      this.enCours.delete(cle);
      if (--suivi.rappels === 0) this.recues.delete(chemin);
    }
    // une version plus récente est arrivée pendant le rappel : elle seule sera notée (à son propre retour),
    // sinon la mémoire garderait une version qui n'est plus sur disque, et la récente serait retraitée
    if (suivi.derniere === cle) this.options.memoire.noter(cle);
    if (generation !== this.generation) return;
    this.courant.traites++;
    this.publier();
  }

  private publier(): void {
    this.options.surEtat(this.etat());
  }
}
