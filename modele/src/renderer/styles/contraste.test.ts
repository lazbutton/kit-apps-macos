/**
 * Contraste des couleurs de texte (calcul WCAG 2) : le texte le plus faible, --texte-discret, reste lisible
 * (≥ 4,5) sur les fonds où il se pose : --fond-profond, --fond, --couche-1 (dialogues, toasts, élément
 * choisi). DESIGN.md § 2 et § 7 donnent les chiffres.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const jetons = readFileSync(join(import.meta.dirname, "jetons.css"), "utf8");

function couleur(nom: string): string {
  const m = new RegExp(`${nom}:\\s*(#[0-9a-f]{6})\\b`, "i").exec(jetons);
  if (!m) throw new Error(`${nom} : pas de couleur #rrggbb dans jetons.css`);
  return m[1];
}

/** Luminance relative (WCAG 2) d'une couleur #rrggbb. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

describe("contraste des textes", () => {
  it("le calcul suit WCAG (repères connus)", () => {
    expect(contraste("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contraste("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it.each(["--fond-profond", "--fond", "--couche-1"])("--texte-discret ≥ 4,5 sur %s", (fond) => {
    expect(contraste(couleur("--texte-discret"), couleur(fond))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["--fond-profond", "--fond", "--couche-1", "--couche-2"])("--texte-attenue ≥ 4,5 sur %s", (fond) => {
    expect(contraste(couleur("--texte-attenue"), couleur(fond))).toBeGreaterThanOrEqual(4.5);
  });

  it("la hiérarchie se voit : --texte > --texte-attenue > --texte-discret", () => {
    expect(luminance(couleur("--texte"))).toBeGreaterThan(luminance(couleur("--texte-attenue")));
    expect(contraste(couleur("--texte-attenue"), couleur("--texte-discret"))).toBeGreaterThanOrEqual(1.4);
  });
});
