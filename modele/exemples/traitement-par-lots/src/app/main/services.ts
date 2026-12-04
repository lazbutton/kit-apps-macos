/**
 * Assemble les briques de l'app, sans Electron : préréglages, file de travaux (persistante), fichiers
 * (entrées, sorties), outils externes, processus isolés, dossier surveillé. Utilisé par l'app (index.ts),
 * par l'outil en ligne de commande (cli.ts) et par les tests.
 */
import path from "node:path";
import type { Reglages } from "@app/commun/reglages";
import { BINAIRES, EXTENSIONS, SCHEMA_PREREGLAGE, type ParametresPrereglage } from "@app/commun/traitement";
import type { Refus } from "@briques/fichiers/commun/types";
import { developper, estAccepte, nettoyerNom, Sorties } from "@briques/fichiers/main/fichiers";
import type { BilanLot, EtatFile, Origine, Travail } from "@briques/file-de-travaux/commun/types";
import { FileTravaux, type DonneesFile, type StockageFile } from "@briques/file-de-travaux/main/travaux";
import { creerOutils } from "@briques/outils-externes/main/binaires";
import { GardienOutils } from "@briques/outils-externes/main/gardien";
import { observerProcessus } from "@briques/outils-externes/main/processus";
import type { Prereglage } from "@briques/prereglages/commun/prereglage";
import { Prereglages } from "@briques/prereglages/main/prereglages";
import { PoolTravailleurs, type Lanceur } from "@briques/processus-isoles/main/pool";
import type { EtatSurveillance } from "@briques/surveillance/commun/types";
import { MemoireTraites, Surveillance } from "@briques/surveillance/main/surveillance";
import { ErreurApp } from "@principal/erreurs";
import { MagasinEtat } from "@principal/etat";
import { journal } from "@principal/journal";
import { MagasinReglages } from "@principal/reglages";
import { ecrireJson, lireJson } from "@principal/stockage";
import { traiter, type DonneesTravail } from "./traitement";

/** Préréglages livrés avec l'app (ressources/prereglages/*.json), embarqués à la construction. */
const PREREGLAGES_INTEGRES = import.meta.glob("../../../ressources/prereglages/*.json", { eager: true, import: "default" }) as Record<string, unknown>;

export interface Rappels {
  surMaj?: (t: Travail) => void;
  surRetrait?: (ids: string[]) => void;
  surFinDeLot?: (bilan: BilanLot) => void;
  surEtatFile?: (etat: EtatFile) => void;
  surSurveillance?: (etat: EtatSurveillance) => void;
}

export interface OptionsServices {
  /** Lance un processus de traitement isolé (utilityProcess dans l'app) ; sans lui, tout tourne ici. */
  lanceur?: Lanceur;
  /**
   * Garder la file entre deux lancements (userData/travaux.json) et noter les temporaires pour les
   * supprimer après un arrêt brutal. Faux pour l'outil en ligne de commande, qui ne doit pas toucher à
   * l'état de l'app (elle tourne peut-être en même temps).
   */
  persister?: boolean;
  /** Arrêter les outils externes encore en cours si ce processus disparaît brutalement (voir gardien.ts). */
  gardien?: boolean;
  /** Réglages et mémoire du cœur (dans l'app) ; par défaut, ceux du dossier, en lecture seule pour la mémoire. */
  reglages?: MagasinReglages;
  etat?: MagasinEtat;
}

export type Services = ReturnType<typeof creerServices>;

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Motif des noms produits par un préréglage avec le modèle de nom (« {nom}_{etiquette} » → /^.+_COPIE(-\d+)?\./). */
function motifSortie(modele: string, p: Pick<Prereglage, "etiquette" | "nom">): RegExp | null {
  const [avant, apres = ""] = modele.split("{nom}");
  const jeton = (t: string) =>
    echapper(t)
      .replace(/\\\{etiquette\\\}/g, echapper(p.etiquette))
      .replace(/\\\{prereglage\\\}/g, echapper(nettoyerNom(p.nom)))
      .replace(/\\\{date\\\}/g, "\\d{4}-\\d{2}-\\d{2}")
      .replace(/\\\{heure\\\}/g, "\\d{2}h\\d{2}")
      .replace(/\\\{\w+\\\}/g, ".*");
  if (!avant && !apres) return null;
  return new RegExp(`^${jeton(avant)}.+${jeton(apres)}(-\\d+)?(\\.|$)`);
}

