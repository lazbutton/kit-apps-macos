#!/usr/bin/env node
"use strict";
// Mise en paquet macOS : dist/<Nom>-darwin-arm64/<Nom>.app. Si icone/icone.png (1024 × 1024) existe,
// l'icône .icns est fabriquée avec sips et iconutil (outils de macOS).
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..");
const pkg = require(path.join(racine, "package.json"));
const png = path.join(racine, "icone", "icone.png");
const icns = path.join(racine, "icone", "app.icns");

if (fs.existsSync(png)) {
  const jeu = path.join(racine, "icone", "app.iconset");
  fs.rmSync(jeu, { recursive: true, force: true });
  fs.mkdirSync(jeu);
  for (const s of [16, 32, 128, 256, 512]) {
    for (const [f, n] of [[1, `icon_${s}x${s}.png`], [2, `icon_${s}x${s}@2x.png`]]) {
      execFileSync("sips", ["-z", String(s * f), String(s * f), png, "--out", path.join(jeu, n)], { stdio: "ignore" });
    }
  }
  execFileSync("iconutil", ["-c", "icns", jeu, "-o", icns]);
  fs.rmSync(jeu, { recursive: true, force: true });
}

const args = [".", pkg.productName, "--platform=darwin", "--arch=arm64", "--out=dist", "--overwrite",
  `--app-bundle-id=fr.${pkg.name}.app`, "--ignore=^/dist", "--ignore=^/outils"];
if (fs.existsSync(icns)) args.push(`--icon=${icns}`);
execFileSync(path.join(racine, "node_modules", ".bin", "electron-packager"), args, { cwd: racine, stdio: "inherit" });
