/**
 * État de l'interface, alimenté par le processus principal : travaux, préréglages, réglages, surveillance.
 * brancher() s'abonne aux événements ; charger() lit l'état initial.
 */
import { useMemo } from "react";
import { pluriel } from "@commun/format";
import type { Prereglage } from "@commun/prereglage";
import type { Reglages } from "@commun/reglages";
import { estActif, estFini, type EtatFile, type EtatSecret, type EtatSurveillance, type InfosApp, type Refus, type Travail } from "@commun/types";
import { api, appeler } from "../api";
import { creerMagasin, creerMagasinMemorise, useMagasin } from "./magasin";
import { toast } from "./toasts";

export const infos = creerMagasin<InfosApp | null>(null);
export const travaux = creerMagasin<Travail[]>([]);
export const prereglages = creerMagasin<Prereglage[]>([]);
export const reglages = creerMagasin<Reglages | null>(null);
export const secrets = creerMagasin<Record<string, EtatSecret>>({});
export const surveillance = creerMagasin<EtatSurveillance>({ active: false, dossier: null, prereglageId: null, traites: 0, mode: null, erreur: null });
export const etatFile = creerMagasin<EtatFile>({ enPause: false, lot: null });

export type Filtre = "tous" | "actifs" | "problemes" | "termines";

/** Préférences d'affichage, mémorisées. */
export const ui = creerMagasinMemorise("interface", {
  barre: true,
  inspecteur: true,
  onglet: "rapport" as "rapport" | "prereglage",
  prereglageActif: "",
  filtre: "tous" as Filtre,
});

const FILTRES: Record<Filtre, (t: Travail) => boolean> = {
  tous: () => true,
  actifs: (t) => !estFini(t.etat),
  problemes: (t) => t.etat === "attention" || t.etat === "erreur",
  termines: (t) => estFini(t.etat),
};

/** Travaux du filtre choisi, et le nombre de travaux de chaque filtre. */
export function useTravauxFiltres(): { liste: Travail[]; filtre: Filtre; comptes: Record<Filtre, number> } {
  const tous = useMagasin(travaux);
  const { filtre } = useMagasin(ui);
  return useMemo(() => {
    const comptes = { tous: tous.length, actifs: 0, problemes: 0, termines: 0 };
    for (const t of tous) {
      if (FILTRES.actifs(t)) comptes.actifs++;
      if (FILTRES.problemes(t)) comptes.problemes++;
      if (FILTRES.termines(t)) comptes.termines++;
    }
    return { liste: filtre === "tous" ? tous : tous.filter(FILTRES[filtre]), filtre, comptes };
  }, [tous, filtre]);
}

export const choisirFiltre = (filtre: Filtre) => ui.ecrire((u) => ({ ...u, filtre }));
/** Vue du centre : la file de travaux ou le catalogue des composants (?vue=catalogue). */
export const vue = creerMagasin<"travaux" | "catalogue">(new URLSearchParams(location.search).get("vue") === "catalogue" ? "catalogue" : "travaux");
/** Travail choisi dans la file (son rapport s'affiche dans l'inspecteur). */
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

export function choisirPrereglage(id: string): void {
  ui.ecrire((u) => ({ ...u, prereglageActif: id }));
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
  if (r.ajoutes.length && !selection.lire()) selection.ecrire(r.ajoutes[0]);
}

export async function choisirEtAjouter(): Promise<void> {
  const r = await appeler("dialogue:choisir", { nature: "fichiers", titre: "Ajouter des fichiers" });
  if (r?.chemins.length) await ajouterFichiers(r.chemins);
}

export async function basculerPause(): Promise<void> {
  const r = await appeler("file:pause", !etatFile.lire().enPause);
  if (r) etatFile.ecrire(r.etat);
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
  ui.ecrire((u) => ({ ...u, inspecteur: true, onglet: "prereglage" }));
  toast(`Préréglage « ${r.prereglage.nom} » créé.`, "ok");
}