/** Relit travaux.json : une entrée abîmée est écartée, les champs manquants sont complétés par la file. */
function lireFile(fichier: string): DonneesFile | undefined {
  const brut = lireJson(fichier) as Partial<DonneesFile> | undefined;
  if (!brut || typeof brut !== "object" || !Array.isArray(brut.travaux)) return undefined;
  const travaux = brut.travaux.filter((t): t is Travail => !!t && typeof t === "object" && typeof t.id === "string" && typeof t.entree === "string");
  return { version: 1, enPause: brut.enPause === true, travaux };
}

export function creerServices(dossier: string, rappels: Rappels = {}, options: OptionsServices = {}) {
  const persister = options.persister !== false;
  const reglages = options.reglages ?? new MagasinReglages(path.join(dossier, "reglages.json"));
  const r = (): Reglages => reglages.lire();
  const etat = options.etat ?? new MagasinEtat(persister ? path.join(dossier, "etat.json") : null);
  const prereglages = new Prereglages<ParametresPrereglage>(path.join(dossier, "prereglages"), { schema: SCHEMA_PREREGLAGE, integres: PREREGLAGES_INTEGRES });
  const sorties = new Sorties(persister ? path.join(dossier, "temporaires.json") : undefined);
  // Fichiers partiels laissés par un arrêt brutal au lancement précédent : supprimés avant tout travail.
  const orphelins = sorties.nettoyerOrphelins();
  if (orphelins) journal.info(`${orphelins} fichier(s) temporaire(s) d'un arrêt brutal supprimé(s)`);

  const outils = creerOutils(BINAIRES);
  const binaire = (nom: keyof typeof BINAIRES) => outils.chemin(nom, r().binaires);
  const gardien = options.gardien ? new GardienOutils() : null;
  if (gardien) {
    gardien.demarrer();
    // outils lancés ici même (traitement sans isolation, outils du principal)
    observerProcessus((evenement, pid) => {
      if (evenement === "lance") gardien.ajouter(pid);
      else if (evenement === "fini") gardien.retirer(pid);
    });
  }
  const pool = options.lanceur
    ? new PoolTravailleurs(options.lanceur, sorties, {
        journal: (m) => journal.attention(m),
        surOutil: (pid, present) => (present ? gardien?.ajouter(pid) : gardien?.retirer(pid)),
      })
    : null;
  const fichierFile = path.join(dossier, "travaux.json");
  const stockage: StockageFile | undefined = persister ? { charger: () => lireFile(fichierFile), enregistrer: (d) => ecrireJson(fichierFile, d) } : undefined;

  const file = new FileTravaux({
    simultanes: () => r().traitement.simultanes,
    tentatives: () => r().traitement.tentatives,
    inactivite: () => (r().traitement.inactiviteMin ?? 0) * 60_000,
    historique: () => r().avance.historique,
    reprendre: () => r().avance.reprendre,
    stockage,
    executer: async (ctx) => {
      const p = prereglages.lire(ctx.travail.prereglageId);
      if (!p) {
        throw new ErreurApp(`Préréglage « ${ctx.travail.prereglageNom} » introuvable : relancez ce fichier avec un autre préréglage.`, "PREREGLAGE");
      }
      const donnees: DonneesTravail = { prereglage: p, reglages: r() };
      if (pool && donnees.reglages.avance.isoler) return pool.executer(ctx, donnees);
      return traiter(ctx, donnees.prereglage, { reglages: donnees.reglages, sorties, binaire });
    },
    surMaj: rappels.surMaj,
    surRetrait: rappels.surRetrait,
    surEtat: rappels.surEtatFile,
    surFinDeLot: (bilan) => {
      journal.info(`lot terminé : ${bilan.total} travaux, ${bilan.ok} prêts, ${bilan.attention} à vérifier, ${bilan.erreur} erreurs, ${bilan.annule} annulés`);
      rappels.surFinDeLot?.(bilan);
    },
  });

  /** Un fichier ressemble-t-il à une sortie de l'app (nom, temporaire, dossier de sortie) ? */
  function estSortie(chemin: string, racine?: string): boolean {
    if (sorties.estProduit(chemin)) return true;
    const s = r().sortie;
    if (racine) {
      const segments = path.relative(racine, chemin).split(path.sep);
      if (s.emplacement === "sous-dossier" && segments.includes(nettoyerNom(s.sousDossier))) return true;
    }
    if (s.emplacement === "dossier" && s.dossier && (chemin === s.dossier || chemin.startsWith(`${s.dossier}${path.sep}`))) return true;
    const nom = path.basename(chemin);
    return prereglages.lister().some((p) => motifSortie(s.modele, p)?.test(nom));
  }

  async function ajouterFichiers(chemins: readonly string[], prereglageId: string, origine: Origine): Promise<{ ajoutes: string[]; refus: Refus[] }> {
    const p = prereglages.lire(prereglageId);
    if (!p) throw new Error("Préréglage introuvable : choisissez-en un dans la barre latérale.");
    // Dans un dossier déposé, les sorties d'un traitement précédent sont ignorées ; un fichier choisi
    // explicitement est traité, sauf s'il est en cours d'écriture par l'app.
    const { fichiers, refus } = await developper(chemins, {
      extensions: EXTENSIONS,
      ignorer: (c, racine) => sorties.estProduit(c) || (racine !== undefined && estSortie(c, racine)),
    });
    const ajoutes: string[] = [];
    for (const f of fichiers) {
      const t = file.ajouter({ entree: f.chemin, taille: f.taille, prereglageId: p.id, prereglageNom: p.nom, origine });
      if (t) ajoutes.push(t.id);
      else refus.push({ chemin: f.chemin, raison: "déjà dans la file avec ce préréglage" });
    }
    if (ajoutes.length) journal.info(`${ajoutes.length} fichier(s) ajouté(s) avec « ${p.nom} » (${origine})`);
    if (refus.length) journal.attention("fichiers refusés", refus);
    return { ajoutes, refus };
  }

  const memoire = new MemoireTraites(persister ? path.join(dossier, "surveillance.json") : null);
  const surveillance = new Surveillance({
    accepte: (chemin) => estAccepte(chemin, EXTENSIONS),
    ignore: (chemin, racine) => estSortie(chemin, racine),
    stabiliteMs: () => r().surveillance.stabiliteS * 1000,
    scrutation: () => r().surveillance.scrutation,
    surFichier: (chemin, taille, prereglageId) => {
      const p = prereglages.lireOuPremier(prereglageId);
      file.ajouter({ entree: chemin, taille, prereglageId: p.id, prereglageNom: p.nom, origine: "surveillance" });
    },
    surEtat: (e) => {
      // mémorisé pour reprendre au prochain lancement
      etat.ecrire("surveillance", e.active && e.dossier && e.prereglageId ? { dossier: e.dossier, prereglageId: e.prereglageId } : null);
      rappels.surSurveillance?.(e);
    },
    memoire,
  });

  /**
   * Reprend la surveillance du dernier lancement ; les fichiers arrivés entre-temps sont traités. Un volume
   * pas encore monté (NAS à l'ouverture de session) est attendu.
   */
  async function reprendreSurveillance(): Promise<void> {
    const s = etat.lire<{ dossier: string; prereglageId: string } | null>("surveillance");
    if (!s) return;
    try {
      await surveillance.demarrer(s.dossier, prereglages.lireOuPremier(s.prereglageId).id, { existants: "traiter", attendre: true });
    } catch (e) {
      journal.attention("surveillance non reprise", e);
    }
  }

  /** Fermeture : les travaux en cours sont arrêtés et gardés pour reprendre ; tout est écrit sur disque. */
  async function fermer(): Promise<void> {
    await file.fermer();
    pool?.fermer();
    gardien?.arreter();
    sorties.enregistrer(true);
    memoire.enregistrer();
    etat.enregistrer();
    await surveillance.liberer();
  }

  // Plus de travaux simultanés : les travaux en attente démarrent sans attendre la fin d'un autre.
  reglages.surChangement(() => file.reprendre());

  return { reglages, etat, prereglages, sorties, file, pool, gardien, outils, surveillance, memoire, binaire, ajouterFichiers, estSortie, reprendreSurveillance, fermer };
}
