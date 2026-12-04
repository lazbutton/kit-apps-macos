/**
 * File d'attente des travaux. Indépendante d'Electron (testée par vitest) : le travail lui-même est
 * fourni par `executer` (dans le même processus, ou dans un processus isolé : voir travailleurs/).
 *
 *  - concurrence réglable, pause, priorité (« Traiter en premier »), annulation ;
 *  - erreurs passagères (volume réseau, fichier occupé…) : nouvelles tentatives espacées ;
 *  - chien de garde : un travail sans aucune activité pendant le délai réglé est arrêté ;
 *  - lots : un lot commence quand la file se met au travail et finit quand plus rien n'attend ni ne
 *    tourne (surFinDeLot reçoit le bilan) ;
 *  - historique persistant : la file survit à la fermeture et à un arrêt brutal de l'app ; les travaux
 *    interrompus reprennent au lancement suivant.
 */
import { randomUUID } from "node:crypto";
import path from "node:path";
import { niveauGlobal } from "../commun/rapport";
import { estActif, estFini, type BilanLot, type Controle, type EtapeActive, type EtatFile, type Origine, type Travail } from "../commun/types";
import { expliquer } from "@principal/erreurs";
import { estAnnulation } from "@briques/outils-externes/main/processus";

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
  /** Ligne du journal du travail (rapport, Copier le rapport) : avertissement d'un outil, décision prise… */
  journal(message: string): void;
  /** Signe de vie sans autre effet (le chien de garde arrête un travail inactif trop longtemps). */
  battement(): void;
  /** Fonction appelée si le travail échoue ou est annulé (ex. supprimer un fichier temporaire). */
  siEchec(fn: () => unknown): void;
}

export interface ResultatTravail {
  sorties: string[];
  controles: Controle[];
  resume?: string | null;
}

export interface DonneesFile {
  version: 1;
  enPause: boolean;
  travaux: Travail[];
}

/** Où la file garde son état entre deux lancements (userData/travaux.json). */
export interface StockageFile {
  charger(): DonneesFile | undefined;
  enregistrer(donnees: DonneesFile): void;
}

export interface OptionsFile {
  /** Nombre de travaux simultanés (lu à chaque démarrage : un changement de réglage s'applique tout de suite). */
  simultanes: () => number;
  executer: (ctx: ContexteTravail) => Promise<ResultatTravail>;
  /** Nouvelles tentatives après une erreur passagère (0 : aucune). */
  tentatives?: () => number;
  /** Délai sans activité (ms) au-delà duquel un travail est arrêté ; 0 : jamais. */
  inactivite?: () => number;
  /** Premier délai avant une nouvelle tentative (ms), doublé à chaque essai. */
  delaiTentative?: number;
  /**
   * Nombre de travaux terminés gardés dans la liste (les plus anciens sont retirés, les erreurs en
   * dernier). Ceux du lot en cours sont tous gardés jusqu'à sa fin : son bilan et « Relancer les
   * échecs » les comptent.
   */
  historique?: () => number;
  /** Reprendre au lancement les travaux interrompus (sinon ils sont marqués annulés). */
  reprendre?: () => boolean;
  stockage?: StockageFile;
  surMaj?: (travail: Travail) => void;
  surRetrait?: (ids: string[]) => void;
  surFinDeLot?: (bilan: BilanLot) => void;
  surEtat?: (etat: EtatFile) => void;
  /** Intervalle minimal entre deux mises à jour de progression d'un même travail (ms). */
  intervalleMaj?: number;
  /** Écriture de la file sur disque au plus une fois par intervalle (ms, 1000 par défaut). */
  intervalleEnregistrement?: number;
}

export interface NouveauTravail {
  entree: string;
  taille: number;
  prereglageId: string;
  prereglageNom: string;
  origine: Origine;
}

type RaisonArret = "annulation" | "inactivite" | "fermeture";

const MAX_JOURNAL = 300;
const horodatage = () => new Date().toTimeString().slice(0, 8);

const copie = (t: Travail): Travail => ({
  ...t,
  infos: t.infos.map((i) => ({ ...i })),
  sorties: [...t.sorties],
  controles: t.controles.map((c) => ({ ...c })),
  journal: [...t.journal],
});

