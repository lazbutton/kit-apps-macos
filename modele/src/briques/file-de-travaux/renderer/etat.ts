/**
 * État de la file de travaux dans l'interface : travaux, état de la file, bilan du dernier lot, travail
 * choisi et filtre. chargerTravaux() lit l'état initial, brancherTravaux() s'abonne aux événements (à
 * appeler depuis ModuleApp.charger et ModuleApp.brancher).
 */
import { useMemo } from "react";
import type { Refus } from "@briques/fichiers/commun/types";
import { cheminCourt, pluriel } from "@commun/format";
import { appeler, appelerDe, ecouterDe } from "@interface/api";
import { ouvrirMenu } from "@interface/composants/menu";
import { infos } from "@interface/etat/coeur";
import { creerMagasin, creerMagasinMemorise, useMagasin } from "@interface/etat/magasin";
import { toast } from "@interface/etat/toasts";
import type { EvenementsTravaux, RequetesTravaux } from "../commun/contrat";
import { estActif, estFini, type BilanLot, type EtatFile, type Travail } from "../commun/types";

/** Requêtes de la brique (canaux « travaux:… », « file:… »). */
export const appelerTravaux = appelerDe<RequetesTravaux>();
const ecouter = ecouterDe<EvenementsTravaux>();

export const travaux = creerMagasin<Travail[]>([]);
export const etatFile = creerMagasin<EtatFile>({ enPause: false, lot: null });
/** Bilan du dernier lot terminé (durée), jusqu'au lot suivant. */
export const dernierBilan = creerMagasin<BilanLot | null>(null);
/** Travail choisi dans la file (son rapport s'affiche dans l'inspecteur). */
export const selection = creerMagasin<string | null>(null);

/** Filtres de la file, par résultat (les compteurs de la carte du lot). */
export type Filtre = "tous" | "actifs" | "ok" | "attention" | "erreur";

/** Filtre choisi, mémorisé. */
export const affichageFile = creerMagasinMemorise("file", { filtre: "tous" as Filtre });

const FILTRES: Record<Filtre, (t: Travail) => boolean> = {
  tous: () => true,
  actifs: (t) => !estFini(t.etat),
  ok: (t) => t.etat === "ok",
  attention: (t) => t.etat === "attention",
  erreur: (t) => t.etat === "erreur",
};

export type Comptes = Record<Filtre | "annules", number>;

/** Travaux du filtre choisi, et le nombre de travaux de chaque filtre. */
export function useTravauxFiltres(): { liste: Travail[]; filtre: Filtre; comptes: Comptes } {
  const tous = useMagasin(travaux);
  const memorise = useMagasin(affichageFile).filtre;
  // un filtre mémorisé par une version précédente peut ne plus exister
  const filtre: Filtre = memorise in FILTRES ? memorise : "tous";
  return useMemo(() => {
    const comptes: Comptes = { tous: tous.length, actifs: 0, ok: 0, attention: 0, erreur: 0, annules: 0 };
    for (const t of tous) {
      if (FILTRES.actifs(t)) comptes.actifs++;
      else if (t.etat === "annule") comptes.annules++;
      else comptes[t.etat as "ok" | "attention" | "erreur"]++;
    }
    return { liste: filtre === "tous" ? tous : tous.filter(FILTRES[filtre]), filtre, comptes };
  }, [tous, filtre]);
}

/** Choisit un filtre ; choisir de nouveau le filtre actif revient à « Tous ». */
export const choisirFiltre = (filtre: Filtre): void => affichageFile.ecrire((a) => ({ ...a, filtre: a.filtre === filtre ? "tous" : filtre }));

/**
 * Avancement du lot en cours, de 0 à 1 : les octets des fichiers terminés, plus la part déjà traitée des
 * fichiers en cours (la barre avance en continu, pas seulement à la fin de chaque fichier).
 */
export function avancementLot(lot: NonNullable<EtatFile["lot"]>, liste: readonly Travail[]): number {
  if (lot.octets <= 0) return lot.total ? lot.termines / lot.total : 0;
  let octets = lot.octetsTermines;
  for (const t of liste) if (t.lot === lot.id && t.etat === "traitement" && t.progression !== null) octets += t.taille * t.progression;
  return Math.min(1, octets / lot.octets);
}

/** Le travail est-il en attente d'une nouvelle tentative (après une erreur passagère) ? */
export const enAttenteDeTentative = (t: Travail): boolean => t.etat === "attente" && t.disponibleLe !== null && t.tentative > 1;

export const estOccupe = (t: Travail): boolean => estActif(t.etat) || t.etat === "attente";

// ------------------------------------------------------------------ chargement et abonnements

