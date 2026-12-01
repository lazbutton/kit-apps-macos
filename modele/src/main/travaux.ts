/**
 * File d'attente des travaux : concurrence réglable, annulation, progression, lots.
 * Indépendante d'Electron (testée par vitest) : le travail lui-même est fourni par `executer`.
 *
 * Un lot commence quand la file se met au travail et se termine quand plus rien n'attend ni ne tourne :
 * surFinDeLot reçoit alors le bilan (notification macOS, toast).
 */
import { randomUUID } from "node:crypto";
import path from "node:path";
import { niveauGlobal } from "@commun/rapport";
import { estActif, estFini, type BilanLot, type Controle, type EtapeActive, type Origine, type Travail } from "@commun/types";
import { estAnnulation } from "./processus";

/** Ce que reçoit la fonction de traitement pour rendre compte de son avancement. */
export interface ContexteTravail {
  readonly travail: Readonly<Travail>;
  readonly signal: AbortSignal;
  /** Passe à une étape (analyse, traitement, vérification) avec un détail facultatif. */
  etape(etape: EtapeActive, detail?: string | null): void;
  /** 0 à 1, ou null pour une barre indéterminée. */
  progression(fraction: number | null): void;
  /** Information du rapport ; `ligne` l'affiche aussi dans la file (ex. la durée). */
  info(libelle: string, valeur: string, options?: { ligne?: boolean }): void;
  resume(texte: string | null): void;
  /** Fonction appelée si le travail échoue ou est annulé (ex. supprimer un fichier temporaire). */
  siEchec(fn: () => unknown): void;
}

export interface ResultatTravail {
  sorties: string[];
  controles: Controle[];
  resume?: string | null;
}

export interface OptionsFile {
  /** Nombre de travaux simultanés (lu à chaque démarrage : un changement de réglage s'applique tout de suite). */
  simultanes: () => number;
  executer: (ctx: ContexteTravail) => Promise<ResultatTravail>;
  surMaj?: (travail: Travail) => void;
  surRetrait?: (ids: string[]) => void;
  surFinDeLot?: (bilan: BilanLot) => void;
  /** Intervalle minimal entre deux mises à jour de progression d'un même travail (ms). */
  intervalleMaj?: number;
}

export interface NouveauTravail {
  entree: string;
  taille: number;
  prereglageId: string;
  prereglageNom: string;
  origine: Origine;
}

const copie = (t: Travail): Travail => ({
  ...t,
  infos: t.infos.map((i) => ({ ...i })),
  sorties: [...t.sorties],
  controles: t.controles.map((c) => ({ ...c })),
});

export class FileTravaux {
  private travaux = new Map<string, Travail>();
  private controleurs = new Map<string, AbortController>();
  private enAttenteDeMaj = new Map<string, NodeJS.Timeout>();
  private lot: { debut: number; ids: Set<string> } | null = null;
  private attentes: Array<() => void> = [];
  private aRetirer = new Set<string>();

  constructor(private options: OptionsFile) {}

  ajouter(n: NouveauTravail): Travail {
    const t: Travail = {
      id: randomUUID(),
      entree: n.entree,
      nom: path.basename(n.entree),
      taille: n.taille,
      prereglageId: n.prereglageId,
      prereglageNom: n.prereglageNom,
      origine: n.origine,
      etat: "attente",
      etape: null,
      progression: null,
      infos: [],
      resume: null,
      sorties: [],
      controles: [],
      erreur: null,
      ajouteLe: Date.now(),
      debuteLe: null,
      finiLe: null,
    };
    this.travaux.set(t.id, t);
    if (!this.lot) this.lot = { debut: Date.now(), ids: new Set() };
    this.lot.ids.add(t.id);
    this.publier(t, true);
    queueMicrotask(() => this.pomper());
    return copie(t);
  }

  lister(): Travail[] {
    return [...this.travaux.values()].map(copie);
  }

  lire(id: string): Travail | undefined {
    const t = this.travaux.get(id);
    return t && copie(t);
  }

  enCours(): number {
    return [...this.travaux.values()].filter((t) => estActif(t.etat)).length;
  }

  enAttente(): number {
    return [...this.travaux.values()].filter((t) => t.etat === "attente").length;
  }

  /** Avancement du lot en cours (0 à 1), pour la barre de l'icône du Dock ; null hors lot. */
  avancementLot(): number | null {
    if (!this.lot) return null;
    const ids = [...this.lot.ids].filter((id) => this.travaux.has(id));
    if (!ids.length) return null;
    const somme = ids.reduce((s, id) => {
      const t = this.travaux.get(id)!;
      return s + (estFini(t.etat) ? 1 : estActif(t.etat) ? (t.progression ?? 0) : 0);
    }, 0);
    return somme / ids.length;
  }

  annuler(id: string): boolean {
    const t = this.travaux.get(id);
    if (!t || estFini(t.etat)) return false;
    if (t.etat === "attente") {
      t.etat = "annule";
      t.finiLe = Date.now();
      this.publier(t, true);
      this.verifierFinDeLot();
    } else {
      this.controleurs.get(id)?.abort();
    }
    return true;
  }

  annulerTout(): number {
    const tous = [...this.travaux.values()];
    // d'abord ceux qui attendent, pour qu'aucun ne démarre à la place des travaux annulés
    const ordre = [...tous.filter((t) => t.etat === "attente"), ...tous.filter((t) => estActif(t.etat))];
    return ordre.filter((t) => this.annuler(t.id)).length;
  }

