/**
 * Raccourcis clavier : un accélérateur d'Electron (« CmdOrCtrl+Shift+O », celui des menus) dit comme macOS
 * le montre (« ⇧⌘O »), pour la palette de commandes, les bulles d'aide et le contrôle des raccourcis en
 * double dans la barre de menus. Ni Electron ni DOM : partagé par le principal et l'interface, testé par
 * vitest.
 *
 *   symbolesRaccourci("CmdOrCtrl+Shift+O")  → "⇧⌘O"
 *   touchesRaccourci("CmdOrCtrl+Shift+O")   → ["⇧", "⌘", "O"]
 *   raccourciAria("CmdOrCtrl+Shift+O")      → "Shift+Meta+O"   (attribut aria-keyshortcuts)
 */

type Modificateur = "ctrl" | "alt" | "shift" | "cmd";

/** Noms des modificateurs dans un accélérateur d'Electron (sans casse). Sur Mac, CmdOrCtrl est ⌘. */
const MODIFICATEURS: Record<string, Modificateur> = {
  command: "cmd",
  cmd: "cmd",
  commandorcontrol: "cmd",
  cmdorctrl: "cmd",
  super: "cmd",
  meta: "cmd",
  control: "ctrl",
  ctrl: "ctrl",
  alt: "alt",
  option: "alt",
  altgr: "alt",
  shift: "shift",
};

/** Ordre des modificateurs dans les menus de macOS : ⌃ ⌥ ⇧ ⌘. */
const ORDRE: readonly Modificateur[] = ["ctrl", "alt", "shift", "cmd"];
const SYMBOLES: Record<Modificateur, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘" };
const ARIA_MODIFICATEURS: Record<Modificateur, string> = { ctrl: "Control", alt: "Alt", shift: "Shift", cmd: "Meta" };

/** Touches nommées : symbole de macOS et nom pour aria-keyshortcuts (valeur de KeyboardEvent.key). */
const TOUCHES: Record<string, { symbole: string; aria: string }> = {
  plus: { symbole: "+", aria: "+" },
  space: { symbole: "Espace", aria: "Space" },
  tab: { symbole: "⇥", aria: "Tab" },
  backspace: { symbole: "⌫", aria: "Backspace" },
  delete: { symbole: "⌦", aria: "Delete" },
  return: { symbole: "↩", aria: "Enter" },
  enter: { symbole: "↩", aria: "Enter" },
  escape: { symbole: "⎋", aria: "Escape" },
  esc: { symbole: "⎋", aria: "Escape" },
  up: { symbole: "↑", aria: "ArrowUp" },
  down: { symbole: "↓", aria: "ArrowDown" },
  left: { symbole: "←", aria: "ArrowLeft" },
  right: { symbole: "→", aria: "ArrowRight" },
  home: { symbole: "↖", aria: "Home" },
  end: { symbole: "↘", aria: "End" },
  pageup: { symbole: "⇞", aria: "PageUp" },
  pagedown: { symbole: "⇟", aria: "PageDown" },
  capslock: { symbole: "⇪", aria: "CapsLock" },
};

/** Un accélérateur décomposé : modificateurs dans l'ordre de macOS, puis la touche. */
export interface RaccourciDecompose {
  modificateurs: Modificateur[];
  /** Symbole de la touche (« O », « ⌫ », « F5 », « Espace »). */
  touche: string;
  /** Nom de la touche pour aria-keyshortcuts (« O », « Backspace »). */
  toucheAria: string;
}

/** Décompose un accélérateur d'Electron ; null s'il est vide ou mal formé (modificateur inconnu, pas de touche). */
export function decomposerRaccourci(accelerateur: string): RaccourciDecompose | null {
  const brut = accelerateur.trim();
  if (!brut) return null;
  // « Cmd++ » : la touche est le signe plus lui-même (Electron l'écrit « Plus »)
  const plusFinal = brut.endsWith("++") || brut === "+";
  const parties = (plusFinal ? brut.slice(0, -1) : brut).split("+").map((p) => p.trim());
  const nomTouche = plusFinal ? "+" : parties.pop();
  if (!nomTouche) return null;
  const vus = new Set<Modificateur>();
  for (const p of parties) {
    if (!p && plusFinal) continue;
    const m = MODIFICATEURS[p.toLowerCase()];
    if (!m) return null;
    vus.add(m);
  }
  const nommee = TOUCHES[nomTouche.toLowerCase()];
  let touche: string;
  let toucheAria: string;
  if (nommee) {
    touche = nommee.symbole;
    toucheAria = nommee.aria;
  } else if (/^f([1-9]|1\d|2[0-4])$/i.test(nomTouche)) {
    touche = toucheAria = nomTouche.toUpperCase();
  } else if ([...nomTouche].length === 1) {
    touche = toucheAria = nomTouche.toUpperCase();
  } else {
    // une touche rare (VolumeUp, numadd…) : telle qu'écrite
    touche = toucheAria = nomTouche;
  }
  return { modificateurs: ORDRE.filter((m) => vus.has(m)), touche, toucheAria };
}

/** Les touches à montrer une à une (Touche) : ["⇧", "⌘", "O"] ; [] si l'accélérateur est mal formé. */
export function touchesRaccourci(accelerateur: string): string[] {
  const r = decomposerRaccourci(accelerateur);
  return r ? [...r.modificateurs.map((m) => SYMBOLES[m]), r.touche] : [];
}

/** Le raccourci comme dans un menu de macOS : « ⇧⌘O » ; "" si l'accélérateur est mal formé. */
export function symbolesRaccourci(accelerateur: string): string {
  return touchesRaccourci(accelerateur).join("");
}

/** Valeur d'aria-keyshortcuts : « Shift+Meta+O » ; "" si l'accélérateur est mal formé ou s'il s'agit du signe plus. */
export function raccourciAria(accelerateur: string): string {
  const r = decomposerRaccourci(accelerateur);
  if (!r || r.toucheAria === "+") return "";
  return [...r.modificateurs.map((m) => ARIA_MODIFICATEURS[m]), r.toucheAria].join("+");
}