export async function chargerTravaux(): Promise<void> {
  const r = await appelerTravaux("travaux:lister");
  if (!r) return;
  travaux.ecrire(r.travaux);
  etatFile.ecrire(r.etat);
}

/** Applique un lot de mises à jour (une seule écriture, donc un seul rendu, même pour des milliers de travaux). */
function fusionnerTravaux(liste: Travail[], maj: Travail[]): Travail[] {
  const index = new Map(liste.map((t, i) => [t.id, i]));
  const suivante = liste.slice();
  let ordreChange = false;
  for (const t of maj) {
    const i = index.get(t.id);
    if (i === undefined) {
      index.set(t.id, suivante.length);
      suivante.push(t);
      ordreChange = true;
    } else {
      if (suivante[i].ordre !== t.ordre) ordreChange = true;
      suivante[i] = t;
    }
  }
  return ordreChange ? suivante.sort((a, b) => a.ordre - b.ordre) : suivante;
}

export function brancherTravaux(): () => void {
  const arrets = [
    ecouter("travaux:maj", (maj) => travaux.ecrire((liste) => fusionnerTravaux(liste, maj))),
    ecouter("travaux:retires", (ids) => {
      const retires = new Set(ids);
      travaux.ecrire((liste) => liste.filter((t) => !retires.has(t.id)));
      if (retires.has(selection.lire() ?? "")) selection.ecrire(null);
    }),
    ecouter("file:etat", (e) => etatFile.ecrire(e)),
    ecouter("lot:termine", (b) => dernierBilan.ecrire(b)),
  ];
  return () => arrets.forEach((arreter) => arreter());
}

// ------------------------------------------------------------------ actions sur la file

function signalerRefus(refus: Refus[]): void {
  if (!refus.length) return;
  const nom = (c: string) => c.split("/").pop() || c;
  const detail = refus
    .slice(0, 3)
    .map((r) => (r.chemin ? `${nom(r.chemin)} : ${r.raison}` : r.raison))
    .join("\n");
  toast(`${pluriel(refus.length, "élément ignoré", "éléments ignorés")}`, "attention", {
    detail: refus.length > 3 ? `${detail}\n…` : detail,
  });
}

/**
 * Confie des fichiers ou des dossiers à la file avec un préréglage ; les éléments refusés sont signalés.
 * Un seul fichier : son rapport s'ouvre (il dira quand c'est prêt) ; un lot se suit dans la carte du lot.
 */
export async function ajouterTravaux(chemins: string[], prereglageId: string): Promise<void> {
  if (!chemins.length) return;
  const r = await appelerTravaux("travaux:ajouter", chemins, prereglageId);
  if (!r) return;
  signalerRefus(r.refus);
  if (r.ajoutes.length === 1 && !selection.lire()) selection.ecrire(r.ajoutes[0]);
}

export async function basculerPause(): Promise<void> {
  const r = await appelerTravaux("file:pause", !etatFile.lire().enPause);
  if (r) etatFile.ecrire(r.etat);
}

export async function relancerEchecs(): Promise<void> {
  const r = await appelerTravaux("travaux:relancerEchecs");
  if (r) toast(r.nombre ? `${pluriel(r.nombre, "fichier relancé", "fichiers relancés")}.` : "Aucun travail en erreur.", r.nombre ? "ok" : "info");
}

export const annulerTout = () => appelerTravaux("travaux:annulerTout");
export const retirerTermines = () => appelerTravaux("travaux:nettoyer");

/**
 * Montre les fichiers produits dans le Finder : leur dossier s'il n'y en a qu'un (le dernier fichier y est
 * sélectionné), sinon un menu pour choisir le dossier.
 */
export async function afficherSorties(): Promise<void> {
  const sorties = travaux
    .lire()
    .filter((t) => t.etat === "ok" || t.etat === "attention")
    .sort((a, b) => (a.finiLe ?? 0) - (b.finiLe ?? 0))
    .flatMap((t) => t.sorties);
  if (!sorties.length) {
    toast("Aucun fichier produit pour l'instant.", "info");
    return;
  }
  const parDossier = new Map<string, string>();
  for (const s of sorties) parDossier.set(s.slice(0, s.lastIndexOf("/")), s);
  if (parDossier.size === 1) {
    await appeler("systeme:montrer", sorties[sorties.length - 1]);
    return;
  }
  const dossiers = [...parDossier.keys()].slice(-15).reverse();
  const choix = await ouvrirMenu(dossiers.map((d) => ({ id: d, libelle: cheminCourt(d, infos.lire()?.dossierPerso) })));
  const fichier = choix ? parDossier.get(choix) : undefined;
  if (fichier) await appeler("systeme:montrer", fichier);
}
