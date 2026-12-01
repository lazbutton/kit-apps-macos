/**
 * Dossier surveillé : tout fichier accepté qui y arrive est confié à la file, sans intervention.
 *  - chokidar avec awaitWriteFinish : un fichier en cours de copie ou d'export n'est lu qu'une fois stable ;
 *  - les fichiers produits par l'app (et son sous-dossier de sortie) sont ignorés : pas de boucle ;
 *  - un fichier n'est traité qu'une fois (chemin + taille + date de modification, mémorisés sur disque).
 */
import fs from "node:fs";
import path from "node:path";
import { watch, type FSWatcher } from "chokidar";
import type { EtatSurveillance } from "@commun/types";
import { journal, messageErreur } from "./journal";
import { ecrireJson, lireJson } from "./reglages";

/** Mémoire des fichiers déjà confiés à la file (bornée aux 5 000 derniers). */
export class MemoireTraites {
  private cles: string[];
  private ensemble: Set<string>;
  private minuterie: NodeJS.Timeout | undefined;

  constructor(
    private fichier: string | null,
    private max = 5000,
  ) {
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
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.enregistrer(), 1000);
  }

  enregistrer(): void {
    clearTimeout(this.minuterie);
    if (this.fichier) ecrireJson(this.fichier, this.cles);
  }
}

export interface OptionsSurveillance {
  /** Le fichier est-il d'un type accepté ? */
  accepte: (chemin: string) => boolean;
  /** À ignorer : fichiers produits, temporaires, sous-dossier de sortie (relatif au dossier surveillé). */
  ignore: (chemin: string, dossier: string) => boolean;
  /** Un nouveau fichier stable est arrivé. */
  surFichier: (chemin: string, taille: number, prereglageId: string) => void;
  surEtat: (etat: EtatSurveillance) => void;
  memoire: MemoireTraites;
  /** Délai sans changement de taille avant de lire un fichier (ms). */
  stabiliteMs?: number;
}

export class Surveillance {
  private observateur: FSWatcher | null = null;
  private courant: EtatSurveillance = { active: false, dossier: null, prereglageId: null, traites: 0, erreur: null };

  constructor(private options: OptionsSurveillance) {}

  etat(): EtatSurveillance {
    return { ...this.courant };
  }

  async demarrer(dossier: string, prereglageId: string): Promise<EtatSurveillance> {
    if (!path.isAbsolute(dossier) || !fs.statSync(dossier, { throwIfNoEntry: false })?.isDirectory()) {
      throw new Error(`Dossier introuvable : ${dossier}`);
    }
    await this.fermer();
    const stabilite = this.options.stabiliteMs ?? 2000;
    const observateur = watch(dossier, {
      ignoreInitial: true,
      depth: 8,
      awaitWriteFinish: { stabilityThreshold: stabilite, pollInterval: Math.min(250, Math.max(50, stabilite / 4)) },
      ignored: (chemin) => chemin !== dossier && (path.basename(chemin).startsWith(".") || this.options.ignore(chemin, dossier)),
    });
    observateur.on("add", (chemin, stats) => this.recevoir(chemin, stats));
    observateur.on("error", (e) => {
      this.courant.erreur = messageErreur(e);
      journal.erreur("surveillance", e);
      this.publier();
    });
    this.observateur = observateur;
    this.courant = { active: true, dossier, prereglageId, traites: 0, erreur: null };
    journal.info(`surveillance de ${dossier} (${prereglageId})`);
    this.publier();
    return this.etat();
  }

  async arreter(): Promise<EtatSurveillance> {
    await this.fermer();
    if (this.courant.active) journal.info("surveillance arrêtée");
    this.courant = { active: false, dossier: null, prereglageId: null, traites: 0, erreur: null };
    this.publier();
    return this.etat();
  }

  /** Change le préréglage appliqué aux prochains fichiers, sans redémarrer. */
  changerPrereglage(prereglageId: string): void {
    if (!this.courant.active) return;
    this.courant.prereglageId = prereglageId;
    this.publier();
  }

  /** Ferme l'observateur sans changer l'état publié (sortie de l'app : la surveillance reprendra). */
  async liberer(): Promise<void> {
    await this.fermer();
  }

  private async fermer(): Promise<void> {
    const o = this.observateur;
    this.observateur = null;
    await o?.close();
  }

  private recevoir(chemin: string, stats?: fs.Stats): void {
    const s = stats ?? fs.statSync(chemin, { throwIfNoEntry: false });
    if (!s?.isFile() || !this.courant.active || !this.courant.prereglageId) return;
    if (!this.options.accepte(chemin)) return;
    const cle = MemoireTraites.cle(chemin, s);
    if (this.options.memoire.connait(cle)) return;
    this.options.memoire.noter(cle);
    this.courant.traites++;
    this.options.surFichier(chemin, s.size, this.courant.prereglageId);
    this.publier();
  }

  private publier(): void {
    this.options.surEtat(this.etat());
  }
}
