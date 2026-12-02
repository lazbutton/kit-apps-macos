/**
 * Cœur d'un processus de traitement isolé : reçoit un travail, l'exécute avec la fonction de traitement
 * de l'app et rend compte au principal (étapes, progression, journal, résultat ou erreur). Les noms de
 * sortie sont réservés par le principal (deux travaux ne prennent jamais le même) et chaque temporaire y
 * est noté avant d'être créé, pour être supprimé si ce processus s'arrête brutalement.
 * Sans Electron : testé par vitest sur un canal en mémoire.
 */
import fsp from "node:fs/promises";
import path from "node:path";
import { cheminBinaire } from "../binaires";
import type { FonctionTraitement } from "../environnement";
import { deserialiser, serialiser } from "../erreurs";
import { cheminTemporaire, verifierEspace, type SortiesTraitement } from "../fichiers";
import { observerProcessus } from "../processus";
import type { ContexteTravail } from "../travaux";
import type { AppelContexte, Canal, DepuisTravailleur, MethodeDistante, VersTravailleur } from "./protocole";

const INTERVALLE_PROGRESSION = 50;

export function demarrerTravailleur(
  canal: Canal<VersTravailleur, DepuisTravailleur>,
  traiter: FonctionTraitement,
  options: { suivreProcessus?: boolean } = {},
): void {
  const controleurs = new Map<string, AbortController>();
  const attentes = new Map<number, { ok: (v: unknown) => void; ko: (e: Error) => void }>();
  let numero = 0;
  let travailCourant: string | null = null;

  const appeler = <T>(methode: MethodeDistante, ...args: unknown[]): Promise<T> =>
    new Promise<T>((ok, ko) => {
      const n = ++numero;
      attentes.set(n, { ok: ok as (v: unknown) => void, ko });
      canal.envoyer({ type: "requete", n, methode, args });
    });

  // Les outils lancés sont signalés au principal : il les arrête si ce processus meurt.
  if (options.suivreProcessus) {
    observerProcessus((evenement, pid) => {
      const id = travailCourant;
      if (!id) return;
      if (evenement === "activite") canal.envoyer({ type: "contexte", id, appel: "battement", args: [] });
      else canal.envoyer({ type: "processus", id, pid, present: evenement === "lance" });
    });
  }

  canal.recevoir((m) => {
    if (m.type === "reponse") {
      const attente = attentes.get(m.n);
      attentes.delete(m.n);
      if (!attente) return;
      if (m.erreur) attente.ko(deserialiser(m.erreur));
      else attente.ok(m.valeur);
    } else if (m.type === "annuler") {
      controleurs.get(m.id)?.abort();
    } else if (m.type === "travail") {
      void executer(m);
    }
  });
  canal.envoyer({ type: "pret" });

  async function executer(m: Extract<VersTravailleur, { type: "travail" }>): Promise<void> {
    const id = m.travail.id;
    const controleur = new AbortController();
    controleurs.set(id, controleur);
    travailCourant = id;
    const nettoyages: Array<() => unknown> = [];
    const transmettre = (appel: AppelContexte, ...args: unknown[]) => canal.envoyer({ type: "contexte", id, appel, args });

    // La progression peut changer des milliers de fois par seconde : on n'en garde qu'une toutes les 50 ms.
    let derniereEnvoi = 0;
    let enAttente: { valeur: number | null } | null = null;
    let minuterie: NodeJS.Timeout | undefined;
    const progression = (fraction: number | null) => {
      const maintenant = Date.now();
      if (maintenant - derniereEnvoi >= INTERVALLE_PROGRESSION) {
        derniereEnvoi = maintenant;
        transmettre("progression", fraction);
        return;
      }
      enAttente = { valeur: fraction };
      minuterie ??= setTimeout(() => {
        minuterie = undefined;
        if (enAttente) transmettre("progression", enAttente.valeur);
        enAttente = null;
        derniereEnvoi = Date.now();
      }, INTERVALLE_PROGRESSION);
    };
    const viderProgression = () => {
      clearTimeout(minuterie);
      minuterie = undefined;
      enAttente = null;
    };

    const ctx: ContexteTravail = {
      travail: m.travail,
      signal: controleur.signal,
      etape: (etape, detail = null) => {
        viderProgression();
        transmettre("etape", etape, detail);
      },
      progression,
      info: (libelle, valeur, opts) => transmettre("info", libelle, valeur, opts),
      resume: (texte) => transmettre("resume", texte),
      journal: (message) => transmettre("journal", message),
      battement: () => transmettre("battement"),
      siEchec: (fn) => nettoyages.push(fn),
    };

    const sorties: SortiesTraitement = {
      reserver: (dossier, base, extension, politique) => appeler<string>("reserver", dossier, base, extension, politique),
      preparer: async (chemin, opts = {}) => {
        const dossier = path.dirname(chemin);
        await fsp.mkdir(dossier, { recursive: true });
        if (opts.tailleEstimee) await verifierEspace(dossier, opts.tailleEstimee);
        const temporaire = cheminTemporaire(chemin);
        await appeler("noterTemporaire", temporaire);
        return {
          temporaire,
          finaliser: async () => {
            await fsp.rename(temporaire, chemin);
            await appeler("oublierTemporaire", temporaire);
            await appeler("liberer", chemin, true);
            return chemin;
          },
          abandonner: async () => {
            await fsp.rm(temporaire, { force: true });
            await appeler("oublierTemporaire", temporaire);
            await appeler("liberer", chemin, false);
          },
        };
      },
    };

    try {
      const resultat = await traiter(ctx, m.prereglage, {
        reglages: m.reglages,
        sorties,
        binaire: (nom) => cheminBinaire(nom, m.reglages.binaires),
      });
      viderProgression();
      canal.envoyer({ type: "fin", id, resultat });
    } catch (e) {
      viderProgression();
      for (const fn of nettoyages.reverse()) {
        try {
          await fn();
        } catch {
          // nettoyage au mieux
        }
      }
      canal.envoyer({ type: "echec", id, erreur: serialiser(e) });
    } finally {
      controleurs.delete(id);
      if (travailCourant === id) travailCourant = null;
    }
  }
}
