/**
 * Processus de traitement isolés (côté principal). Chaque travail s'exécute dans un processus à part :
 *  - un plantage, une boucle infinie ou une fuite de mémoire dans le traitement n'atteint pas l'app ;
 *  - l'annulation est garantie : sans réponse dans le délai, le processus est tué, avec les outils qu'il
 *    avait lancés (ffmpeg…), ses fichiers temporaires sont supprimés et ses noms réservés libérés ;
 *  - les processus sont réutilisés, renouvelés après quelques dizaines de travaux, arrêtés s'ils restent
 *    inactifs, et relancés après un plantage.
 * Indépendant d'Electron : le Lanceur fournit le processus (utilityProcess dans l'app, canal en mémoire
 * dans les tests).
 */
import type { Sorties } from "@briques/fichiers/main/fichiers";
import type { ContexteTravail, ResultatTravail } from "@briques/file-de-travaux/main/travaux";
import { tuerGroupe } from "@briques/outils-externes/main/processus";
import { deserialiser, erreurAnnulation, ErreurApp, serialiser } from "@principal/erreurs";
import type { DepuisTravailleur, VersTravailleur } from "./protocole";

/** Un processus de traitement, quelle que soit sa nature. */
export interface ProcessusTravailleur {
  envoyer(message: VersTravailleur): void;
  surMessage(fn: (message: DepuisTravailleur) => void): void;
  /** Appelée une fois, quand le processus s'est arrêté (code de sortie, ou null). */
  surSortie(fn: (code: number | null) => void): void;
  /** Arrêt immédiat (SIGKILL). */
  tuer(): void;
}

export type Lanceur = () => ProcessusTravailleur;

export interface OptionsPool {
  /** Travaux après lesquels un processus est remplacé (limite les fuites de mémoire). */
  recyclerApres?: number;
  /** Délai laissé au traitement pour s'arrêter proprement après une annulation (ms). */
  delaiArret?: number;
  /** Délai de démarrage d'un processus (ms). */
  delaiDemarrage?: number;
  /** Un processus inactif depuis ce délai est arrêté (ms). */
  inactifApres?: number;
  journal?: (message: string) => void;
  /** Un outil externe a démarré ou s'est arrêté dans un processus de traitement (pour le gardien). */
  surOutil?: (pid: number, present: boolean) => void;
}

interface TravailEnCours {
  id: string;
  ctx: ContexteTravail;
  ok: (r: ResultatTravail) => void;
  ko: (e: unknown) => void;
  temporaires: Set<string>;
  reservations: Set<string>;
  pids: Set<number>;
  annule: boolean;
  minuterieArret?: NodeJS.Timeout;
}

interface Ouvrier {
  numero: number;
  proc: ProcessusTravailleur;
  pret: Promise<boolean>;
  vivant: boolean;
  /** Réservé pour un travail (dès le choix, avant même l'envoi : deux travaux ne prennent pas le même). */
  occupe: boolean;
  /** En cours d'arrêt (renouvellement, inactivité, fermeture) : il ne reçoit plus de travail. */
  retire: boolean;
  travail: TravailEnCours | null;
  faits: number;
  minuterieInactif?: NodeJS.Timeout;
}

export class PoolTravailleurs {
  private ouvriers = new Set<Ouvrier>();
  private compteur = 0;
  private ferme = false;

  constructor(
    private lanceur: Lanceur,
    private sorties: Sorties,
    private options: OptionsPool = {},
  ) {}

  /** Nombre de processus de traitement en vie (diagnostic). */
  taille(): number {
    return this.ouvriers.size;
  }

  /** Exécute un travail dans un processus isolé ; `donnees` (clonable) est transmis à la fonction de traitement. */
  async executer(ctx: ContexteTravail, donnees: unknown): Promise<ResultatTravail> {
    if (this.ferme) throw new ErreurApp("L'app se ferme.", "FERMETURE");
    if (ctx.signal.aborted) throw erreurAnnulation();
    const ouvrier = await this.ouvrierLibre();
    return new Promise<ResultatTravail>((ok, ko) => {
      const en: TravailEnCours = {
        id: ctx.travail.id,
        ctx,
        ok,
        ko,
        temporaires: new Set(),
        reservations: new Set(),
        pids: new Set(),
        annule: false,
      };
      ouvrier.travail = en;
      const surAbandon = () => {
        en.annule = true;
        ouvrier.proc.envoyer({ type: "annuler", id: en.id });
        en.minuterieArret = setTimeout(() => {
          this.options.journal?.(`traitement ${ouvrier.numero} : pas d'arrêt après l'annulation, processus arrêté de force`);
          this.tuer(ouvrier);
        }, this.options.delaiArret ?? 5000);
      };
      if (ctx.signal.aborted) surAbandon();
      else ctx.signal.addEventListener("abort", surAbandon, { once: true });
      ouvrier.proc.envoyer({ type: "travail", travail: structuredClone({ ...ctx.travail }), donnees });
    });
  }

  /** Arrête tous les processus (fermeture de l'app). */
  fermer(): void {
    this.ferme = true;
    for (const o of [...this.ouvriers]) this.tuer(o);
  }

  // ---------------------------------------------------------------- processus

