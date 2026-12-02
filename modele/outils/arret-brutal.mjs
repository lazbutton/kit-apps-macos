#!/usr/bin/env node
/**
 * Essai d'arrêt brutal : vérifie pour de vrai ce que l'app promet quand elle est tuée en plein lot
 * (plantage, coupure de courant, « Forcer à quitter »).
 *  1. lance l'app (fenêtre cachée, données dans un dossier temporaire) avec des fichiers à traiter ;
 *  2. la tue (SIGKILL) pendant qu'un traitement écrit sa sortie ;
 *  3. vérifie qu'aucun de ses processus (traitement, outils externes) ne lui survit et que la file est
 *     enregistrée ;
 *  4. la relance : les fichiers partiels doivent être supprimés et les travaux interrompus reprendre ;
 *     la sortie normale ne doit laisser aucun processus.
 *
 *   npm run arret-brutal                        avec les fichiers de la démonstration
 *   npm run arret-brutal -- ~/Sons/a.wav …      avec vos fichiers (premier préréglage), assez longs à traiter
 * Option : --sans-build. Code de sortie 0 si tout est conforme, 1 sinon (avec le journal de l'app).
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const racine = path.join(import.meta.dirname, "..");
let build = true;
const fichiers = [];
for (const a of process.argv.slice(2)) {
  if (a === "--sans-build") build = false;
  else if (a.startsWith("--")) {
    console.error(`Option inconnue : ${a}`);
    process.exit(2);
  } else fichiers.push(path.resolve(a));
}
for (const f of fichiers) {
  if (!fs.existsSync(f)) {
    console.error(`Fichier introuvable : ${f}`);
    process.exit(2);
  }
}

if (build) {
  const r = spawnSync(path.join(racine, "node_modules", ".bin", "electron-vite"), ["build", "--logLevel", "warn"], { cwd: racine, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const electron = createRequire(import.meta.url)("electron");
const donnees = fs.mkdtempSync(path.join(os.tmpdir(), "kit-arret-brutal-"));
const ACTIFS = new Set(["analyse", "traitement", "verification"]);
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

function lire(nom) {
  try {
    return JSON.parse(fs.readFileSync(path.join(donnees, nom), "utf8"));
  } catch {
    return null;
  }
}

function vivant(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Processus lancés par `pid`, et leurs descendants (rendu, processus de traitement, outils). */
function descendants(pid) {
  let enfants = [];
  try {
    enfants = execFileSync("/usr/bin/pgrep", ["-P", String(pid)], { encoding: "utf8" }).split("\n").filter(Boolean).map(Number);
  } catch {
    // aucun enfant
  }
  return enfants.flatMap((e) => [e, ...descendants(e)]);
}

let echecs = 0;
function constat(ok, message) {
  console.log(`${ok ? "✓" : "✗"} ${message}`);
  if (!ok) echecs++;
}

function lancer(env, extra = []) {
  const enfant = spawn(electron, [".", ...extra], { cwd: racine, env: { ...process.env, KIT_DONNEES: donnees, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let sortie = "";
  enfant.stdout.on("data", (d) => (sortie += d));
  enfant.stderr.on("data", (d) => (sortie += d));
  return { enfant, sortie: () => sortie };
}

/** Garde la trace de tous les processus apparus sous `pid` pendant qu'il tourne. */
function releverDescendants(pid) {
  const vus = new Set();
  const minuterie = setInterval(() => descendants(pid).forEach((p) => vus.add(p)), 150);
  return () => {
    clearInterval(minuterie);
    return [...vus];
  };
}

console.log(`Données de l'essai : ${donnees}`);

// 1. Premier lancement : attendre qu'un traitement écrive une sortie, puis tuer l'app.
const premier = lancer({ KIT_CAPTURE: path.join(donnees, "avant.png"), KIT_CAPTURE_ATTENTE: "600000", ...(fichiers.length ? {} : { KIT_DEMO: "1" }) }, fichiers);
const finReleve1 = releverDescendants(premier.enfant.pid);
let pret = false;
for (let i = 0; i < 300 && !pret && premier.enfant.exitCode === null; i++) {
  await attendre(100);
  const enCours = lire("travaux.json")?.travaux?.some((t) => ACTIFS.has(t.etat));
  const partiels = (lire("temporaires.json") ?? []).filter((t) => fs.existsSync(t));
  pret = !!enCours && partiels.length > 0;
}
if (!pret) {
  premier.enfant.kill("SIGKILL");
  finReleve1();
  console.log(premier.sortie());
  console.error("✗ Aucun traitement en train d'écrire une sortie dans les 30 s : donnez des fichiers plus longs à traiter.");
  process.exit(1);
}
await attendre(300);
const processus1 = [...new Set([...finReleve1(), ...descendants(premier.enfant.pid)])];
process.kill(premier.enfant.pid, "SIGKILL");
await attendre(2500);
const survivants = processus1.filter(vivant);
constat(
  survivants.length === 0,
  survivants.length
    ? `${survivants.length} processus survivent à l'app tuée : ${survivants.join(", ")}`
    : `les ${processus1.length} processus de l'app (rendu, traitements, outils) se sont arrêtés avec elle`,
);

const avant = lire("travaux.json");
const interrompus = (avant?.travaux ?? []).filter((t) => ACTIFS.has(t.etat));
const partiels = (lire("temporaires.json") ?? []).filter((t) => fs.existsSync(t));
constat(interrompus.length > 0, `file enregistrée sur disque : ${avant?.travaux?.length ?? 0} travaux, dont ${interrompus.length} en cours au moment de l'arrêt`);
console.log(`  ${partiels.length} fichier(s) partiel(s) laissé(s) par l'arrêt`);

// 2. Relance : partiels supprimés, travaux interrompus repris, sortie normale sans processus restant.
const second = lancer({ KIT_CAPTURE: path.join(donnees, "apres.png"), KIT_CAPTURE_ATTENTE: "3000" });
const finReleve2 = releverDescendants(second.enfant.pid);
const code = await new Promise((r) => {
  const limite = setTimeout(() => {
    second.enfant.kill("SIGKILL");
    r(null);
  }, 60_000);
  second.enfant.on("exit", (c) => {
    clearTimeout(limite);
    r(c);
  });
});
const processus2 = finReleve2();
constat(code === 0, code === 0 ? "relance puis sortie normale" : `la relance a échoué (code ${code})`);
const restants = partiels.filter((p) => fs.existsSync(p));
constat(restants.length === 0, restants.length ? `fichiers partiels toujours présents : ${restants.join(", ")}` : `fichiers partiels supprimés au lancement : ${partiels.length}`);
const apres = lire("travaux.json");
const repris = interrompus.filter((t) => apres?.travaux?.find((x) => x.id === t.id)?.journal?.some((l) => l.includes("arrêt brutal")));
constat(repris.length === interrompus.length, `travaux interrompus repris au lancement : ${repris.length}/${interrompus.length}`);
await attendre(1500);
const orphelins = processus2.filter(vivant);
constat(orphelins.length === 0, orphelins.length ? `${orphelins.length} processus survivent à la sortie normale : ${orphelins.join(", ")}` : "aucun processus ne survit à la sortie normale");

console.log(`Capture après la relance : ${path.join(donnees, "apres.png")}`);
if (echecs) console.log(`\n--- journal du premier lancement\n${premier.sortie()}\n--- journal de la relance\n${second.sortie()}`);
process.exit(echecs ? 1 : 0);
