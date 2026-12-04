/**
 * Nom et emplacement des fichiers produits, partagés par le principal (fichiers.ts) et l'interface (où
 * vont les fichiers, exemple de nom). Sans Node : chemins macOS en « / ».
 */
import { cheminCourt } from "@commun/format";
import type { ReglagesSortie } from "./reglages";

/** Nom de fichier sûr : sans « / », « : » ni caractères de contrôle, 200 caractères au plus. */
export function nettoyerNom(texte: string): string {
  const propre = texte
    .normalize("NFC")
    .replace(/[/:\u0000-\u001f\u007f]/g, "-")
    .replace(/^[.\s]+|[\s.]+$/g, "")
    .slice(0, 200);
  return propre || "sans-nom";
}

export interface ContexteNom {
  entree: string;
  etiquette: string;
  prereglage: string;
  date?: Date;
  /** Jetons propres au traitement ({cible} → "-23LUFS"). */
  jetons?: Record<string, string>;
}

/** « /a/Interview.wav » → « Interview » (comme path.basename(c, path.extname(c))). */
export function nomSansExtension(chemin: string): string {
  const nom = chemin.slice(chemin.lastIndexOf("/") + 1);
  const point = nom.lastIndexOf(".");
  return point > 0 ? nom.slice(0, point) : nom;
}

/** Applique le modèle de nom (« {nom}_{etiquette} ») ; sans extension. */
export function nomDeSortie(modele: string, ctx: ContexteNom): string {
  const d = ctx.date ?? new Date();
  const deux = (n: number) => String(n).padStart(2, "0");
  const jetons: Record<string, string> = {
    nom: nomSansExtension(ctx.entree),
    etiquette: ctx.etiquette,
    prereglage: ctx.prereglage,
    date: `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`,
    heure: `${deux(d.getHours())}h${deux(d.getMinutes())}`,
    ...ctx.jetons,
  };
  return nettoyerNom(modele.replace(/\{(\w+)\}/g, (tout, cle: string) => jetons[cle] ?? tout));
}

/**
 * Où vont les fichiers produits : « dans « Traités », à côté des originaux » ; `courte` pour un en-tête
 * (« dans « Traités » », un dossier choisi par son seul nom).
 */
export function phraseDestination(sortie: ReglagesSortie, dossierPerso?: string, options: { courte?: boolean } = {}): string {
  if (sortie.emplacement === "sous-dossier") {
    const nom = `dans « ${nettoyerNom(sortie.sousDossier)} »`;
    return options.courte ? nom : `${nom}, à côté des originaux`;
  }
  if (sortie.emplacement === "dossier") {
    if (!sortie.dossier) return "dans un dossier à choisir";
    return `dans « ${options.courte ? sortie.dossier.slice(sortie.dossier.lastIndexOf("/") + 1) : cheminCourt(sortie.dossier, dossierPerso)} »`;
  }
  return "à côté des originaux";
}

/** Exemple concret pour un fichier source : « Traités/Entretien_COPIE.wav ». */
export function exempleSortie(sortie: ReglagesSortie, etiquette: string, prereglage: string, source = "Entretien.wav"): string {
  const point = source.lastIndexOf(".");
  const extension = point > 0 ? source.slice(point) : "";
  const nom = `${nomDeSortie(sortie.modele, { entree: source, etiquette, prereglage })}${extension}`;
  return sortie.emplacement === "sous-dossier" ? `${nettoyerNom(sortie.sousDossier)}/${nom}` : nom;
}
