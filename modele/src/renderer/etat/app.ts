/**
 * État de l'interface, alimenté par le processus principal : travaux, préréglages, réglages, surveillance.
 * brancher() s'abonne aux événements ; charger() lit l'état initial.
 */
import { creerMagasin, creerMagasinMemorise, useMagasin } from "./magasin";
import { api, appeler } from "../api";
import { toast } from "./toasts";
import { pluriel } from "@commun/format";
import type { Prereglage } from "@commun/prereglage";
import type { Reglages } from "@commun/reglages";
import type { EtatSecret, EtatSurveillance, InfosApp, Refus, Travail } from "@commun/types";

export const infos = creerMagasin<InfosApp | null>(null);
export const travaux = creerMagasin<Travail[]>([]);
export const prereglages = creerMagasin<Prereglage[]>([]);
export const reglages = creerMagasin<Reglages | null>(null);
export const secrets = creerMagasin<Record<string, EtatSecret>>({});
export const surveillance = creerMagasin<EtatSurveillance>({ active: false, dossier: null, prereglageId: null, traites: 0, erreur: null });

/** Préférences d'affichage, mémorisées. */
export const ui = creerMagasinMemorise("interface", {
  barre: true,
  inspecteur: true,
  onglet: "rapport" as "rapport" | "prereglage",
  prereglageActif: "",
});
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
  if (t) travaux.ecrire(t.travaux);
  if (s) surveillance.ecrire(s.etat);
}

export function brancher(): () => void {
  const arrets = [
    api.ecouter("travaux:maj", (t) =>
      travaux.ecrire((liste) => {
        const i = liste.findIndex((x) => x.id === t.id);
        if (i < 0) return [...liste, t];
        const copie = liste.slice();
        copie[i] = t;
        return copie;
      }),
    ),
    api.ecouter("travaux:retires", (ids) => {
      travaux.ecrire((liste) => liste.filter((t) => !ids.includes(t.id)));
      if (ids.includes(selection.lire() ?? "")) selection.ecrire(null);
    }),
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

export async function dupliquerPrereglage(id = prereglageActifId()): Promise<void> {
  const r = await appeler("prereglages:dupliquer", id);
  if (!r) return;
  choisirPrereglage(r.prereglage.id);
  ui.ecrire((u) => ({ ...u, inspecteur: true, onglet: "prereglage" }));
  toast(`Préréglage « ${r.prereglage.nom} » créé.`, "ok");
}
