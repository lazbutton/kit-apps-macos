/** Actions sur un travail, partagées par la ligne de la file, son menu contextuel, le rapport et le clavier. */
import { prereglages } from "@briques/prereglages/renderer/etat";
import { appeler } from "@interface/api";
import { ouvrirMenu, SEPARATEUR } from "@interface/composants/menu";
import { toast } from "@interface/etat/toasts";
import { texteRapport } from "../commun/rapport";
import { estActif, estFini, type Travail } from "../commun/types";
import { appelerTravaux, selection } from "./etat";

/** Le fichier à montrer : la première sortie, sinon la source. */
export const cheminPrincipal = (t: Travail): string => t.sorties[0] ?? t.entree;

export const montrer = (t: Travail, chemin = cheminPrincipal(t)) => appeler("systeme:montrer", chemin);
export const apercu = (t: Travail, chemin = cheminPrincipal(t)) => appeler("systeme:apercu", chemin);
export const annuler = (t: Travail) => appelerTravaux("travaux:annuler", t.id);
export const retirer = (t: Travail) => appelerTravaux("travaux:retirer", [t.id]);
export const prioriser = (t: Travail) => appelerTravaux("travaux:prioriser", [t.id]);

export async function copierRapport(t: Travail): Promise<void> {
  if (await appeler("systeme:copier", texteRapport(t))) toast("Rapport copié dans le presse-papiers.", "ok");
}

/** Relance à sa place un travail terminé, éventuellement avec un autre préréglage. */
export async function relancer(t: Travail, prereglageId?: string): Promise<void> {
  if (await appelerTravaux("travaux:relancer", t.id, prereglageId)) selection.ecrire(t.id);
}

/** Menu contextuel natif d'une ligne de la file. */
export async function menuTravail(t: Travail): Promise<void> {
  const fini = estFini(t.etat);
  const enCours = estActif(t.etat) || t.etat === "attente";
  const choix = await ouvrirMenu([
    { id: "montrer", libelle: "Afficher dans le Finder" },
    { id: "apercu", libelle: "Coup d'œil" },
    SEPARATEUR,
    ...(t.etat === "attente" ? [{ id: "prioriser", libelle: "Traiter en premier" }] : []),
    { id: "relancer", libelle: "Relancer", actif: fini },
    {
      libelle: "Relancer avec",
      actif: fini,
      sousMenu: prereglages.lire().map((p) => ({ id: `avec:${p.id}`, libelle: p.nom, coche: p.id === t.prereglageId })),
    },
    { id: "copier", libelle: "Copier le rapport" },
    SEPARATEUR,
    enCours ? { id: "annuler", libelle: "Annuler le traitement" } : { id: "retirer", libelle: "Retirer de la liste" },
  ]);
  if (!choix) return;
  if (choix === "montrer") await montrer(t);
  else if (choix === "apercu") await apercu(t);
  else if (choix === "prioriser") await prioriser(t);
  else if (choix === "relancer") await relancer(t);
  else if (choix.startsWith("avec:")) await relancer(t, choix.slice(5));
  else if (choix === "copier") await copierRapport(t);
  else if (choix === "annuler") await annuler(t);
  else if (choix === "retirer") await retirer(t);
}
