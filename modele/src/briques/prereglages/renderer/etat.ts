/**
 * Préréglages dans l'interface : la liste, et celui qui s'applique aux prochains éléments (mémorisé).
 * chargerPrereglages() lit la liste, brancherPrereglages() la suit (à appeler depuis ModuleApp.charger et
 * ModuleApp.brancher). Pour réagir à un changement de préréglage actif : choixPrereglage.abonner(…).
 */
import { appelerDe, ecouterDe } from "@interface/api";
import { basculerInspecteur } from "@interface/etat/coeur";
import { creerMagasin, creerMagasinMemorise, useMagasin } from "@interface/etat/magasin";
import { toast } from "@interface/etat/toasts";
import type { EvenementsPrereglages, RequetesPrereglages } from "../commun/contrat";
import type { Prereglage } from "../commun/prereglage";

/** Requêtes de la brique (canaux « prereglages:… »). */
export const appelerPrereglages = appelerDe<RequetesPrereglages>();
const ecouter = ecouterDe<EvenementsPrereglages>();

export const prereglages = creerMagasin<Prereglage[]>([]);

/** Identifiant du préréglage actif, mémorisé (vide : le premier de la liste). */
export const choixPrereglage = creerMagasinMemorise("prereglages", { actif: "" });

const actifDans = (liste: readonly Prereglage[], id: string) => liste.find((p) => p.id === id) ?? liste[0];

/** Le préréglage actif ; `P` : les paramètres de l'app (Valeur<typeof SCHEMA_PREREGLAGE>). */
export function usePrereglageActif<P extends object = object>(): Prereglage<P> | undefined {
  const liste = useMagasin(prereglages);
  const { actif } = useMagasin(choixPrereglage);
  return actifDans(liste, actif) as Prereglage<P> | undefined;
}

export const prereglageActifId = (): string => actifDans(prereglages.lire(), choixPrereglage.lire().actif)?.id ?? "";

/** Choisit le préréglage actif ; les abonnés sont prévenus même s'il l'était déjà (l'app peut y revenir). */
export function choisirPrereglage(id: string): void {
  choixPrereglage.ecrire((c) => ({ ...c, actif: id }));
}

export async function chargerPrereglages(): Promise<void> {
  const r = await appelerPrereglages("prereglages:lister");
  if (r) prereglages.ecrire(r.prereglages);
}

export function brancherPrereglages(): () => void {
  return ecouter("prereglages:maj", (liste) => prereglages.ecrire(liste));
}

/** Ce que les fiches ouvertes envoient avant une copie (leur saisie en cours, leur enregistrement en attente). */
const avantCopie = new Set<() => void>();

/** Appelé avant chaque copie, pour qu'elle parte de la dernière version ; renvoie de quoi se désinscrire. */
export function surAvantCopie(fn: () => void): () => void {
  avantCopie.add(fn);
  return () => void avantCopie.delete(fn);
}

/**
 * Nouveau préréglage, copie d'un autre (l'actif par défaut) : il devient actif et s'ouvre dans l'inspecteur.
 * La copie part de la dernière version, quel que soit le chemin (fiche, barre latérale, menu, raccourci) :
 * ce que les fiches ont en attente part d'abord, et le principal traite les requêtes dans l'ordre.
 */
export async function dupliquerPrereglage(id = prereglageActifId()): Promise<void> {
  for (const fn of avantCopie) fn();
  const r = await appelerPrereglages("prereglages:dupliquer", id);
  if (!r) return;
  choisirPrereglage(r.prereglage.id);
  basculerInspecteur(true);
  toast(`Préréglage « ${r.prereglage.nom} » créé.`, "ok");
}

/** Supprime un préréglage personnel ; le toast propose de l'annuler (le préréglage est réenregistré). */
export async function supprimerPrereglage(p: Prereglage): Promise<void> {
  if (!(await appelerPrereglages("prereglages:supprimer", p.id))) return;
  if (choixPrereglage.lire().actif === p.id) choisirPrereglage("");
  toast(`Préréglage « ${p.nom} » supprimé.`, "info", {
    action: {
      libelle: "Annuler",
      fn: () =>
        void appelerPrereglages("prereglages:enregistrer", p).then((r) => {
          if (r) choisirPrereglage(p.id);
        }),
    },
  });
}