  private async ouvrierLibre(): Promise<Ouvrier> {
    const o = [...this.ouvriers].find((x) => x.vivant && !x.retire && !x.occupe) ?? this.demarrer();
    o.occupe = true;
    clearTimeout(o.minuterieInactif);
    if (!(await o.pret)) {
      o.occupe = false;
      this.tuer(o);
      throw new ErreurApp("Le processus de traitement n'a pas pu démarrer.", "DEMARRAGE", { transitoire: true });
    }
    return o;
  }

  private demarrer(): Ouvrier {
    const proc = this.lanceur();
    const numero = ++this.compteur;
    let signalerPret: (pret: boolean) => void = () => {};
    const pret = new Promise<boolean>((r) => (signalerPret = r));
    const delai = setTimeout(() => signalerPret(false), this.options.delaiDemarrage ?? 15_000);
    const o: Ouvrier = { numero, proc, pret, vivant: true, occupe: false, retire: false, travail: null, faits: 0 };
    this.ouvriers.add(o);
    proc.surMessage((m) => {
      if (m.type === "pret") {
        clearTimeout(delai);
        signalerPret(true);
      } else this.recevoir(o, m);
    });
    proc.surSortie((code) => {
      clearTimeout(delai);
      signalerPret(false);
      void this.surArret(o, code);
    });
    return o;
  }

  private recevoir(o: Ouvrier, m: DepuisTravailleur): void {
    const en = o.travail;
    if (m.type === "requete") {
      void this.repondre(o, m);
      return;
    }
    if (!en || ("id" in m && m.id !== en.id)) return;
    switch (m.type) {
      case "contexte": {
        const fn = en.ctx[m.appel] as (...args: unknown[]) => void;
        fn(...m.args);
        break;
      }
      case "processus":
        if (m.present) en.pids.add(m.pid);
        else en.pids.delete(m.pid);
        this.options.surOutil?.(m.pid, m.present);
        break;
      case "fin":
        this.terminer(o, () => en.ok(m.resultat));
        break;
      case "echec":
        this.terminer(o, () => en.ko(deserialiser(m.erreur)));
        break;
    }
  }

  /** Services du principal demandés par le traitement : réservation des noms et registre des temporaires. */
  private async repondre(o: Ouvrier, m: Extract<DepuisTravailleur, { type: "requete" }>): Promise<void> {
    const en = o.travail;
    try {
      let valeur: unknown;
      const [a, b, c, d, e] = m.args as [string, string, string, never, unknown];
      switch (m.methode) {
        case "reserver":
          valeur = this.sorties.reserverSync(a, b, c, d, Array.isArray(e) ? e.filter((x): x is string => typeof x === "string") : []);
          en?.reservations.add(valeur as string);
          break;
        case "liberer":
          this.sorties.liberer(a, b as unknown as boolean);
          en?.reservations.delete(a);
          break;
        case "noterTemporaire":
          this.sorties.noterTemporaire(a);
          en?.temporaires.add(a);
          break;
        case "oublierTemporaire":
          this.sorties.oublierTemporaire(a);
          en?.temporaires.delete(a);
          break;
      }
      o.proc.envoyer({ type: "reponse", n: m.n, valeur });
    } catch (e) {
      o.proc.envoyer({ type: "reponse", n: m.n, erreur: serialiser(e) });
    }
  }

  private terminer(o: Ouvrier, regler: () => void): void {
    const en = o.travail;
    if (en) clearTimeout(en.minuterieArret);
    o.travail = null;
    o.occupe = false;
    o.faits++;
    regler();
    if (this.ferme || o.faits >= (this.options.recyclerApres ?? 25)) this.tuer(o);
    else this.armerInactivite(o);
  }

  private armerInactivite(o: Ouvrier): void {
    clearTimeout(o.minuterieInactif);
    o.minuterieInactif = setTimeout(() => {
      if (!o.occupe) this.tuer(o);
    }, this.options.inactifApres ?? 60_000);
  }

  /** Arrête les outils lancés par un travail (avec leurs sous-processus). */
  private tuerOutils(en: TravailEnCours): void {
    for (const pid of en.pids) {
      tuerGroupe(pid, "SIGKILL");
      this.options.surOutil?.(pid, false);
    }
    en.pids.clear();
  }

  private tuer(o: Ouvrier): void {
    o.retire = true;
    if (o.travail) this.tuerOutils(o.travail);
    clearTimeout(o.minuterieInactif);
    if (o.vivant) o.proc.tuer();
  }

  /** Le processus s'est arrêté : si un travail tournait, on nettoie derrière lui et on le déclare. */
  private async surArret(o: Ouvrier, code: number | null): Promise<void> {
    if (!o.vivant) return;
    o.vivant = false;
    this.ouvriers.delete(o);
    clearTimeout(o.minuterieInactif);
    const en = o.travail;
    o.travail = null;
    if (!en) return;
    clearTimeout(en.minuterieArret);
    this.tuerOutils(en);
    await this.sorties.supprimerTemporaires(en.temporaires);
    for (const r of en.reservations) this.sorties.liberer(r, false);
    if (en.annule || this.ferme) {
      en.ko(erreurAnnulation());
    } else {
      this.options.journal?.(`traitement ${o.numero} arrêté brutalement (code ${code ?? "?"}) pendant ${en.ctx.travail.nom}`);
      en.ko(
        new ErreurApp(`Le traitement s'est arrêté brutalement (code ${code ?? "inconnu"}) : les fichiers partiels ont été supprimés.`, "ARRET_BRUTAL", {
          transitoire: true,
        }),
      );
    }
  }
}
