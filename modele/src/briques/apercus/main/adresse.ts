/**
 * Adresses apercu:// des fichiers montrés à l'interface : apercu://f/<chemin en base64url>, sans ambiguïté
 * sur « / », « # », « ? » ni les accents. Sans Electron : testé par vitest.
 */
import path from "node:path";

export const SCHEMA_APERCU = "apercu";

/** Adresse d'un fichier pour l'interface (une balise <img>, <audio>, <video>). */
export function urlApercu(chemin: string): string {
  return `${SCHEMA_APERCU}://f/${Buffer.from(chemin, "utf8").toString("base64url")}`;
}

/** Chemin désigné par une adresse apercu:// (sa requête éventuelle ignorée), ou null si elle est mal formée. */
export function cheminDeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== `${SCHEMA_APERCU}:`) return null;
    const chemin = Buffer.from(u.pathname.replace(/^\//, ""), "base64url").toString("utf8");
    return path.isAbsolute(chemin) ? path.normalize(chemin) : null;
  } catch {
    return null;
  }
}
