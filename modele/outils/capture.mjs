#!/usr/bin/env node
/**
 * Capture de la fenêtre pour vérifier l'interface en la regardant (règle « vérifier en regardant »).
 * Construit l'app, la lance cachée avec des données temporaires (les réglages de l'utilisateur ne sont
 * jamais touchés), écrit un PNG puis quitte.
 *
 *   npm run capture                                   → /tmp/capture.png
 *   npm run capture -- sortie.png --demo              avec des fichiers d'exemple en cours de traitement
 *   npm run capture -- sortie.png --catalogue         catalogue des composants
 *   npm run capture -- sortie.png --script 'document.querySelector(".bouton.primaire").click()'
 * Options : --attente <ms> (1200, 3000 avec --demo), --taille <LxH> (1280x800), --sans-build.
 */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const racine = path.join(import.meta.dirname, "..");
const args = process.argv.slice(2);
const options = { sortie: path.join(os.tmpdir(), "capture.png"), taille: "1280x800", demo: false, build: true };

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--script") options.script = args[++i];
  else if (a === "--attente") options.attente = args[++i];
  else if (a === "--taille") options.taille = args[++i];
  else if (a === "--demo") options.demo = true;
  else if (a === "--catalogue") options.vue = "catalogue";
  else if (a === "--sans-build") options.build = false;
  else if (a.startsWith("--")) {
    console.error(`Option inconnue : ${a}`);
    process.exit(2);
  } else options.sortie = path.resolve(a);
}

if (options.build) {
  const r = spawnSync(path.join(racine, "node_modules", ".bin", "electron-vite"), ["build", "--logLevel", "warn"], { cwd: racine, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const electron = createRequire(import.meta.url)("electron");
const env = {
  ...process.env,
  KIT_CAPTURE: options.sortie,
  KIT_CAPTURE_TAILLE: options.taille,
  KIT_CAPTURE_ATTENTE: options.attente ?? (options.demo ? "3000" : "1200"),
};
if (options.script) env.KIT_CAPTURE_SCRIPT = options.script;
if (options.demo) env.KIT_DEMO = "1";
if (options.vue) env.KIT_VUE = options.vue;

const enfant = spawn(electron, ["."], { cwd: racine, env, stdio: "inherit" });
enfant.on("exit", (code) => process.exit(code ?? 1));
