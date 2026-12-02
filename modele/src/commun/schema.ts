/**
 * Petit système de schémas. Un seul objet décrit une structure JSON (réglages, préréglages) et sert à :
 *  - produire la valeur par défaut : valeurParDefaut(schema) ;
 *  - valider et réparer une valeur lue sur disque ou reçue de l'interface : valider(schema, valeur) ;
 *  - typer la valeur : Valeur<typeof SCHEMA> ;
 *  - construire le formulaire de l'interface (FormulaireSchema).
 * Déclarez les schémas avec `as const satisfies SchemaObjet` pour garder les types exacts.
 */

interface Commun {
  libelle: string;
  aide?: string;
  /** La valeur peut valoir null (désactivée) : le formulaire montre un interrupteur. Valeur par défaut : null. */
  optionnel?: boolean;
  /** Champ optionnel activé par défaut (sa valeur par défaut est alors `defaut`, pas null). */
  actifParDefaut?: boolean;
  /** Masque le champ selon la valeur de l'objet qui le contient. */
  visibleSi?: (parent: any) => boolean;
}

export interface SchemaTexte extends Commun {
  type: "texte";
  defaut: string;
  long?: boolean;
  mono?: boolean;
  max?: number;
  motif?: RegExp;
  /** Message affiché quand le motif ne correspond pas (« sans / ni : »). */
  messageMotif?: string;
  exemple?: string;
}

export interface SchemaNombre extends Commun {
  type: "nombre";
  defaut: number;
  min: number;
  max: number;
  /** Pas du curseur ; 1 impose un entier. */
  pas?: number;
  unite?: string;
}

export interface SchemaBooleen extends Commun {
  type: "booleen";
  defaut: boolean;
}

export interface OptionChoix {
  valeur: string | number;
  libelle: string;
}

export interface SchemaChoix extends Commun {
  type: "choix";
  defaut: string | number;
  options: readonly OptionChoix[];
  /** "segment" pour 2 à 4 options courtes, sinon liste déroulante. */
  affichage?: "segment" | "liste";
}

export interface SchemaChemin extends Commun {
  type: "chemin";
  nature: "dossier" | "fichier";
  defaut: string;
  /** Nom d'un outil de BINAIRES : le formulaire affiche le chemin détecté. */
  binaire?: string;
}

export interface SchemaObjet extends Commun {
  type: "objet";
  champs: { readonly [cle: string]: Schema };
  /** Section repliée par défaut dans l'inspecteur. */
  replie?: boolean;
}

export interface SchemaListe extends Commun {
  type: "liste";
  element: SchemaObjet;
  defaut: readonly unknown[];
  min?: number;
  max?: number;
  /** Titre d'un élément dans le formulaire (« WAV · 48 kHz · 16 bits »). */
  titreElement?: (element: any, index: number) => string;
  libelleAjout?: string;
}

export type Schema = SchemaTexte | SchemaNombre | SchemaBooleen | SchemaChoix | SchemaChemin | SchemaObjet | SchemaListe;

// ------------------------------------------------------------------ types déduits

type Brut<S> = S extends { type: "texte" | "chemin" }
  ? string
  : S extends { type: "nombre" }
    ? number
    : S extends { type: "booleen" }
      ? boolean
      : S extends { type: "choix"; options: readonly (infer O)[] }
        ? O extends { valeur: infer V }
          ? V
          : never
        : S extends { type: "objet"; champs: infer C }
          ? { -readonly [K in keyof C]: Valeur<C[K]> }
          : S extends { type: "liste"; element: infer E }
            ? Valeur<E>[]
            : never;

/** Type de la valeur décrite par un schéma. */
export type Valeur<S> = S extends { optionnel: true } ? Brut<S> | null : Brut<S>;

/** Mise à jour partielle (objets imbriqués facultatifs, listes remplacées en entier). */
export type Partiel<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: Partiel<T[K]> } : T;

// ------------------------------------------------------------------ valeurs

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function valeurParDefaut<S extends Schema>(schema: S): Valeur<S> {
  return defautBrut(schema, true) as Valeur<S>;
}

function defautBrut(s: Schema, racine = false): unknown {
  if (s.optionnel && !racine && !s.actifParDefaut) return null;
  return defautActif(s);
}

/** Valeur prise par un champ optionnel quand on l'active. */
export function defautActif(s: Schema): unknown {
  switch (s.type) {
    case "objet":
      return Object.fromEntries(Object.entries(s.champs).map(([k, c]) => [k, defautBrut(c)]));
    case "liste":
      return s.defaut.map((e) => valider(s.element, e).valeur);
    default:
      return s.defaut;
  }
}

export interface ResultatValidation<T> {
  /** Valeur réparée : les valeurs invalides ou absentes sont remplacées par les valeurs par défaut. */
  valeur: T;
  /** Erreurs en français, avec le chemin du champ (« sortie.modele : doit contenir {nom} »). */
  erreurs: string[];
}

export function valider<S extends Schema>(schema: S, brut: unknown): ResultatValidation<Valeur<S>> {
  const erreurs: string[] = [];
  const valeur = validerNoeud(schema, brut, "", erreurs, true);
  return { valeur: valeur as Valeur<S>, erreurs };
}

