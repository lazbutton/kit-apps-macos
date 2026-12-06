/**
 * Palette de commandes (Palette.tsx) : recherche approximative sans accents ni casse, tri par pertinence,
 * commandes récentes en tête. Logique pure (ni React ni DOM), testée par vitest.
 *
 * Chaque mot de la recherche doit se trouver dans le libellé — au début d'un mot (le mieux), ailleurs, ou
 * lettre à lettre dans l'ordre à partir d'un début de mot (« afj » → « Afficher le journal ») — ou, en
 * entier, dans le groupe ou les mots-clés de la commande.
 */

/** Une commande de la palette : le cœur en fait une de chaque entrée des menus, l'app y ajoute les siennes (moduleApp.commandes). */
export interface Commande {
  /** Identifiant stable, mémorisé dans les récentes : « menu:ajouter », « app:lecture-aleatoire ». */
  id: string;
  libelle: string;
  /** Groupe où elle se range : son menu (« Fichier »), ou un nom choisi par l'app (« Lecture »). */
  groupe: string;
  /** Accélérateur d'Electron (« CmdOrCtrl+Shift+O »), montré « ⇧⌘O ». */
  raccourci?: string;
  /** D'autres mots qui la trouvent (synonymes, anciens noms). */
  motsCles?: readonly string[];
  executer: () => void;
}

type Cherchable = Pick<Commande, "id" | "libelle" | "groupe" | "motsCles">;

/** Une commande trouvée : sa pertinence et les caractères du libellé à souligner (positions dans le libellé). */
export interface Trouvee<C> {
  commande: C;
  score: number;
  indices: number[];
}

export interface GroupeCommandes<C> {
  titre: string;
  commandes: C[];
}

/** Nombre de commandes récentes gardées. */
export const NOMBRE_RECENTES = 5;
export const TITRE_RECENTES = "Récentes";

/** Texte sans accents ni casse ; `positions[i]` : où commence, dans l'original, le caractère i du texte normalisé. */
export function normaliser(texte: string): { texte: string; positions: number[] } {
  let sortie = "";
  const positions: number[] = [];
  let i = 0;
  for (const car of texte) {
    for (const c of car.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()) {
      sortie += c;
      positions.push(i);
    }
    i += car.length;
  }
  return { texte: sortie, positions };
}

const estLettre = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
const debutDeMot = (texte: string, i: number) => i === 0 || !estLettre(texte[i - 1]);
const plage = (debut: number, longueur: number) => Array.from({ length: longueur }, (_, k) => debut + k);

/** Les lettres d'un mot dans l'ordre, la première au début d'un mot ; chacune de préférence au début d'un mot. */
function sousSuite(mot: string, texte: string): number[] | null {
  for (let depart = texte.indexOf(mot[0]); depart >= 0; depart = texte.indexOf(mot[0], depart + 1)) {
    if (!debutDeMot(texte, depart)) continue;
    const indices = [depart];
    let p = depart + 1;
    for (let k = 1; k < mot.length && indices.length === k; k++) {
      // la lettre suivante tout de suite, sinon au début d'un mot (si la suite reste possible), sinon la prochaine
      const suivante = texte.indexOf(mot[k], p);
      if (suivante < 0) break;
      let choix = suivante;
      if (suivante !== p) {
        for (let q = suivante; q >= 0; q = texte.indexOf(mot[k], q + 1)) {
          if (debutDeMot(texte, q)) {
            if (sousSuiteLibre(mot.slice(k + 1), texte, q + 1)) choix = q;
            break;
          }
        }
      }
      indices.push(choix);
      p = choix + 1;
    }
    if (indices.length === mot.length) return indices;
  }
  return null;
}

const sousSuiteLibre = (reste: string, texte: string, depuis: number): boolean => {
  let p = depuis;
  for (const c of reste) {
    p = texte.indexOf(c, p);
    if (p < 0) return false;
    p++;
  }
  return true;
};

/** Où un mot de la recherche se trouve dans un texte normalisé, et ce que cela vaut. */
function chercherMot(mot: string, texte: string, approximatif: boolean): { score: number; indices: number[] } | null {
  let ailleurs = -1;
  for (let p = texte.indexOf(mot); p >= 0; p = texte.indexOf(mot, p + 1)) {
    if (debutDeMot(texte, p)) return { score: p === 0 ? 100 : 80, indices: plage(p, mot.length) };
    if (ailleurs < 0) ailleurs = p;
  }
  if (ailleurs >= 0) return { score: 50, indices: plage(ailleurs, mot.length) };
  if (!approximatif || mot.length < 2) return null;
  const indices = sousSuite(mot, texte);
  if (!indices) return null;
  // mieux quand les lettres se suivent et tombent au début des mots
  let blocs = 1;
  let debuts = 0;
  indices.forEach((i, k) => {
    if (k > 0 && i !== indices[k - 1] + 1) blocs++;
    if (debutDeMot(texte, i)) debuts++;
  });
  return { score: Math.max(1, 30 - 4 * (blocs - 1) + 3 * debuts), indices };
}

