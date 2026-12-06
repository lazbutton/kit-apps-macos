/**
 * Logique du champ d'étiquettes (ChampEtiquettes, Etiquettes.tsx), sans DOM : nettoyage, doublons (sans
 * tenir compte des accents ni de la casse), ajout borné, découpage d'une saisie ou d'un collage à la virgule,
 * suggestions filtrées. Testée par saisieEtiquettes.test.ts.
 */

/** Forme comparée : sans accents, sans casse, espaces réduits (« Émission » = « emission »). */
export const cleEtiquette = (texte: string): string =>
  nettoyerEtiquette(texte)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("fr");

/** Texte gardé : espaces de bord retirés, espaces intérieurs réduits à un seul. */
export const nettoyerEtiquette = (texte: string): string => texte.replace(/\s+/g, " ").trim();

/** Index de l'étiquette déjà présente qui équivaut au texte, ou -1. */
export function indexDoublon(valeurs: readonly string[], texte: string): number {
  const cle = cleEtiquette(texte);
  return cle ? valeurs.findIndex((v) => cleEtiquette(v) === cle) : -1;
}

export interface ResultatAjout {
  valeurs: string[];
  /** Étiquettes ajoutées (nettoyées). */
  ajoutees: string[];
  /** Textes écartés : vides, doublons, ou au-delà du maximum. */
  ecartees: string[];
}

/** Ajoute des étiquettes dans l'ordre, sans doublon (même parmi elles) et sans dépasser `max`. */
export function ajouterEtiquettes(valeurs: readonly string[], textes: readonly string[], max = Infinity): ResultatAjout {
  const sortie = [...valeurs];
  const ajoutees: string[] = [];
  const ecartees: string[] = [];
  for (const brut of textes) {
    const t = nettoyerEtiquette(brut);
    if (!t) continue;
    if (indexDoublon(sortie, t) >= 0 || sortie.length >= max) ecartees.push(t);
    else {
      sortie.push(t);
      ajoutees.push(t);
    }
  }
  return { valeurs: sortie, ajoutees, ecartees };
}

/**
 * Saisie découpée aux virgules (et aux retours à la ligne d'un collage) : les morceaux complets deviennent
 * des étiquettes, le dernier reste à compléter dans la saisie.
 */
export function decouperSaisie(saisie: string): { completes: string[]; reste: string } {
  const morceaux = saisie.split(/[,\n]/);
  const reste = morceaux.pop() ?? "";
  return { completes: morceaux.map(nettoyerEtiquette).filter(Boolean), reste: morceaux.length ? reste.trimStart() : reste };
}

/**
 * Suggestions proposées pour la saisie : celles qui ne sont pas déjà là, d'abord celles qui commencent comme
 * la saisie, puis celles qui la contiennent (accents et casse ignorés) ; toutes si la saisie est vide.
 */
export function filtrerSuggestions(suggestions: readonly string[], saisie: string, valeurs: readonly string[], limite = 6): string[] {
  const cle = cleEtiquette(saisie);
  const presentes = new Set(valeurs.map(cleEtiquette));
  const vues = new Set<string>();
  const debut: string[] = [];
  const dedans: string[] = [];
  for (const s of suggestions) {
    const c = cleEtiquette(s);
    if (!c || presentes.has(c) || vues.has(c)) continue;
    vues.add(c);
    if (!cle || c.startsWith(cle)) debut.push(s);
    else if (c.includes(cle)) dedans.push(s);
  }
  return [...debut, ...dedans].slice(0, limite);
}

/** Suggestion active après ↑ ou ↓ (en bouclant) ; -1 : aucune, la saisie elle-même. */
export function suggestionSuivante(active: number, sens: 1 | -1, nombre: number): number {
  if (nombre <= 0) return -1;
  if (active < 0) return sens > 0 ? 0 : nombre - 1;
  return (active + sens + nombre) % nombre;
}
