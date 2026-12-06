/**
 * Adresse de l'interface construite : app://interface/<fichier de out/renderer>. Chargée en file://, elle
 * pourrait lire tout le disque (« 'self' » de la CSP couvre alors tout file:) ; servie par ce protocole, elle
 * ne voit que son propre dossier. Sans Electron : testé par vitest.
 */
import path from "node:path";

export const SCHEMA_INTERFACE = "app";
export const HOTE_INTERFACE = "interface";
export const URL_INTERFACE = `${SCHEMA_INTERFACE}://${HOTE_INTERFACE}/index.html`;

const TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
  wasm: "application/wasm",
};

/** Type MIME d'un fichier de l'interface (un module JS servi sans le bon type est refusé par Chromium). */
export function typeInterface(chemin: string): string {
  return TYPES[path.extname(chemin).slice(1).toLowerCase()] ?? "application/octet-stream";
}

/**
 * Fichier de `racine` désigné par une adresse app://interface/…, ou null : autre adresse, chemin mal encodé,
 * ou qui sortirait du dossier (« ..%2f », « %2e%2e/ »…). La requête (?vue=catalogue) est ignorée.
 */
export function fichierInterface(racine: string, url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== `${SCHEMA_INTERFACE}:` || u.host !== HOTE_INTERFACE) return null;
  let relatif: string;
  try {
    relatif = decodeURIComponent(u.pathname);
  } catch {
    return null;
  }
  if (relatif.includes("\0") || relatif.includes("\\")) return null;
  if (relatif === "/" || relatif === "") relatif = "/index.html";
  const base = path.resolve(racine);
  const chemin = path.join(base, relatif);
  const rel = path.relative(base, chemin);
  if (!rel || rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) return null;
  return chemin;
}

/**
 * Une page de cette adresse peut-elle appeler les canaux IPC ? L'interface construite (app://interface), ou
 * le serveur de développement `dev` (même origine exacte : protocole, hôte et port), rien d'autre.
 */
export function origineAutorisee(url: string, dev?: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  // l'origine d'un schéma non spécial vaut « null » pour Node : on compare protocole et hôte
  if (u.protocol === `${SCHEMA_INTERFACE}:`) return u.host === HOTE_INTERFACE && !u.username && !u.password;
  if (!dev) return false;
  try {
    const d = new URL(dev);
    return (d.protocol === "http:" || d.protocol === "https:") && u.origin === d.origin;
  } catch {
    return false;
  }
}