const nommer = (chemin: string) => (chemin ? `${chemin} : ` : "");

function validerNoeud(s: Schema, v: unknown, chemin: string, erreurs: string[], racine = false): unknown {
  if (v === undefined) return defautBrut(s, racine);
  if (v === null) {
    if (s.optionnel && !racine) return null;
    erreurs.push(`${nommer(chemin)}valeur manquante`);
    return defautActif(s);
  }
  switch (s.type) {
    case "texte": {
      if (typeof v !== "string") {
        erreurs.push(`${nommer(chemin)}texte attendu`);
        return s.defaut;
      }
      if (s.max !== undefined && v.length > s.max) {
        erreurs.push(`${nommer(chemin)}${s.max} caractères au plus`);
        return v.slice(0, s.max);
      }
      if (s.motif && !s.motif.test(v)) {
        erreurs.push(`${nommer(chemin)}${s.messageMotif ?? "format invalide"}`);
        return s.defaut;
      }
      return v;
    }
    case "chemin":
      if (typeof v !== "string") {
        erreurs.push(`${nommer(chemin)}chemin attendu`);
        return s.defaut;
      }
      return v;
    case "nombre": {
      if (typeof v !== "number" || !Number.isFinite(v)) {
        erreurs.push(`${nommer(chemin)}nombre attendu`);
        return s.defaut;
      }
      let n = v;
      if (s.pas === 1 && !Number.isInteger(n)) {
        erreurs.push(`${nommer(chemin)}nombre entier attendu`);
        n = Math.round(n);
      }
      if (n < s.min || n > s.max) {
        erreurs.push(`${nommer(chemin)}entre ${s.min} et ${s.max}`);
        n = Math.min(s.max, Math.max(s.min, n));
      }
      return n;
    }
    case "booleen":
      if (typeof v !== "boolean") {
        erreurs.push(`${nommer(chemin)}vrai ou faux attendu`);
        return s.defaut;
      }
      return v;
    case "choix":
      if (!s.options.some((o) => o.valeur === v)) {
        erreurs.push(`${nommer(chemin)}valeur inconnue « ${String(v)} » (${s.options.map((o) => o.valeur).join(", ")})`);
        return s.defaut;
      }
      return v;
    case "objet": {
      if (!estObjet(v)) {
        erreurs.push(`${nommer(chemin)}objet attendu`);
        return defautActif(s);
      }
      const sortie: Record<string, unknown> = {};
      for (const [cle, champ] of Object.entries(s.champs)) {
        sortie[cle] = validerNoeud(champ, v[cle], chemin ? `${chemin}.${cle}` : cle, erreurs);
      }
      return sortie;
    }
    case "liste": {
      if (!Array.isArray(v)) {
        erreurs.push(`${nommer(chemin)}liste attendue`);
        return defautActif(s);
      }
      const elements = v.map((e, i) => validerNoeud(s.element, e, `${chemin}[${i + 1}]`, erreurs));
      if (s.min !== undefined && elements.length < s.min) erreurs.push(`${nommer(chemin)}${s.min} élément(s) au moins`);
      if (s.max !== undefined && elements.length > s.max) {
        erreurs.push(`${nommer(chemin)}${s.max} élément(s) au plus`);
        elements.length = s.max;
      }
      return elements;
    }
  }
}

/** Fusion profonde : les objets se combinent, les listes et les valeurs simples sont remplacées. */
export function fusionner<T>(base: T, maj: Partiel<T> | undefined): T {
  if (maj === undefined) return base;
  if (!estObjet(base) || !estObjet(maj)) return maj as T;
  const sortie: Record<string, unknown> = { ...base };
  for (const [cle, valeur] of Object.entries(maj)) {
    if (valeur === undefined) continue;
    sortie[cle] = estObjet(sortie[cle]) && estObjet(valeur) ? fusionner(sortie[cle], valeur as never) : valeur;
  }
  return sortie as T;
}

/**
 * Contrôle d'un schéma (pour les tests) : chaque valeur par défaut doit être valide.
 * Renvoie la liste des problèmes trouvés.
 */
export function verifierSchema(s: Schema, chemin = "racine"): string[] {
  const problemes: string[] = [];
  if (!s.libelle) problemes.push(`${chemin} : libellé manquant`);
  switch (s.type) {
    case "nombre":
      if (s.min > s.max) problemes.push(`${chemin} : min > max`);
      if (s.defaut < s.min || s.defaut > s.max) problemes.push(`${chemin} : défaut hors bornes`);
      break;
    case "choix":
      if (!s.options.some((o) => o.valeur === s.defaut)) problemes.push(`${chemin} : défaut absent des options`);
      break;
    case "texte":
      if (s.motif && !s.motif.test(s.defaut)) problemes.push(`${chemin} : défaut refusé par le motif`);
      break;
    case "objet":
      for (const [cle, champ] of Object.entries(s.champs)) problemes.push(...verifierSchema(champ, `${chemin}.${cle}`));
      break;
    case "liste": {
      problemes.push(...verifierSchema(s.element, `${chemin}[]`));
      const { erreurs } = valider(s, s.defaut);
      problemes.push(...erreurs.map((e) => `${chemin} : défaut invalide (${e})`));
      break;
    }
  }
  return problemes;
}