/** Travail tel qu'il est enregistré ou relu : complète les champs ajoutés depuis (fichiers d'une version précédente). */
function normaliser(t: Partial<Travail> & Pick<Travail, "id" | "entree">, ordre: number): Travail {
  return {
    nom: path.basename(t.entree),
    taille: 0,
    prereglageId: "",
    prereglageNom: "",
    origine: "manuel",
    etat: "attente",
    etape: null,
    progression: null,
    infos: [],
    resume: null,
    sorties: [],
    controles: [],
    erreur: null,
    codeErreur: null,
    journal: [],
    tentative: 1,
    reprise: false,
    lot: null,
    disponibleLe: null,
    ajouteLe: Date.now(),
    debuteLe: null,
    finiLe: null,
    ...t,
    ordre: typeof t.ordre === "number" ? t.ordre : ordre,
  };
}

export class FileTravaux {
  private travaux = new Map<string, Travail>();
  private controleurs = new Map<string, AbortController>();
  private raisons = new Map<string, RaisonArret>();
  private activite = new Map<string, number>();
  private enAttenteDeMaj = new Map<string, NodeJS.Timeout>();
  private aRetirer = new Set<string>();
  private attentes: Array<() => void> = [];
  private lot: { id: string; debut: number } | null = null;
  private enPause = false;
  private fermee = false;
  private prochainOrdre = 1;
  private minuterieReveil: NodeJS.Timeout | undefined;
  private minuterieGarde: NodeJS.Timeout | undefined;
  private minuterieStockage: NodeJS.Timeout | undefined;

  constructor(private options: OptionsFile) {
    this.restaurer();
  }

  // ---------------------------------------------------------------- consultation

