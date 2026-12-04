#!/usr/bin/env node
/**
 * Contrôle du design system (DESIGN.md) — npm run design, code de sortie 1 en cas d'écart. Il porte sur
 * l'interface du cœur (src/renderer), celle des briques (src/briques/<brique>/renderer) et celle de l'app
 * (src/app/renderer) :
 *  1. feuilles de style : couleurs, tailles de texte et durées uniquement par les jetons (jetons.css),
 *     chaque var(--…) définie, dimensions en px sur la grille de 2 px (0,5 / 1 / 1,5 / 3 px pour les traits) ;
 *  2. chaque jeton de jetons.css est documenté dans DESIGN.md ;
 *  3. index.html : CSP stricte, ni style ni script en ligne ;
 *  4. composants React : pas de style en ligne (sauf propriétés --x), pas de couleur en dur, classes
 *     connues des feuilles de style, textes en français avec « … » (un caractère).
 * Les classes définies mais jamais utilisées sont signalées sans faire échouer le contrôle.
 */
import fs from "node:fs";
import path from "node:path";

const racine = path.join(import.meta.dirname, "..");
const dossierInterface = path.join(racine, "src", "renderer");
const dossierStyles = path.join(dossierInterface, "styles");
const dossierBriques = path.join(racine, "src", "briques");
const ecarts = [];
const signaler = (fichier, ligne, message) => ecarts.push(`${path.relative(racine, fichier)}:${ligne}  ${message}`);
const lire = (f) => fs.readFileSync(f, "utf8");

function fichiers(dossier, motif) {
  const sortie = [];
  if (!fs.existsSync(dossier)) return sortie;
  for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
    const chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) sortie.push(...fichiers(chemin, motif));
    else if (motif.test(entree.name)) sortie.push(chemin);
  }
  return sortie;
}

// les interfaces vérifiées : le cœur, chaque brique, l'index des briques (catalogue) et l'app
const briques = fs.existsSync(dossierBriques) ? fs.readdirSync(dossierBriques, { withFileTypes: true }).filter((e) => e.isDirectory()) : [];
const interfaces = [dossierInterface, ...briques.map((b) => path.join(dossierBriques, b.name, "renderer")), path.join(racine, "src", "app", "renderer")];
const dansInterfaces = (motif) => [
  ...interfaces.flatMap((d) => fichiers(d, motif)),
  ...(fs.existsSync(dossierBriques) ? fs.readdirSync(dossierBriques).filter((n) => motif.test(n)).map((n) => path.join(dossierBriques, n)) : []),
];

