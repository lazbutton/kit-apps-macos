/** Type MIME d'un fichier montré à l'interface, d'après son extension. Sans Electron : testé par vitest. */
import path from "node:path";

const TYPES: Record<string, string> = {
  // images que Chromium affiche
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  ico: "image/x-icon",
  // son
  wav: "audio/wav",
  wave: "audio/wav",
  bwf: "audio/wav",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  aifc: "audio/aiff",
  caf: "audio/x-caf",
  // vidéo (un .mp4 se lit aussi dans une balise <audio>)
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

export function typeMime(chemin: string): string {
  return TYPES[path.extname(chemin).slice(1).toLowerCase()] ?? "application/octet-stream";
}
