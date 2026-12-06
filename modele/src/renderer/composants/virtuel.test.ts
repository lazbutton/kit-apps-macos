import { describe, expect, it } from "vitest";
import {
  defilementPour,
  estToucheMenu,
  estVisible,
  hauteurTotale,
  indexApresTouche,
  indices,
  lignesParPage,
  menuSansPointeur,
  MESURES_VIDES,
  plage,
  type Geometrie,
  type Mesures,
} from "./virtuel";

// une liste de 20 000 lignes de 52 px séparées de 2 px, dans une zone de 540 px avec 6 px de marge en haut
const G: Geometrie = { nombre: 20_000, pas: 54, hauteur: 52 };
const zone = (haut: number, autres: Partial<Mesures> = {}): Mesures => ({
  ...MESURES_VIDES,
  haut,
  visible: 540,
  decalage: 6,
  max: 6 + hauteurTotale(G.nombre, G.pas, 2) + 12 - 540,
  ...autres,
});

describe("plage des lignes à dessiner", () => {
  it("en haut : les lignes visibles et la marge après, rien avant", () => {
    expect(plage(zone(0), G, 6)).toEqual({ debut: 0, fin: 10 + 6 });
  });

  it("au milieu : quelques dizaines de lignes autour de la partie visible, quelle que soit la longueur", () => {
    const { debut, fin } = plage(zone(540_000), G, 6);
    expect(debut).toBe(Math.floor((540_000 - 6) / 54) - 6);
    expect(fin - debut).toBeLessThan(30);
    expect(debut * 54 + 6).toBeLessThanOrEqual(540_000);
    expect(fin * 54 + 6).toBeGreaterThanOrEqual(540_000 + 540);
  });

  it("en bas : s'arrête à la dernière ligne", () => {
    const m = zone(1e9);
    expect(plage(m, G, 6).fin).toBe(G.nombre);
    expect(plage(m, G, 6).debut).toBeLessThanOrEqual(G.nombre);
  });

  it("liste vide, ou pas encore mesurée : rien", () => {
    expect(plage(zone(0), { nombre: 0, pas: 54 })).toEqual({ debut: 0, fin: 0 });
    expect(plage(zone(0), { nombre: 10, pas: 0 })).toEqual({ debut: 0, fin: 0 });
  });

  it("tient compte d'un en-tête collant qui couvre le haut de la zone", () => {
    const tableau: Mesures = { ...MESURES_VIDES, haut: 3200, visible: 400, decalage: 32, couvert: 32, max: 1e6 };
    // la première ligne visible sous l'en-tête est la 100e (3200 + 32 − 32) / 32
    expect(plage(tableau, { nombre: 5000, pas: 32 }, 0)).toEqual({ debut: 100, fin: Math.ceil((3200 + 400 - 32) / 32) });
  });
});

describe("hauteur totale et pages", () => {
  it("pas d'écart après la dernière ligne", () => {
    expect(hauteurTotale(3, 54, 2)).toBe(160);
    expect(hauteurTotale(0, 54, 2)).toBe(0);
  });

  it("Page↓ avance d'une page moins une ligne, jamais de zéro", () => {
    expect(lignesParPage(zone(0), 54)).toBe(9);
    expect(lignesParPage({ ...MESURES_VIDES, visible: 20 }, 54)).toBe(1);
  });
});

describe("ligne visible et défilement pour la montrer", () => {
  it("une ligne déjà visible ne fait pas bouger la liste", () => {
    expect(estVisible(zone(0), G, 0)).toBe(true);
    expect(defilementPour(zone(0), G, 5)).toBeNull();
  });

  it("une ligne sous la partie visible : juste assez pour la voir en bas", () => {
    const m = zone(0);
    const cible = defilementPour(m, G, 20);
    expect(cible).toBe(6 + 20 * 54 + 52 - 540);
    expect(estVisible({ ...m, haut: cible! }, G, 20)).toBe(true);
  });

  it("une ligne au-dessus : juste assez pour la voir en haut", () => {
    expect(defilementPour(zone(10_000), G, 100)).toBe(6 + 100 * 54);
  });

  it("la première ramène tout en haut, la dernière tout en bas (on voit les marges)", () => {
    expect(defilementPour(zone(10_000), G, 0)).toBe(0);
    const m = zone(10_000);
    expect(defilementPour(m, G, G.nombre - 1)).toBe(m.max);
  });

  it("centrer : la ligne au milieu, borné au début et à la fin", () => {
    const m = zone(0);
    expect(defilementPour(m, G, 500, true)).toBe(Math.round(6 + 500 * 54 - (540 - 52) / 2));
    expect(defilementPour(m, G, 1, true)).toBeNull();
    expect(defilementPour(m, G, G.nombre - 1, true)).toBe(m.max);
  });

  it("sous un en-tête collant, une ligne cachée par lui n'est pas visible", () => {
    const tableau: Mesures = { ...MESURES_VIDES, haut: 320, visible: 400, decalage: 32, couvert: 32, max: 1e6 };
    const g: Geometrie = { nombre: 1000, pas: 32, hauteur: 32 };
    // la ligne 9 commence à 32 + 288 = 320 : sous l'en-tête (320 → 352)
    expect(estVisible(tableau, g, 9)).toBe(false);
    expect(estVisible(tableau, g, 10)).toBe(true);
    expect(defilementPour(tableau, g, 9)).toBe(288);
  });

  it("hors de la liste : rien", () => {
    expect(defilementPour(zone(0), G, -1)).toBeNull();
    expect(defilementPour(zone(0), G, G.nombre)).toBeNull();
  });
});

