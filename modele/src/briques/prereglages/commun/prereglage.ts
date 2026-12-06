/**
 * Préréglage (« mode ») = enveloppe commune (id, nom, description, étiquette, intégré, ordre) + paramètres
 * propres à l'app, décrits par son schéma (ex. SCHEMA_PREREGLAGE dans src/app/commun). Les préréglages
 * intégrés sont en lecture seule : on les duplique pour les modifier.
 */
import { valider, type SchemaObjet } from "@commun/schema";

export interface EnveloppePrereglage {
  /** Identifiant stable : minuscules, chiffres et tirets. */
  id: string;
  nom: string;
  description: string;
  /** Inséré dans le nom des sorties ({etiquette}) : « RADIO », « COPIE ». */
  etiquette: string;
  /** Préréglage livré avec l'app, en lecture seule. */
  integre: boolean;
  /** Ordre d'affichage des préréglages intégrés. */
  ordre: number;
}

/** `P` : les paramètres décrits par le schéma de l'app (Valeur<typeof SCHEMA_PREREGLAGE>). */
export type Prereglage<P extends object = object> = EnveloppePrereglage & P;

export const MOTIF_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const MOTIF_ETIQUETTE = /^[A-Za-z0-9-]{1,16}$/;

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Valide un préréglage complet contre le schéma des paramètres. Renvoie la version réparée et les erreurs (en français). */
export function validerPrereglage(brut: unknown, schema: SchemaObjet): { prereglage: Prereglage; erreurs: string[] } {
  const erreurs: string[] = [];
  const b = estObjet(brut) ? brut : {};
  if (!estObjet(brut)) erreurs.push("objet attendu");
  const texte = (cle: string, defaut: string) => (typeof b[cle] === "string" ? (b[cle] as string).trim() : defaut);

  const id = texte("id", "");
  if (!MOTIF_ID.test(id)) erreurs.push("id : minuscules, chiffres et tirets (40 caractères au plus)");
  const nom = texte("nom", "");
  if (!nom) erreurs.push("nom : obligatoire");
  if (nom.length > 40) erreurs.push("nom : 40 caractères au plus");
  const description = texte("description", "");
  if (description.length > 200) erreurs.push("description : 200 caractères au plus");
  const etiquette = texte("etiquette", "");
  if (!MOTIF_ETIQUETTE.test(etiquette)) erreurs.push("étiquette : lettres, chiffres et tirets (16 caractères au plus)");

  const parametres = valider(schema, b);
  erreurs.push(...parametres.erreurs);

  return {
    prereglage: {
      ...parametres.valeur,
      id,
      nom: nom.slice(0, 40),
      description: description.slice(0, 200),
      etiquette,
      integre: b.integre === true,
      ordre: typeof b.ordre === "number" && Number.isFinite(b.ordre) ? b.ordre : 1000,
    },
    erreurs,
  };
}

/** Identifiant tiré d'un nom : « Copie et archive » → « copie-et-archive ». */
export function slug(texte: string): string {
  const s = texte
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 34)
    .replace(/-+$/, "");
  return s || "prereglage";
}

/** Premier identifiant libre : « copie », « copie-2 »… */
export function identifiantLibre(nom: string, pris: ReadonlySet<string>): string {
  const base = slug(nom);
  if (!pris.has(base)) return base;
  for (let i = 2; i <= pris.size + 2; i++) {
    const candidat = `${base}-${i}`;
    if (!pris.has(candidat)) return candidat;
  }
  throw new Error("Aucun identifiant libre pour le préréglage.");
}

/**
 * Premier nom libre : « Copie (copie) », « Copie (copie 2) »… (40 caractères au plus). Le nom est coupé
 * avant le suffixe, qui reste entier : les candidats sont tous distincts, l'un d'eux est forcément libre.
 */
export function nomLibre(nom: string, pris: ReadonlySet<string>): string {
  const avec = (suffixe: string) =>
    nom
      .slice(0, 40 - suffixe.length)
      .replace(/[\uD800-\uDBFF]$/, "") // pas de demi-caractère (émoji coupé)
      .trimEnd() + suffixe;
  const base = avec(" (copie)");
  if (!pris.has(base)) return base;
  // plus de candidats distincts que de noms pris : l'un d'eux est libre (la borne interdit toute boucle sans fin)
  for (let i = 2; i <= pris.size + 2; i++) {
    const candidat = avec(` (copie ${i})`);
    if (!pris.has(candidat)) return candidat;
  }
  throw new Error("Aucun nom libre pour la copie du préréglage.");
}
