/**
 * Assemble les briques du processus principal, sans Electron : réglages, préréglages, file de travaux,
 * sorties, surveillance. Utilisé par l'app (index.ts) et par l'outil en ligne de commande (cli.ts).
 */
import path from "node:path";
import type { Prereglage } from "@commun/prereglage";
import type { Reglages } from "@commun/reglages";
import { EXTENSIONS } from "@commun/traitement";
import type { BilanLot, EtatSurveillance, Origine, Refus, Travail } from "@commun/types";
import { cheminBinaire } from "./binaires";
import { MagasinEtat } from "./etat";
import { developper, estAccepte, nettoyerNom, Sorties } from "./fichiers";
import { journal } from "./journal";
import { Prereglages } from "./prereglages";
import { MagasinReglages } from "./reglages";
import { MemoireTraites, Surveillance } from "./surveillance";
import { traiter } from "./traitement";
import { FileTravaux } from "./travaux";

export interface Rappels {
  surMaj?: (t: Travail) => void;
  surRetrait?: (ids: string[]) => void;
  surFinDeLot?: (bilan: BilanLot) => void;
  surSurveillance?: (etat: EtatSurveillance) => void;
  surPrereglages?: (liste: Prereglage[]) => void;
  surReglages?: (r: Reglages) => void;
}

export type Services = ReturnType<typeof creerServices>;

const echapper = (texte: string) => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Motif des noms produits par un préréglage avec le modèle de nom (« {nom}_{etiquette} » → /^.+_COPIE(-\d+)?\./). */
function motifSortie(modele: string, p: Prereglage): RegExp | null {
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

export function creerServices(dossier: string, rappels: Rappels = {}) {
  const reglages = new MagasinReglages(path.join(dossier, "reglages.json"));
  const etat = new MagasinEtat(path.join(dossier, "etat.json"));
  const prereglages = new Prereglages(path.join(dossier, "prereglages"));
  const sorties = new Sorties();
  const binaire = (nom: Parameters<typeof cheminBinaire>[0]) => cheminBinaire(nom, reglages.lire().binaires);

  const file = new FileTravaux({
    simultanes: () => reglages.lire().traitement.simultanes,
    executer: async (ctx) => {
      const p = prereglages.lire(ctx.travail.prereglageId);
      if (!p) throw new Error(`Préréglage introuvable : ${ctx.travail.prereglageId}`);
      return traiter(ctx, p, { reglages: reglages.lire(), sorties, binaire });
    },
    surMaj: rappels.surMaj,
    surRetrait: rappels.surRetrait,
    surFinDeLot: (bilan) => {
      journal.info(`lot terminé : ${bilan.total} travaux, ${bilan.ok} ok, ${bilan.attention} attention, ${bilan.erreur} erreur, ${bilan.annule} annulés`);
      rappels.surFinDeLot?.(bilan);
    },
  });

  /** Un fichier ressemble-t-il à une sortie de l'app (nom, temporaire, dossier de sortie) ? */
  function estSortie(chemin: string, racine?: string): boolean {
    if (sorties.estProduit(chemin)) return true;
    const r = reglages.lire().sortie;
    if (racine) {
      const segments = path.relative(racine, chemin).split(path.sep);
      if (r.emplacement === "sous-dossier" && segments.includes(nettoyerNom(r.sousDossier))) return true;
    }
    if (r.emplacement === "dossier" && r.dossier && (chemin === r.dossier || chemin.startsWith(`${r.dossier}${path.sep}`))) return true;
    const nom = path.basename(chemin);
    return prereglages.lister().some((p) => motifSortie(r.modele, p)?.test(nom));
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
    const ajoutes = fichiers.map(
      (f) => file.ajouter({ entree: f.chemin, taille: f.taille, prereglageId: p.id, prereglageNom: p.nom, origine }).id,
    );
    if (ajoutes.length) journal.info(`${ajoutes.length} fichier(s) ajouté(s) avec « ${p.nom} » (${origine})`);
    if (refus.length) journal.attention("fichiers refusés", refus);
    return { ajoutes, refus };
  }

  const memoire = new MemoireTraites(path.join(dossier, "surveillance.json"));
  const surveillance = new Surveillance({
    accepte: (chemin) => estAccepte(chemin, EXTENSIONS),
    ignore: (chemin, racine) => estSortie(chemin, racine),
    surFichier: (chemin, taille, prereglageId) => {
      const p = prereglages.lireOuPremier(prereglageId);
      file.ajouter({ entree: chemin, taille, prereglageId: p.id, prereglageNom: p.nom, origine: "surveillance" });
    },
    surEtat: (e) => {
      etat.modifier((x) => {
        x.surveillance = e.active && e.dossier && e.prereglageId ? { dossier: e.dossier, prereglageId: e.prereglageId } : null;
      });
      rappels.surSurveillance?.(e);
    },
    memoire,
  });

  /** Reprend la surveillance du dernier lancement si son dossier existe encore. */
  async function reprendreSurveillance(): Promise<void> {
    const s = etat.lire().surveillance;
    if (!s) return;
    try {
      await surveillance.demarrer(s.dossier, prereglages.lireOuPremier(s.prereglageId).id);
    } catch (e) {
      journal.attention("surveillance non reprise", e);
    }
  }

  if (rappels.surPrereglages) prereglages.surChangement(rappels.surPrereglages);
  if (rappels.surReglages) reglages.surChangement(rappels.surReglages);
  // Plus de travaux simultanés : les travaux en attente démarrent sans attendre la fin d'un autre.
  reglages.surChangement(() => file.reprendre());

  return { reglages, etat, prereglages, sorties, file, surveillance, memoire, binaire, ajouterFichiers, estSortie, reprendreSurveillance };
}
