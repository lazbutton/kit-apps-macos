/**
 * État de l'interface, alimenté par le processus principal : travaux, préréglages, réglages, surveillance.
 * brancher() s'abonne aux événements ; charger() lit l'état initial.
 */
import { useMemo } from "react";
import { cheminCourt, pluriel } from "@commun/format";
import type { Prereglage } from "@commun/prereglage";
import type { Reglages } from "@commun/reglages";
import { estActif, estFini, type BilanLot, type EtatFile, type EtatSecret, type EtatSurveillance, type InfosApp, type Refus, type Travail } from "@commun/types";
import { api, appeler } from "../api";
import { ouvrirMenu } from "../composants/menu";
import { creerMagasin, creerMagasinMemorise, useMagasin } from "./magasin";
import { toast } from "./toasts";

export const infos = creerMagasin<InfosApp | null>(null);
export const travaux = creerMagasin<Travail[]>([]);
export const prereglages = creerMagasin<Prereglage[]>([]);
export const reglages = creerMagasin<Reglages | null>(null);
export const secrets = creerMagasin<Record<string, EtatSecret>>({});
export const surveillance = creerMagasin<EtatSurveillance>({ active: false, dossier: null, prereglageId: null, traites: 0, mode: null, erreur: null });
export const etatFile = creerMagasin<EtatFile>({ enPause: false, lot: null });
/** Bilan du dernier lot terminé (durée), jusqu'au lot suivant. */
export const dernierBilan = creerMagasin<BilanLot | null>(null);

/** Filtres de la file, par résultat (les compteurs de la carte du lot). */
export type Filtre = "tous" | "actifs" | "ok" | "attention" | "erreur";

/** Préférences d'affichage, mémorisées. */
export const ui = creerMagasinMemorise("interface", {
  barre: true,
  inspecteur: true,
  prereglageActif: "",
  filtre: "tous" as Filtre,
});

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
  const memorise = useMagasin(ui).filtre;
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
export const choisirFiltre = (filtre: Filtre) => ui.ecrire((u) => ({ ...u, filtre: u.filtre === filtre ? "tous" : filtre }));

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
/** Vue du centre : la file de travaux ou le catalogue des composants (?vue=catalogue). */
export const vue = creerMagasin<"travaux" | "catalogue">(new URLSearchParams(location.search).get("vue") === "catalogue" ? "catalogue" : "travaux");
/** Travail choisi dans la file (son rapport remplace la fiche du préréglage dans le panneau de droite). */
export const selection = creerMagasin<string | null>(null);

export function usePrereglageActif(): Prereglage | undefined {
  const liste = useMagasin(prereglages);
  const { prereglageActif } = useMagasin(ui);
  return liste.find((p) => p.id === prereglageActif) ?? liste[0];
}

export const prereglageActifId = (): string => {
  const liste = prereglages.lire();
  const id = ui.lire().prereglageActif;
  return (liste.find((p) => p.id === id) ?? liste[0])?.id ?? "";
};

/** Choisit le préréglage des prochains fichiers ; le panneau de droite le montre (plus de travail choisi). */
export function choisirPrereglage(id: string): void {
  ui.ecrire((u) => ({ ...u, prereglageActif: id }));
  selection.ecrire(null);
}

// ------------------------------------------------------------------ chargement et abonnements