// ------------------------------------------------------------------ 1. feuilles de style
const fichierJetons = path.join(dossierStyles, "jetons.css");
const jetons = lire(fichierJetons);
const definis = new Set([...jetons.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
// propriétés posées par les composants via style (seul style en ligne permis) : DESIGN.md § 4
const PROPRIETES_LOCALES = new Set(["--p", "--y", "--total", "--avance"]);
const classesCss = new Set();

for (const f of dansInterfaces(/\.css$/).filter((x) => x !== fichierJetons)) {
  const texte = lire(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  for (const m of texte.matchAll(/([^{}]+)\{/g)) {
    for (const c of m[1].replace(/url\([^)]*\)/g, "").matchAll(/\.([a-zA-Z][\w-]*)/g)) classesCss.add(c[1]);
  }
  let declarationPolice = false;
  texte.split("\n").forEach((brute, i) => {
    const l = brute.replace(/url\("data:[^"]*"\)/g, "");
    const n = i + 1;
    if (/@font-face/.test(l)) declarationPolice = true;
    if (declarationPolice) {
      if (l.includes("}")) declarationPolice = false;
      return;
    }
    if (/#[0-9a-f]{3,8}\b/i.test(l) || /\b(rgba?|hsla?)\(/.test(l)) signaler(f, n, "couleur en dur : utiliser un jeton de jetons.css");
    if (/font(-size)?\s*:\s*[^;]*\b\d+(\.\d+)?px/.test(l)) signaler(f, n, "taille de texte en dur : --t-xs … --t-xl");
    if (/(transition|animation)\s*:/.test(l) && /\b\d*\.?\d+m?s\b/.test(l) && !/var\(--d-/.test(l)) signaler(f, n, "durée en dur : --d-rapide, --d-normal…");
    if (/font-weight\s*:\s*\d/.test(l)) signaler(f, n, "graisse en dur : --g-normal ou --g-moyen");
    for (const m of l.matchAll(/var\((--[a-z0-9-]+)/g)) {
      if (!definis.has(m[1]) && !PROPRIETES_LOCALES.has(m[1])) signaler(f, n, `jeton inconnu ${m[1]}`);
    }
    for (const m of l.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)) {
      const v = Number(m[1]);
      if (v > 3 && v % 2 !== 0) signaler(f, n, `${m[1]}px hors de la grille de 2 px`);
    }
  });
}

// ------------------------------------------------------------------ 2. jetons documentés
const design = lire(path.join(racine, "DESIGN.md"));
const documentes = [...design.matchAll(/`(--[a-z0-9-]+)(\*?)`/g)].map((m) => ({ nom: m[1], prefixe: m[2] === "*" }));
for (const jeton of definis) {
  const ok = documentes.some((d) => (d.prefixe ? jeton.startsWith(d.nom) : d.nom === jeton));
  if (!ok) {
    const ligne = jetons.split("\n").findIndex((l) => l.includes(`${jeton}:`)) + 1;
    signaler(fichierJetons, ligne, `jeton ${jeton} absent de DESIGN.md § 2`);
  }
}

// ------------------------------------------------------------------ 3. index.html
const fichierHtml = path.join(dossierInterface, "index.html");
const html = lire(fichierHtml);
const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]*)"/.exec(html)?.[1];
if (!csp) signaler(fichierHtml, 1, "politique de sécurité (CSP) absente");
else if (/unsafe-inline|unsafe-eval|\*/.test(csp)) signaler(fichierHtml, 1, "CSP trop permissive (unsafe-inline, unsafe-eval ou *)");
html.split("\n").forEach((l, i) => {
  if (/\sstyle="/.test(l)) signaler(fichierHtml, i + 1, "style en ligne interdit");
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(l)) signaler(fichierHtml, i + 1, "script en ligne interdit");
});

// ------------------------------------------------------------------ 4. composants React
const ANGLAIS =
  /\b(Settings|Cancel|Save|Delete|Remove|Loading|Error|Warning|Submit|Close|Open|Add|Browse|Choose|Drop|Processing|Done|Failed|Queue|Waiting|Retry|Search|Show|Hide|Edit|New|Copy|Paste|Undo|Folder|Preset|Output|Input|Success|Watch|Clear)\b/;
const classesUtilisees = new Set();

for (const f of dansInterfaces(/\.tsx?$/).filter((x) => !x.endsWith(".test.ts"))) {
  const jsx = f.endsWith(".tsx");
  const texte = lire(f);
  texte.split("\n").forEach((l, i) => {
    const n = i + 1;
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
    const style = /style=\{(.*)/.exec(l);
    if (style) {
      for (const m of style[1].matchAll(/(?:\{|,)\s*(["']?)([\w-]+)\1\s*:/g)) {
        if (!m[2].startsWith("--")) signaler(f, n, `style en ligne (${m[2]}) : utiliser une classe ; seules les propriétés --x sont permises`);
      }
    }
    if (/["'`][^"'`]*#[0-9a-fA-F]{3,8}\b/.test(l) && !/getElementById|querySelector|href=/.test(l)) signaler(f, n, "couleur en dur : utiliser une classe et un jeton");
    const textes = [
      ...(jsx ? [...l.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).filter((t) => !/=>|\(\.\.\.\w|^\s*[)(;,]/.test(t)) : []),
      ...[...l.matchAll(/\b(?:title|titre|placeholder|aria-label|alt|libelle|etiquette|message|texte)=(?:"([^"]+)"|\{`([^`]+)`\})/g)].map((m) => m[1] ?? m[2]),
      ...[...l.matchAll(/\btoast\(\s*["`]([^"`]+)/g)].map((m) => m[1]),
    ];
    for (const t of textes) {
      if (ANGLAIS.test(t)) signaler(f, n, `libellé en anglais (« ${t.trim()} ») : l'interface est en français`);
      if (t.includes("...")) signaler(f, n, "« ... » : utiliser le caractère « … »");
    }
    for (const m of l.matchAll(/className="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) classesUtilisees.add(`${c}|${f}|${n}`);
    // classes littérales passées à cx(), sauf les valeurs comparées (variante !== "normal")
    for (const m of l.matchAll(/\bcx\(([^)]*)\)/g)) {
      for (const c of m[1].matchAll(/(?<![=!]=\s*|[=!]==\s*)"([a-z][\w-]*)"/g)) classesUtilisees.add(`${c[1]}|${f}|${n}`);
    }
  });
}

const nomsUtilises = new Set();
for (const entree of classesUtilisees) {
  const [classe, f, n] = entree.split("|");
  nomsUtilises.add(classe);
  if (!classesCss.has(classe)) signaler(f, n, `classe « ${classe} » absente des feuilles de style`);
}

// ------------------------------------------------------------------ bilan
const nonUtilisees = [...classesCss].filter((c) => !nomsUtilises.has(c)).sort();
if (ecarts.length) {
  console.log(`Design system : ${ecarts.length} écart(s)\n${ecarts.join("\n")}`);
  process.exit(1);
}
console.log(`Design system : conforme (${definis.size} jetons, ${classesCss.size} classes).`);
if (nonUtilisees.length && process.argv.includes("--detail")) console.log(`Classes définies sans usage statique : ${nonUtilisees.join(", ")}`);