  lister(): Travail[] {
    return [...this.travaux.values()].sort((a, b) => a.ordre - b.ordre).map(copie);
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

  estEnPause(): boolean {
    return this.enPause;
  }

  etat(): EtatFile {
    const lot = this.lot;
    if (!lot) return { enPause: this.enPause, lot: null };
    const travaux = [...this.travaux.values()].filter((t) => t.lot === lot.id);
    const termines = travaux.filter((t) => estFini(t.etat));
    const octetsEnCours = travaux.filter((t) => estActif(t.etat)).reduce((s, t) => s + t.taille * (t.progression ?? 0), 0);
    return {
      enPause: this.enPause,
      lot: {
        id: lot.id,
        total: travaux.length,
        termines: termines.length,
        octets: travaux.reduce((s, t) => s + t.taille, 0),
        octetsTermines: termines.reduce((s, t) => s + t.taille, 0) + octetsEnCours,
        debut: lot.debut,
      },
    };
  }

  /** Avancement du lot en cours (0 à 1), pour la barre de l'icône du Dock ; null hors lot. */
  avancementLot(): number | null {
    const lot = this.etat().lot;
    if (!lot || !lot.total) return null;
    return lot.octets > 0 ? lot.octetsTermines / lot.octets : lot.termines / lot.total;
  }

  // ---------------------------------------------------------------- actions

  /** Ajoute un travail ; null si le même fichier attend ou tourne déjà avec le même préréglage. */
  ajouter(n: NouveauTravail): Travail | null {
    const doublon = [...this.travaux.values()].some(
      (t) => t.entree === n.entree && t.prereglageId === n.prereglageId && !estFini(t.etat),
    );
    if (doublon) return null;
    const t = normaliser({ id: randomUUID(), ...n, nom: path.basename(n.entree), ajouteLe: Date.now() }, this.prochainOrdre++);
    t.lot = this.lotCourant();
    this.travaux.set(t.id, t);
    this.publier(t, true);
    this.publierEtat();
    queueMicrotask(() => this.pomper());
    return copie(t);
  }

  /** Relance un travail terminé à sa place (même ligne), éventuellement avec un autre préréglage. */
  relancer(id: string, prereglage?: { id: string; nom: string }): Travail {
    const t = this.travaux.get(id);
    if (!t) throw new Error("Travail introuvable.");
    if (!estFini(t.etat)) throw new Error("Ce travail n'est pas terminé.");
    Object.assign(t, {
      etat: "attente",
      etape: null,
      progression: null,
      infos: [],
      resume: null,
      sorties: [],
      controles: [],
      erreur: null,
      codeErreur: null,
      journal: [],
      tentative: 1,
      reprise: false,
      disponibleLe: null,
      debuteLe: null,
      finiLe: null,
      lot: this.lotCourant(),
      ...(prereglage ? { prereglageId: prereglage.id, prereglageNom: prereglage.nom } : {}),
    } satisfies Partial<Travail>);
    this.publier(t, true);
    this.publierEtat();
    queueMicrotask(() => this.pomper());
    return copie(t);
  }

  /** Relance tous les travaux en erreur ; renvoie leur nombre. */
  relancerEchecs(): number {
    const echecs = [...this.travaux.values()].filter((t) => t.etat === "erreur");
    for (const t of echecs) this.relancer(t.id);
    return echecs.length;
  }

  /** Fait passer des travaux en attente avant les autres, dans l'ordre donné. */
  prioriser(ids: readonly string[]): void {
    const attente = [...this.travaux.values()].filter((t) => t.etat === "attente");
    const choisis = ids.map((id) => this.travaux.get(id)).filter((t): t is Travail => !!t && t.etat === "attente");
    if (!choisis.length) return;
    const premier = Math.min(...attente.filter((t) => !choisis.includes(t)).map((t) => t.ordre), Infinity);
    const base = Number.isFinite(premier) ? premier : Math.min(...choisis.map((t) => t.ordre));
    choisis.forEach((t, i) => {
      t.ordre = base - (choisis.length - i) / (choisis.length + 1);
      this.publier(t, true);
    });
    this.enregistrerBientot();
  }

  /** Pause : aucun travail ne démarre ; ceux qui tournent vont jusqu'au bout. */
  mettreEnPause(pause: boolean): void {
    if (this.enPause === pause) return;
    this.enPause = pause;
    this.publierEtat();
    this.enregistrerBientot();
    if (!pause) this.pomper();
  }

  annuler(id: string): boolean {
    const t = this.travaux.get(id);
    if (!t || estFini(t.etat)) return false;
    if (t.etat === "attente") {
      t.etat = "annule";
      t.finiLe = Date.now();
      t.disponibleLe = null;
      this.ecrireJournal(t, "Annulé avant de démarrer.");
      this.publier(t, true);
      this.verifierFinDeLot();
    } else {
      this.arreter(id, "annulation");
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
      retires.push(id);
    }
    if (retires.length) {
      this.options.surRetrait?.(retires);
      this.enregistrerBientot();
    }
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

  /** Résout quand plus aucun travail n'attend ni ne tourne (tests, outil en ligne de commande). */
  attendreFin(): Promise<void> {
    if (!this.occupee()) return Promise.resolve();
    return new Promise((r) => this.attentes.push(r));
  }

  /**
   * Fermeture de l'app : plus aucun démarrage ; les travaux en cours sont arrêtés et gardés « en attente »
   * pour reprendre au prochain lancement. Résout quand ils sont arrêtés (ou après `delai` ms).
   */
  async fermer(delai = 4000): Promise<void> {
    this.fermee = true;
    clearTimeout(this.minuterieReveil);
    clearInterval(this.minuterieGarde);
    const actifs = [...this.travaux.values()].filter((t) => estActif(t.etat));
    for (const t of actifs) this.arreter(t.id, "fermeture");
    if (actifs.length) {
      await Promise.race([
        new Promise<void>((r) => {
          const verifier = setInterval(() => {
            if (!actifs.some((t) => estActif(t.etat))) {
              clearInterval(verifier);
              r();
            }
          }, 25);
        }),
        new Promise((r) => setTimeout(r, delai)),
      ]);
    }
    // ceux qui n'ont pas répondu à temps sont quand même gardés pour reprendre
    for (const t of actifs) if (estActif(t.etat)) this.remettreEnAttente(t, "Interrompu par la fermeture de l'app : il reprendra au prochain lancement.");
    this.enregistrerMaintenant();
  }

  enregistrerMaintenant(): void {
    clearTimeout(this.minuterieStockage);
    this.minuterieStockage = undefined;
    if (!this.options.stockage) return;
    const tous = this.lister();
    // mêmes règles que la liste : le lot en cours est gardé entier, les erreurs en dernier
    const ecartes = new Set(this.horsHistorique(tous, this.options.historique?.() ?? 1000).map((t) => t.id));
    this.options.stockage.enregistrer({ version: 1, enPause: this.enPause, travaux: tous.filter((t) => !ecartes.has(t.id)) });
  }

  // ---------------------------------------------------------------- fonctionnement

  private restaurer(): void {
    const donnees = this.options.stockage?.charger();
    if (!donnees) return;
    const reprendre = this.options.reprendre?.() ?? true;
    this.enPause = donnees.enPause === true;
    for (const brut of donnees.travaux ?? []) {
      if (!brut?.id || !brut.entree) continue;
      const t = normaliser(brut, this.prochainOrdre);
      if (!estFini(t.etat)) {
        t.lot = null;
        t.disponibleLe = null;
        if (!reprendre) {
          Object.assign(t, { etat: "annule", etape: null, progression: null, finiLe: Date.now() } satisfies Partial<Travail>);
          this.ecrireJournal(t, "Non repris au lancement (réglage « Reprendre au lancement » désactivé).");
        } else if (estActif(t.etat)) {
          // l'app s'est arrêtée brutalement pendant ce travail
          this.remettreEnAttente(t, "Interrompu par un arrêt brutal de l'app : repris au lancement.", false);
        }
      }
      this.travaux.set(t.id, t);
      this.prochainOrdre = Math.max(this.prochainOrdre, Math.ceil(t.ordre) + 1);
    }
    // un arrêt brutal pendant un grand lot a pu laisser plus de travaux terminés que l'historique
    for (const t of this.horsHistorique(this.travaux.values(), this.options.historique?.() ?? Infinity)) this.travaux.delete(t.id);
    const attente = [...this.travaux.values()].filter((t) => t.etat === "attente");
    if (attente.length) {
      const lot = this.lotCourant();
      for (const t of attente) t.lot = lot;
      queueMicrotask(() => this.pomper());
    }
  }

  private remettreEnAttente(t: Travail, message: string, publier = true): void {
    Object.assign(t, { etat: "attente", etape: null, progression: null, reprise: true, debuteLe: null, finiLe: null } satisfies Partial<Travail>);
    this.ecrireJournal(t, message);
    if (publier) this.publier(t, true);
  }

  private lotCourant(): string {
    if (!this.lot) {
      this.lot = { id: randomUUID(), debut: Date.now() };
    }
    return this.lot.id;
  }

  private occupee(): boolean {
    return [...this.travaux.values()].some((t) => !estFini(t.etat));
  }

  private ecrireJournal(t: Travail, message: string): void {
    for (const ligne of message.split(/\r?\n/).filter((l) => l.trim())) t.journal.push(`${horodatage()}  ${ligne}`);
    if (t.journal.length > MAX_JOURNAL) t.journal.splice(0, t.journal.length - MAX_JOURNAL);
  }

  private publier(t: Travail, immediat: boolean): void {
    // seuls les changements d'état vont sur disque : un travail interrompu reprend du début, sa
    // progression n'a pas à être gardée
    if (immediat) this.enregistrerBientot();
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

  private publierEtat(): void {
    this.options.surEtat?.(this.etat());
  }

  /**
   * Écrit la file au plus une fois par intervalle : le premier changement arme l'écriture, les suivants
   * s'y joignent. (Repousser l'écriture à chaque changement ne l'écrirait jamais pendant un lot.)
   */
  private enregistrerBientot(): void {
    if (!this.options.stockage || this.fermee || this.minuterieStockage) return;
    this.minuterieStockage = setTimeout(() => this.enregistrerMaintenant(), this.options.intervalleEnregistrement ?? 1000);
  }

  private pomper(): void {
    if (this.enPause || this.fermee) return;
    const maintenant = Date.now();
    const libres = Math.max(1, Math.floor(this.options.simultanes())) - this.enCours();
    const prets = [...this.travaux.values()]
      .filter((t) => t.etat === "attente")
      .sort((a, b) => a.ordre - b.ordre);
    const disponibles = prets.filter((t) => !t.disponibleLe || t.disponibleLe <= maintenant);
    if (libres > 0) for (const t of disponibles.slice(0, libres)) void this.lancer(t);
    // réveil pour la prochaine nouvelle tentative
    clearTimeout(this.minuterieReveil);
    const prochain = Math.min(...prets.filter((t) => t.disponibleLe && t.disponibleLe > maintenant).map((t) => t.disponibleLe!));
    if (Number.isFinite(prochain)) this.minuterieReveil = setTimeout(() => this.pomper(), prochain - maintenant + 5);
  }

  private arreter(id: string, raison: RaisonArret): void {
    if (!this.raisons.has(id)) this.raisons.set(id, raison);
    this.controleurs.get(id)?.abort();
  }

  /** Chien de garde : arrête les travaux sans activité depuis le délai réglé. */
  private surveillerActivite(): void {
    if (this.minuterieGarde || this.fermee) return;
    const delaiInitial = this.options.inactivite?.() ?? 0;
    const periode = delaiInitial > 0 ? Math.min(1000, Math.max(20, delaiInitial / 4)) : 1000;
    this.minuterieGarde = setInterval(() => {
      const delai = this.options.inactivite?.() ?? 0;
      const actifs = [...this.travaux.values()].filter((t) => estActif(t.etat));
      if (!actifs.length) {
        clearInterval(this.minuterieGarde);
        this.minuterieGarde = undefined;
        return;
      }
      if (!delai) return;
      for (const t of actifs) {
        if (Date.now() - (this.activite.get(t.id) ?? Date.now()) > delai) this.arreter(t.id, "inactivite");
      }
    }, periode);
  }

  private async lancer(t: Travail): Promise<void> {
    const controleur = new AbortController();
    this.controleurs.set(t.id, controleur);
    this.raisons.delete(t.id);
    this.activite.set(t.id, Date.now());
    const nettoyages: Array<() => unknown> = [];
    t.etat = "analyse";
    t.debuteLe = Date.now();
    t.disponibleLe = null;
    if (!t.lot) t.lot = this.lotCourant();
    this.ecrireJournal(t, t.tentative > 1 ? `Démarré (tentative ${t.tentative}).` : "Démarré.");
    this.publier(t, true);
    this.publierEtat();
    this.surveillerActivite();

    const vivant = () => this.activite.set(t.id, Date.now());
    const ctx: ContexteTravail = {
      travail: t,
      signal: controleur.signal,
      etape: (etape, detail = null) => {
        if (controleur.signal.aborted) return;
        vivant();
        t.etat = etape;
        t.etape = detail;
        t.progression = null;
        this.publier(t, true);
      },
      progression: (fraction) => {
        if (controleur.signal.aborted) return;
        vivant();
        t.progression = fraction === null ? null : Math.min(1, Math.max(0, fraction));
        this.publier(t, false);
      },
      info: (libelle, valeur, options = {}) => {
        vivant();
        const existante = t.infos.find((i) => i.libelle === libelle);
        if (existante) existante.valeur = valeur;
        else t.infos.push({ libelle, valeur, ...(options.ligne ? { ligne: true } : {}) });
        this.publier(t, false);
      },
      resume: (texte) => {
        vivant();
        t.resume = texte;
        this.publier(t, false);
      },
      journal: (message) => {
        vivant();
        this.ecrireJournal(t, message);
        this.publier(t, false);
      },
      battement: vivant,
      siEchec: (fn) => nettoyages.push(fn),
    };

    let nouvelleTentative = false;
    try {
      const res = await this.options.executer(ctx);
      if (controleur.signal.aborted) throw Object.assign(new Error("Opération annulée"), { name: "AbortError" });
      t.sorties = res.sorties;
      t.controles = res.controles;
      if (res.resume !== undefined) t.resume = res.resume;
      t.etat = niveauGlobal(res.controles);
      this.ecrireJournal(t, `Terminé : ${t.etat === "ok" ? "prêt" : t.etat === "attention" ? "à vérifier" : "erreur"}.`);
    } catch (e) {
      for (const fn of nettoyages.reverse()) {
        try {
          await fn();
        } catch {
          // nettoyage au mieux
        }
      }
      const raison = this.raisons.get(t.id);
      if (raison === "fermeture") {
        this.remettreEnAttente(t, "Interrompu par la fermeture de l'app : il reprendra au prochain lancement.", false);
      } else if (raison === "inactivite") {
        const minutes = Math.round((this.options.inactivite?.() ?? 0) / 60_000);
        t.etat = "erreur";
        t.codeErreur = "INACTIVITE";
        t.erreur = `Aucune activité depuis ${minutes > 0 ? `${minutes} min` : "trop longtemps"} : le traitement a été arrêté.`;
        this.ecrireJournal(t, t.erreur);
      } else if (raison === "annulation" || controleur.signal.aborted || estAnnulation(e)) {
        t.etat = "annule";
        this.ecrireJournal(t, "Annulé.");
      } else {
        const { message, code, transitoire } = expliquer(e);
        t.erreur = message;
        t.codeErreur = code;
        this.ecrireJournal(t, `Erreur (${code}) : ${message}`);
        const maximum = this.options.tentatives?.() ?? 0;
        if (transitoire && t.tentative <= maximum && !this.fermee) {
          const delai = (this.options.delaiTentative ?? 2000) * 2 ** (t.tentative - 1);
          this.ecrireJournal(t, `Erreur passagère : nouvelle tentative dans ${Math.round(delai / 1000)} s.`);
          Object.assign(t, { etat: "attente", etape: null, progression: null, tentative: t.tentative + 1, disponibleLe: Date.now() + delai } satisfies Partial<Travail>);
          nouvelleTentative = true;
        } else {
          t.etat = "erreur";
        }
      }
    } finally {
      this.controleurs.delete(t.id);
      this.raisons.delete(t.id);
      this.activite.delete(t.id);
      t.etape = null;
      t.progression = null;
      if (estFini(t.etat)) t.finiLe = Date.now();
      this.publier(t, true);
      if (this.aRetirer.delete(t.id)) this.retirer([t.id]);
      if (!nouvelleTentative) this.limiterHistorique();
      this.publierEtat();
      this.pomper();
      this.verifierFinDeLot();
    }
  }

  /** Retire les travaux terminés en trop au-delà de l'historique réglé (voir horsHistorique). */
  private limiterHistorique(): void {
    const ecartes = this.horsHistorique(this.travaux.values(), this.options.historique?.() ?? Infinity);
    if (ecartes.length) this.retirer(ecartes.map((t) => t.id));
  }

  /**
   * Travaux terminés en trop au-delà de `max` : les plus anciens, jamais ceux du lot en cours (son
   * bilan, son compteur et « Relancer les échecs » en ont besoin) ; ils sont élagués à la fin du lot.
   * Les erreurs partent en dernier : une fois le lot fini, elles restent à voir et à relancer.
   */
  private horsHistorique(travaux: Iterable<Travail>, max: number): Travail[] {
    const finis = [...travaux].filter((t) => estFini(t.etat));
    const exces = finis.length - max;
    if (exces <= 0) return [];
    const lot = this.lot?.id;
    const erreur = (t: Travail) => Number(t.etat === "erreur");
    return finis
      .filter((t) => !lot || t.lot !== lot)
      .sort((a, b) => erreur(a) - erreur(b) || (a.finiLe ?? 0) - (b.finiLe ?? 0))
      .slice(0, exces);
  }

  private verifierFinDeLot(): void {
    if (this.occupee()) return;
    const lot = this.lot;
    this.lot = null;
    if (lot && !this.fermee) {
      const travaux = [...this.travaux.values()].filter((t) => t.lot === lot.id);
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
      // le bilan est donné : le lot fini rentre dans l'historique réglé
      this.limiterHistorique();
      this.publierEtat();
    }
    for (const r of this.attentes.splice(0)) r();
  }
}