export async function charger(): Promise<void> {
  const [i, r, p, t, s] = await Promise.all([
    appeler("app:infos"),
    appeler("reglages:lire"),
    appeler("prereglages:lister"),
    appeler("travaux:lister"),
    appeler("surveillance:etat"),
  ]);
  if (i) infos.ecrire(i.infos);
  if (r) {
    reglages.ecrire(r.reglages);
    secrets.ecrire(r.secrets);
  }
  if (p) prereglages.ecrire(p.prereglages);
  if (t) {
    travaux.ecrire(t.travaux);
    etatFile.ecrire(t.etat);
  }
  if (s) surveillance.ecrire(s.etat);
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

export function brancher(): () => void {
  const arrets = [
    api.ecouter("travaux:maj", (maj) => travaux.ecrire((liste) => fusionnerTravaux(liste, maj))),
    api.ecouter("travaux:retires", (ids) => {
      const retires = new Set(ids);
      travaux.ecrire((liste) => liste.filter((t) => !retires.has(t.id)));
      if (retires.has(selection.lire() ?? "")) selection.ecrire(null);
    }),
    api.ecouter("file:etat", (e) => etatFile.ecrire(e)),
    api.ecouter("lot:termine", (b) => dernierBilan.ecrire(b)),
    api.ecouter("prereglages:maj", (liste) => prereglages.ecrire(liste)),
    api.ecouter("reglages:maj", (r) => reglages.ecrire(r)),
    api.ecouter("surveillance:etat", (e) => surveillance.ecrire(e)),
  ];
  return () => arrets.forEach((arreter) => arreter());
}

// ------------------------------------------------------------------ actions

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

/** Ajoute des fichiers ou dossiers à la file avec un préréglage (le préréglage actif par défaut). */
export async function ajouterFichiers(chemins: string[], prereglageId = prereglageActifId()): Promise<void> {
  if (!chemins.length) return;
  const r = await appeler("travaux:ajouter", chemins, prereglageId);
  if (!r) return;
  signalerRefus(r.refus);
  // un seul fichier : son rapport s'ouvre (il dira quand c'est prêt) ; un lot se suit dans la carte du lot
  if (r.ajoutes.length === 1 && !selection.lire()) selection.ecrire(r.ajoutes[0]);
}

export async function choisirEtAjouter(): Promise<void> {
  const r = await appeler("dialogue:choisir", { nature: "fichiers", titre: "Ajouter des fichiers" });
  if (r?.chemins.length) await ajouterFichiers(r.chemins);
}

export async function basculerPause(): Promise<void> {
  const r = await appeler("file:pause", !etatFile.lire().enPause);
  if (r) etatFile.ecrire(r.etat);
}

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

export async function relancerEchecs(): Promise<void> {
  const r = await appeler("travaux:relancerEchecs");
  if (r) toast(r.nombre ? `${pluriel(r.nombre, "fichier relancé", "fichiers relancés")}.` : "Aucun travail en erreur.", r.nombre ? "ok" : "info");
}

export async function copierDiagnostic(): Promise<void> {
  const r = await appeler("app:diagnostic");
  if (r && (await appeler("systeme:copier", r.texte))) toast("Diagnostic copié dans le presse-papiers.", "ok", { detail: "Il ne contient ni secret ni contenu de fichier." });
}

/** Supprime un préréglage personnel ; le toast propose de l'annuler (le préréglage est réenregistré). */
export async function supprimerPrereglage(p: Prereglage): Promise<void> {
  if (!(await appeler("prereglages:supprimer", p.id))) return;
  if (ui.lire().prereglageActif === p.id) choisirPrereglage("");
  toast(`Préréglage « ${p.nom} » supprimé.`, "info", {
    action: {
      libelle: "Annuler",
      fn: () =>
        void appeler("prereglages:enregistrer", p).then((r) => {
          if (r) choisirPrereglage(p.id);
        }),
    },
  });
}

/** Le travail est-il en attente d'une nouvelle tentative (après une erreur passagère) ? */
export const enAttenteDeTentative = (t: Travail): boolean => t.etat === "attente" && t.disponibleLe !== null && t.tentative > 1;

export const estOccupe = (t: Travail): boolean => estActif(t.etat) || t.etat === "attente";

export async function dupliquerPrereglage(id = prereglageActifId()): Promise<void> {
  const r = await appeler("prereglages:dupliquer", id);
  if (!r) return;
  choisirPrereglage(r.prereglage.id);
  ui.ecrire((u) => ({ ...u, inspecteur: true }));
  toast(`Préréglage « ${r.prereglage.nom} » créé.`, "ok");
}
