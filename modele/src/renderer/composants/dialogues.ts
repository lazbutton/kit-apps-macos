/**
 * Logique des dialogues, sans DOM (testée par vitest) : la pile des dialogues ouverts (seul celui du dessus
 * réagit à Échap, au voile, à Entrée), le tour du focus au clavier (Tab ne sort pas du dialogue) et les
 * éléments sur lesquels Entrée garde son rôle au lieu de valider le dialogue. Dialogue.tsx s'en sert.
 */

/** Pile des dialogues ouverts, dans l'ordre d'ouverture : le dernier est au-dessus des autres. */
export interface Pile<T> {
  empiler(x: T): void;
  /** Retire x où qu'il soit (un dialogue du dessous peut se fermer le premier). */
  retirer(x: T): void;
  dessus(): T | undefined;
  readonly taille: number;
}

export function creerPile<T>(): Pile<T> {
  const elements: T[] = [];
  return {
    empiler(x) {
      if (!elements.includes(x)) elements.push(x);
    },
    retirer(x) {
      const i = elements.lastIndexOf(x);
      if (i >= 0) elements.splice(i, 1);
    },
    dessus: () => elements.at(-1),
    get taille() {
      return elements.length;
    },
  };
}

/**
 * Où va le focus quand on appuie sur Tab (Maj+Tab : `arriere`) dans un dialogue qui a `nombre` éléments
 * atteignables au clavier et dont `index` a le focus (-1 : le focus est ailleurs, ou sur le dialogue lui-même).
 * Rend l'index à focaliser, -1 pour le dialogue lui-même (rien d'atteignable), ou null : le navigateur
 * passe à l'élément suivant, qui est encore dans le dialogue.
 */
export function cibleTabulation(nombre: number, index: number, arriere: boolean): number | null {
  if (nombre <= 0) return -1;
  if (index < 0 || index >= nombre) return arriere ? nombre - 1 : 0;
  if (!arriere && index === nombre - 1) return 0;
  if (arriere && index === 0) return nombre - 1;
  return null;
}

/** Ce qu'il faut savoir de l'élément qui a le focus pour décider si Entrée valide le dialogue. */
export interface CibleEntree {
  /** Nom de la balise, en minuscules : « input », « textarea »… */
  balise: string;
  /** Attribut type d'un input. */
  type?: string | null;
  /** Rôle ARIA explicite. */
  role?: string | null;
  /** Contenu modifiable (contenteditable). */
  editable?: boolean;
}

// Éléments où Entrée a déjà un sens : aller à la ligne, activer un bouton ou un lien, ouvrir une liste…
const BALISES_ENTREE = new Set(["textarea", "button", "a", "select", "summary"]);
const TYPES_BOUTON = new Set(["button", "submit", "reset", "file", "color", "image"]);
const ROLES_ENTREE = new Set([
  "button",
  "link",
  "listbox",
  "option",
  "combobox",
  "menu",
  "menubar",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "tab",
  "tree",
  "treeitem",
  "grid",
  "gridcell",
  "textbox",
]);

/**
 * Entrée (sans modificateur) valide-t-elle le dialogue quand `cible` a le focus ? Oui dans un champ d'une
 * ligne, sur une case ou un interrupteur, ou ailleurs dans le dialogue, comme le bouton par défaut d'une
 * fenêtre Mac ; non dans une zone de texte, sur un bouton, un lien, une liste… qui se servent d'Entrée.
 * (⌘ Entrée valide partout.)
 */
export function entreeValide(cible: CibleEntree): boolean {
  if (cible.editable) return false;
  if (BALISES_ENTREE.has(cible.balise)) return false;
  if (cible.balise === "input" && TYPES_BOUTON.has((cible.type ?? "text").toLowerCase())) return false;
  if (cible.role && ROLES_ENTREE.has(cible.role)) return cible.role === "textbox" && cible.balise === "input";
  return true;
}
