#!/usr/bin/env node
/**
 * Icône de l'app : build/icon.svg → build/icon.png (1024 × 1024, fond transparent), dessinée par Electron
 * (le même moteur que l'interface : dégradés, filtres et polices rendus comme à l'écran).
 *
 *   npm run icone                      build/icon.svg → build/icon.png
 *   npm run icone -- --modele          crée build/icon.svg à retoucher (forme macOS, fond sombre, initiale)
 *   npm run icone -- autre.svg         une autre source
 *
 * La forme des icônes macOS : un carré aux coins continus (superellipse) de 824 px centré dans 1024 px,
 * marge de 100 px. Sur ce fond, un seul dessin simple, lisible à 32 px (Dock réduit, Finder en liste).
 */
import electron from "electron";
import fs from "node:fs";
import path from "node:path";

const racine = path.join(import.meta.dirname, "..");
const SORTIE = path.join(racine, "build", "icon.png");

/** Contour d'une superellipse (|x|⁵ + |y|⁵ = 1) : le « squircle » des icônes macOS, 824 px dans 1024. */
function squircle(centre = 512, demi = 412, n = 5, points = 360) {
  const d = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * 2 * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = centre + demi * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = centre + demi * Math.sign(s) * Math.abs(s) ** (2 / n);
    d.push(`${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${d.join(" ")} Z`;
}

function modele(nom) {
  const initiale = ([...nom.trim()][0] ?? "A").toUpperCase();
  const forme = squircle();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<!--
  Icône de ${nom} : à retoucher. Garder la forme (fond), remplacer l'initiale par un dessin simple qui dit
  ce que fait l'app (une forme, deux couleurs au plus), lisible à 32 px. Puis : npm run icone
-->
<defs>
  <linearGradient id="fond" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202020"/><stop offset="1" stop-color="#0b0b0b"/></linearGradient>
  <linearGradient id="bord" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.04"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.08"/></linearGradient>
  <filter id="ombre" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity="0.45"/></filter>
</defs>
<path d="${forme}" fill="url(#fond)" filter="url(#ombre)"/>
<path d="${forme}" fill="none" stroke="url(#bord)" stroke-width="4"/>
<!-- le dessin de l'app (ici l'initiale, couleur d'accent du design system) -->
<text x="512" y="512" dy="0.35em" text-anchor="middle" font-family="-apple-system, 'SF Pro Display', 'Helvetica Neue', sans-serif" font-size="500" font-weight="600" fill="#a2bcff">${initiale}</text>
</svg>
`;
}

// ------------------------------------------------------------------ dans Node : préparer, puis lancer Electron

if (typeof electron === "string") {
  const args = process.argv.slice(2);
  const source = path.resolve(args.find((a) => !a.startsWith("--")) ?? path.join(racine, "build", "icon.svg"));

  if (args.includes("--modele")) {
    if (fs.existsSync(source)) {
      console.error(`${path.relative(racine, source)} existe déjà : rien n'est écrasé.`);
      process.exit(1);
    }
    const { productName, name } = JSON.parse(fs.readFileSync(path.join(racine, "package.json"), "utf8"));
    fs.mkdirSync(path.dirname(source), { recursive: true });
    fs.writeFileSync(source, modele(productName ?? name ?? "App"));
    console.log(`Modèle écrit : ${path.relative(racine, source)}`);
  }
  if (!fs.existsSync(source)) {
    console.error(`Source introuvable : ${path.relative(racine, source)}. Pour partir d'un modèle : npm run icone -- --modele`);
    process.exit(1);
  }
  const { spawn } = await import("node:child_process");
  const enfant = spawn(electron, [import.meta.filename], { stdio: "inherit", env: { ...process.env, ICONE_SOURCE: source, ICONE_SORTIE: SORTIE } });
  enfant.on("exit", (code) => process.exit(code ?? 1));
} else {
  // ------------------------------------------------------------------ dans Electron : dessiner et écrire le PNG
  // pas d'attente au premier niveau ici : Electron n'émettrait « ready » qu'après elle (blocage)
  const { app, BrowserWindow } = electron;
  app.dock?.hide();
  void app.whenReady().then(() => dessiner(app, BrowserWindow, process.env.ICONE_SOURCE, process.env.ICONE_SORTIE));
}

async function dessiner(app, BrowserWindow, source, sortie) {
  try {
    const svg = fs.readFileSync(source).toString("base64");
    const page = `<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden"><img id="i" width="1024" height="1024" src="data:image/svg+xml;base64,${svg}"></body></html>`;
    const fenetre = new BrowserWindow({ width: 1024, height: 1024, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
    await fenetre.loadURL(`data:text/html;base64,${Buffer.from(page).toString("base64")}`);
    const ok = await fenetre.webContents.executeJavaScript(
      `new Promise((r) => { const i = document.getElementById("i"); i.complete ? r(i.naturalWidth > 0) : ((i.onload = () => r(true)), (i.onerror = () => r(false))); })`,
    );
    if (!ok) throw new Error(`${path.basename(source)} n'est pas un SVG lisible.`);
    await new Promise((r) => setTimeout(r, 200));
    let image = await fenetre.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 });
    if (image.getSize().width !== 1024) image = image.resize({ width: 1024, height: 1024, quality: "best" });
    fs.mkdirSync(path.dirname(sortie), { recursive: true });
    fs.writeFileSync(sortie, image.toPNG());
    console.log(`Icône : ${path.relative(racine, sortie)} (1024 × 1024). Regardez-la, et à 32 px : sips -Z 32 build/icon.png --out /tmp/icone-32.png`);
    app.exit(0);
  } catch (e) {
    console.error(`Icône non produite : ${e instanceof Error ? e.message : e}`);
    app.exit(1);
  }
}