  /** Retire des travaux de la liste ; ceux qui tournent sont annulés et retirés dès qu'ils s'arrêtent. */
  retirer(ids: readonly string[]): string[] {
    const retires: string[] = [];
    for (const id of ids) {
      const t = this.travaux.get(id);
      if (!t) continue;
      if (!estFini(t.etat)) this.annuler(id);
      if (estActif(t.etat)) {
        this.aRetirer.add(id);
        continue;
      }
      this.travaux.delete(id);
      this.lot?.ids.delete(id);
      retires.push(id);
    }
    if (retires.length) this.options.surRetrait?.(retires);
    this.verifierFinDeLot();
    return retires;
  }

  /** Retire tous les travaux terminés. */
  nettoyer(): string[] {
    return this.retirer([...this.travaux.values()].filter((t) => estFini(t.etat)).map((t) => t.id));
  }

  /** Démarre les travaux en attente si des places se sont libérées (ex. après un changement de réglage). */
  reprendre(): void {
    this.pomper();
  }

  /** Résout quand plus aucun travail n'attend ni ne tourne (tests, outil en ligne de commande, sortie de l'app). */
  attendreFin(): Promise<void> {
    if (!this.occupee()) return Promise.resolve();
    return new Promise((r) => this.attentes.push(r));
  }

  private occupee(): boolean {
    return [...this.travaux.values()].some((t) => !estFini(t.etat));
  }

  private publier(t: Travail, immediat: boolean): void {
    const { surMaj } = this.options;
    if (!surMaj) return;
    const minuterie = this.enAttenteDeMaj.get(t.id);
    if (immediat) {
      if (minuterie) clearTimeout(minuterie);
      this.enAttenteDeMaj.delete(t.id);
      surMaj(copie(t));
      return;
    }
    if (minuterie) return;
    this.enAttenteDeMaj.set(
      t.id,
      setTimeout(() => {
        this.enAttenteDeMaj.delete(t.id);
        if (this.travaux.has(t.id)) surMaj(copie(t));
      }, this.options.intervalleMaj ?? 100),
    );
  }

  private pomper(): void {
    const libres = Math.max(1, Math.floor(this.options.simultanes())) - this.enCours();
    if (libres <= 0) return;
    const suivants = [...this.travaux.values()].filter((t) => t.etat === "attente").slice(0, libres);
    for (const t of suivants) void this.lancer(t);
  }

  private async lancer(t: Travail): Promise<void> {
    const controleur = new AbortController();
    this.controleurs.set(t.id, controleur);
    const nettoyages: Array<() => unknown> = [];
    t.etat = "analyse";
    t.debuteLe = Date.now();
    this.publier(t, true);

    const ctx: ContexteTravail = {
      travail: t,
      signal: controleur.signal,
      etape: (etape, detail = null) => {
        if (controleur.signal.aborted) return;
        t.etat = etape;
        t.etape = detail;
        t.progression = null;
        this.publier(t, true);
      },
      progression: (fraction) => {
        if (controleur.signal.aborted) return;
        t.progression = fraction === null ? null : Math.min(1, Math.max(0, fraction));
        this.publier(t, false);
      },
      info: (libelle, valeur, options = {}) => {
        const existante = t.infos.find((i) => i.libelle === libelle);
        if (existante) existante.valeur = valeur;
        else t.infos.push({ libelle, valeur, ...(options.ligne ? { ligne: true } : {}) });
        this.publier(t, false);
      },
      resume: (texte) => {
        t.resume = texte;
        this.publier(t, false);
      },
      siEchec: (fn) => nettoyages.push(fn),
    };

    try {
      const res = await this.options.executer(ctx);
      if (controleur.signal.aborted) throw Object.assign(new Error("Opération annulée"), { name: "AbortError" });
      t.sorties = res.sorties;
      t.controles = res.controles;
      if (res.resume !== undefined) t.resume = res.resume;
      t.etat = niveauGlobal(res.controles);
    } catch (e) {
      for (const fn of nettoyages.reverse()) {
        try {
          await fn();
        } catch {
          // nettoyage au mieux
        }
      }
      if (controleur.signal.aborted || estAnnulation(e)) {
        t.etat = "annule";
      } else {
        t.etat = "erreur";
        t.erreur = e instanceof Error ? e.message : String(e);
      }
    } finally {
      this.controleurs.delete(t.id);
      t.etape = null;
      t.progression = null;
      t.finiLe = Date.now();
      this.publier(t, true);
      if (this.aRetirer.delete(t.id)) this.retirer([t.id]);
      this.pomper();
      this.verifierFinDeLot();
    }
  }

  private verifierFinDeLot(): void {
    if (this.occupee()) return;
    const lot = this.lot;
    this.lot = null;
    if (lot) {
      const travaux = [...lot.ids].map((id) => this.travaux.get(id)).filter((t): t is Travail => !!t);
      if (travaux.length) {
        const compter = (etat: Travail["etat"]) => travaux.filter((t) => t.etat === etat).length;
        this.options.surFinDeLot?.({
          total: travaux.length,
          ok: compter("ok"),
          attention: compter("attention"),
          erreur: compter("erreur"),
          annule: compter("annule"),
          dureeMs: Date.now() - lot.debut,
        });
      }
    }
    for (const r of this.attentes.splice(0)) r();
  }
}
