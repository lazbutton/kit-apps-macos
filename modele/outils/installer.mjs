#!/usr/bin/env node
/**
 * Installer l'app sur ce Mac : la construire (npm run paquet:app), quitter proprement celle qui tourne
 * (elle demande confirmation si elle travaille), la remplacer dans /Applications (l'ancienne est gardée dans
 * dist/precedente/), puis la relancer.
 *
 *   npm run installer                         construire, installer, relancer
 *   npm run installer -- --dock               … et l'ajouter au Dock (si elle n'y est pas)
 *   npm run installer -- --sans-build         installer ce que contient déjà dist/
 *   npm run installer -- --sans-lancement     ne pas la relancer
 *   npm run installer -- --destination <dossier>   ailleurs que dans /Applications (essais)
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const racine = path.join(import.meta.dirname, "..");
const args = process.argv.slice(2);
const options = { build: true, lancer: true, dock: false, destination: "/Applications" };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--sans-build") options.build = false;
  else if (a === "--sans-lancement") options.lancer = false;
  else if (a === "--dock") options.dock = true;
  else if (a === "--destination") options.destination = path.resolve(args[++i] ?? "");
  else {
    console.error(`Option inconnue : ${a}`);
    process.exit(2);
  }
}

const echec = (message) => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};
const executer = (commande, arguments_, o = {}) => spawnSync(commande, arguments_, { encoding: "utf8", ...o });
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ ce qu'on installe

const { productName } = JSON.parse(fs.readFileSync(path.join(racine, "package.json"), "utf8"));
const appId = /^appId:\s*["']?([^"'\s#]+)/m.exec(fs.readFileSync(path.join(racine, "electron-builder.yml"), "utf8"))?.[1];
if (!productName || !appId) echec("productName (package.json) ou appId (electron-builder.yml) manquant.");
if (productName.includes("{{")) echec("Le projet n'a pas encore de nom : il se crée avec nouveau-projet.sh.");

const nomApp = `${productName}.app`;
const construite = path.join(racine, "dist", process.arch === "arm64" ? "mac-arm64" : "mac", nomApp);
const installee = path.join(options.destination, nomApp);

if (options.build) {
  console.log(`Construction de ${nomApp}…`);
  const bin = (outil) => path.join(racine, "node_modules", ".bin", outil);
  const etapes = [
    [bin("electron-vite"), ["build", "--logLevel", "warn"]],
    [bin("electron-builder"), ["--mac", "dir", process.arch === "arm64" ? "--arm64" : "--x64"]],
  ];
  for (const [commande, a] of etapes) {
    const r = executer(commande, a, { cwd: racine, stdio: "inherit" });
    if (r.status !== 0) echec(`La construction a échoué (${path.basename(commande)}).`);
  }
}
if (!fs.existsSync(construite)) echec(`${path.relative(racine, construite)} introuvable : lancez sans --sans-build.`);

// ------------------------------------------------------------------ quitter celle qui tourne

/** Numéro du processus de l'app (selon son identifiant), ou null si elle ne tourne pas. */
function pidApp() {
  const r = executer("lsappinfo", ["info", "-only", "pid", "-app", appId]);
  const pid = Number(/"?pid"?\s*=\s*(\d+)/.exec(r.stdout ?? "")?.[1]);
  return pid > 0 ? pid : null;
}

const pid = pidApp();
if (pid) {
  console.log(`${productName} est ouverte : on la quitte (elle demande confirmation si elle travaille)…`);
  // comme ⌘Q : la fermeture en deux temps du cœur enregistre tout et arrête les outils lancés
  process.kill(pid, "SIGTERM");
  for (let i = 0; i < 120 && pidApp() === pid; i++) await attendre(500);
  if (pidApp() === pid) echec(`${productName} ne s'est pas fermée (travail en cours ?). Quittez-la, puis relancez : npm run installer -- --sans-build`);
}

// ------------------------------------------------------------------ remplacer

fs.mkdirSync(options.destination, { recursive: true });
const nouvelle = `${installee}.nouvelle`;
fs.rmSync(nouvelle, { recursive: true, force: true });
// ditto garde les attributs étendus et la signature
let r = executer("ditto", [construite, nouvelle]);
if (r.status !== 0) echec(`Copie impossible vers ${options.destination} : ${r.stderr.trim()}`);
if (fs.existsSync(installee)) {
  const precedente = path.join(racine, "dist", "precedente", nomApp);
  fs.rmSync(precedente, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(precedente), { recursive: true });
  r = executer("mv", [installee, precedente]);
  if (r.status !== 0) echec(`Impossible de mettre l'ancienne version de côté : ${r.stderr.trim()}`);
  console.log(`Ancienne version gardée : ${path.relative(racine, precedente)}`);
}
fs.renameSync(nouvelle, installee);
// Launch Services : la nouvelle version (icône, types de fichiers) remplace l'ancienne dans le Finder et le Dock
executer("/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister", ["-f", installee]);
console.log(`✓ Installée : ${installee}`);

// ------------------------------------------------------------------ Dock

if (options.dock) {
  const dock = executer("defaults", ["read", "com.apple.dock", "persistent-apps"]).stdout ?? "";
  const url = `file://${encodeURI(installee)}/`;
  if (dock.includes(installee) || dock.includes(url)) console.log("Déjà dans le Dock.");
  else {
    const tuile = `<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>${url}</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>`;
    r = executer("defaults", ["write", "com.apple.dock", "persistent-apps", "-array-add", tuile]);
    if (r.status === 0) {
      executer("killall", ["Dock"]);
      console.log("✓ Ajoutée au Dock.");
    } else console.log(`Dock inchangé : ${r.stderr.trim()}`);
  }
}

// ------------------------------------------------------------------ relancer

if (options.lancer) {
  executer("open", [installee]);
  console.log(`✓ ${productName} est lancée.`);
}
