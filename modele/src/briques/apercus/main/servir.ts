/**
 * Réponse du protocole pour un fichier, entière ou par plage d'octets (« Range: bytes=… ») : une balise
 * <audio> ou <video> peut se déplacer dans le fichier sans tout charger. Sans Electron : testé par vitest.
 */
import fs from "node:fs";
import { Readable } from "node:stream";

export async function servirFichier(chemin: string, requete: Request, type: string): Promise<Response> {
  const taille = (await fs.promises.stat(chemin)).size;
  const entetes: Record<string, string> = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-store" };
  let debut = 0;
  let fin = taille - 1;
  let statut = 200;
  const plage = /^bytes=(\d*)-(\d*)$/.exec(requete.headers.get("range")?.trim() ?? "");
  if (plage && taille > 0 && (plage[1] !== "" || plage[2] !== "")) {
    if (plage[1] === "") debut = Math.max(0, taille - Number(plage[2]));
    else {
      debut = Number(plage[1]);
      if (plage[2] !== "") fin = Math.min(Number(plage[2]), taille - 1);
    }
    if (debut > fin) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${taille}` } });
    statut = 206;
    entetes["Content-Range"] = `bytes ${debut}-${fin}/${taille}`;
  }
  entetes["Content-Length"] = String(Math.max(0, fin - debut + 1));
  if (taille === 0) return new Response(null, { status: 200, headers: entetes });
  const flux = Readable.toWeb(fs.createReadStream(chemin, { start: debut, end: fin })) as ReadableStream<Uint8Array>;
  return new Response(flux, { status: statut, headers: entetes });
}