describe("touches de navigation", () => {
  it("↑ ↓ d'une ligne, bornées aux extrémités", () => {
    expect(indexApresTouche("ArrowDown", 3, 10, 5)).toBe(4);
    expect(indexApresTouche("ArrowUp", 3, 10, 5)).toBe(2);
    expect(indexApresTouche("ArrowDown", 9, 10, 5)).toBe(9);
    expect(indexApresTouche("ArrowUp", 0, 10, 5)).toBe(0);
  });

  it("sans ligne choisie, une flèche choisit la première", () => {
    expect(indexApresTouche("ArrowDown", -1, 10, 5)).toBe(0);
    expect(indexApresTouche("ArrowUp", -1, 10, 5)).toBe(0);
    expect(indexApresTouche("PageDown", -1, 10, 5)).toBe(0);
  });

  it("Page↑ Page↓ d'une page, Début et Fin", () => {
    expect(indexApresTouche("PageDown", 2, 100, 9)).toBe(11);
    expect(indexApresTouche("PageUp", 5, 100, 9)).toBe(0);
    expect(indexApresTouche("PageDown", 95, 100, 9)).toBe(99);
    expect(indexApresTouche("Home", 50, 100, 9)).toBe(0);
    expect(indexApresTouche("End", 50, 100, 9)).toBe(99);
  });

  it("autre touche, ou liste vide : rien", () => {
    expect(indexApresTouche("Enter", 3, 10, 5)).toBeNull();
    expect(indexApresTouche("ArrowDown", -1, 0, 5)).toBeNull();
  });
});

describe("menu contextuel au clavier", () => {
  const touche = (key: string, mods: Partial<Record<"shiftKey" | "metaKey" | "ctrlKey" | "altKey", boolean>> = {}) => ({
    key,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...mods,
  });

  it("⇧F10 ou la touche Menu l'ouvrent", () => {
    expect(estToucheMenu(touche("F10", { shiftKey: true }))).toBe(true);
    expect(estToucheMenu(touche("ContextMenu"))).toBe(true);
  });

  it("F10 seul, ou avec ⌘ ⌃ ⌥, n'est pas le menu (raccourcis du système ou de l'app)", () => {
    expect(estToucheMenu(touche("F10"))).toBe(false);
    expect(estToucheMenu(touche("F10", { shiftKey: true, metaKey: true }))).toBe(false);
    expect(estToucheMenu(touche("ContextMenu", { ctrlKey: true }))).toBe(false);
    expect(estToucheMenu(touche("Enter"))).toBe(false);
  });

  it("un contextmenu sans pointeur (clavier, VoiceOver) se reconnaît à son pointerType vide", () => {
    expect(menuSansPointeur({ pointerType: "" })).toBe(true);
    expect(menuSansPointeur({ pointerType: "mouse" })).toBe(false);
    // un MouseEvent sans pointerType (événement de script, ancien Chromium) : un clic droit
    expect(menuSansPointeur({})).toBe(false);
  });
});

describe("indices à dessiner", () => {
  it("la plage, plus la ligne choisie si elle en sort, dans l'ordre", () => {
    expect(indices(10, 13)).toEqual([10, 11, 12]);
    expect(indices(10, 13, 11)).toEqual([10, 11, 12]);
    expect(indices(10, 13, 2)).toEqual([2, 10, 11, 12]);
    expect(indices(10, 13, 400)).toEqual([10, 11, 12, 400]);
  });
});