/** Pertinence d'une commande pour une recherche (null : elle ne correspond pas). */
export function evaluer(requete: string, c: Cherchable): { score: number; indices: number[] } | null {
  const mots = normaliser(requete).texte.split(/\s+/).filter(Boolean);
  if (!mots.length) return { score: 0, indices: [] };
  const libelle = normaliser(c.libelle);
  const ailleurs = normaliser([c.groupe, ...(c.motsCles ?? [])].join(" ")).texte;
  let score = 0;
  const indices = new Set<number>();
  for (const mot of mots) {
    const m = chercherMot(mot, libelle.texte, true);
    if (m) {
      score += m.score;
      for (const i of m.indices) indices.add(libelle.positions[i]);
    } else if (chercherMot(mot, ailleurs, false)) {
      score += 20;
    } else {
      return null;
    }
  }
  // toute la recherche au début du libellé, ou le libellé lui-même : en tête
  const entiere = mots.join(" ");
  if (libelle.texte.startsWith(entiere)) score += 50;
  if (libelle.texte.replace(/[^\p{L}\p{N}]+$/u, "") === entiere) score += 100;
  // à pertinence égale, le libellé le plus court
  return { score: score - libelle.texte.length / 100, indices: [...indices].sort((a, b) => a - b) };
}

/**
 * Les commandes qui correspondent à une recherche, de la plus pertinente à la moins ; à pertinence voisine,
 * les récentes d'abord ; sinon l'ordre des menus.
 */
export function chercher<C extends Cherchable>(commandes: readonly C[], requete: string, recentes: readonly string[]): Trouvee<C>[] {
  const trouvees: (Trouvee<C> & { ordre: number })[] = [];
  commandes.forEach((commande, ordre) => {
    const r = evaluer(requete, commande);
    if (!r) return;
    const rang = recentes.indexOf(commande.id);
    trouvees.push({ commande, score: r.score + (rang < 0 ? 0 : 10 - rang), indices: r.indices, ordre });
  });
  trouvees.sort((a, b) => b.score - a.score || a.ordre - b.ordre);
  return trouvees.map(({ commande, score, indices }) => ({ commande, score, indices }));
}

/** Sans recherche : les récentes en tête, puis les commandes par groupe (dans l'ordre où les groupes paraissent). */
export function grouper<C extends Cherchable>(commandes: readonly C[], recentes: readonly string[]): GroupeCommandes<C>[] {
  const parId = new Map(commandes.map((c) => [c.id, c]));
  const enTete = recentes.map((id) => parId.get(id)).filter((c): c is C => !!c);
  const dejaVues = new Set(enTete.map((c) => c.id));
  const groupes = new Map<string, C[]>();
  for (const c of commandes) {
    if (dejaVues.has(c.id)) continue;
    groupes.set(c.groupe, [...(groupes.get(c.groupe) ?? []), c]);
  }
  return [...(enTete.length ? [{ titre: TITRE_RECENTES, commandes: enTete }] : []), ...[...groupes].map(([titre, liste]) => ({ titre, commandes: liste }))];
}

/** Une commande exécutée passe en tête des récentes. */
export function ajouterRecente(recentes: readonly string[], id: string): string[] {
  return [id, ...recentes.filter((x) => x !== id)].slice(0, NOMBRE_RECENTES);
}

/** Les récentes relues de la mémoire (localStorage, peut-être abîmée) : des identifiants, sans doublon, au plus NOMBRE_RECENTES. */
export function nettoyerRecentes(valeur: unknown): string[] {
  if (!Array.isArray(valeur)) return [];
  const ids = valeur.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 200);
  return [...new Set(ids)].slice(0, NOMBRE_RECENTES);
}

/** Une seule commande par identifiant (la première) : l'app peut en déclarer une qui existe déjà dans un menu. */
export function sansDoublons<C extends Pick<Commande, "id">>(commandes: readonly C[]): C[] {
  const vus = new Set<string>();
  return commandes.filter((c) => !vus.has(c.id) && !!vus.add(c.id));
}
