#!/usr/bin/env node
"use strict";
/*
 * Vérifie que l'interface respecte le design system (DESIGN.md) :
 *  1. couleurs, tailles de texte et durées uniquement dans renderer/jetons.css ;
 *  2. chaque var(--…) utilisée est définie dans jetons.css ;
 *  3. espacements et dimensions en px sur la grille de 2 px (sauf 0,5 / 1 / 3 px, réservés aux traits) ;
 *  4. aucun style en ligne ni script en ligne dans index.html (CSP) ;
 *  5. textes d'interface en français : pas de libellés anglais courants.
 * Usage : npm run design (code de sortie 1 en cas d'écart).
 */
const fs = require("node:fs");
const path = require("node:path");

const dossier = path.join(__dirname, "..", "renderer");
const lire = (f) => fs.readFileSync(path.join(dossier, f), "utf8");
const ecarts = [];
const signaler = (fichier, ligne, message) => ecarts.push(`${fichier}:${ligne}  ${message}`);

const jetons = lire("jetons.css");
const definis = new Set([...jetons.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

for (const f of fs.readdirSync(dossier).filter((x) => x.endsWith(".css") && x !== "jetons.css")) {
  lire(f).split("\n").forEach((texte, i) => {
    const l = texte.replace(/url\("data:[^"]*"\)/g, "").replace(/\/\*.*?\*\//g, "");
    if (/#[0-9a-f]{3,8}\b/i.test(l) || /\b(rgba?|hsla?)\(/.test(l)) signaler(f, i + 1, "couleur en dur : utiliser un jeton");
    if (/font(-size)?\s*:\s*[^;]*\b\d+(\.\d+)?px/.test(l)) signaler(f, i + 1, "taille de texte en dur : --t-xs … --t-xl");
    if (/\b\d*\.?\d+m?s\b/.test(l) && /(transition|animation)/.test(l) && !/var\(--d-/.test(l)) {
      signaler(f, i + 1, "durée en dur : --d-rapide ou --d-normal");
    }
    for (const m of l.matchAll(/var\((--[a-z0-9-]+)/g)) {
      if (!definis.has(m[1]) && !/^--p$/.test(m[1])) signaler(f, i + 1, `jeton inconnu ${m[1]}`);
    }
    for (const m of l.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)) {
      const v = Number(m[1]);
      if (v > 3 && v % 2 !== 0) signaler(f, i + 1, `${m[1]}px hors grille de 2 px`);
    }
  });
}

const html = lire("index.html");
html.split("\n").forEach((l, i) => {
  if (/\sstyle="/.test(l)) signaler("index.html", i + 1, "style en ligne interdit");
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(l)) signaler("index.html", i + 1, "script en ligne interdit");
});

const anglais = /\b(Settings|Cancel|Save|Delete|Render|Loading|Error|Submit|Close|Open|New plant)\b/;
for (const f of fs.readdirSync(dossier).filter((x) => /\.(html|js)$/.test(x))) {
  lire(f).split("\n").forEach((l, i) => {
    const textes = [...l.matchAll(/>([^<>{}]+)<|"([^"]{3,})"|`([^`]{3,})`/g)].map((m) => m[1] || m[2] || m[3]);
    if (textes.some((t) => anglais.test(t))) signaler(f, i + 1, "libellé en anglais : l'interface est en français");
  });
}

if (ecarts.length) {
  console.log(`Design system : ${ecarts.length} écart(s)\n${ecarts.join("\n")}`);
  process.exit(1);
}
console.log(`Design system : conforme (${definis.size} jetons).`);
