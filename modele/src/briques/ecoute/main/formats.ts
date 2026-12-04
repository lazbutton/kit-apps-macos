/** Formats audio reconnus : libellé, type MIME, et si Chromium les lit tels quels. Sans Electron. */
import path from "node:path";

export interface FormatAudio {
  libelle: string;
  mime: string;
  /** Chromium le lit tel quel ; sinon il est converti en WAV le temps de l'écoute (afconvert). */
  natif: boolean;
}

const FORMATS: Record<string, FormatAudio> = {
  wav: { libelle: "WAV", mime: "audio/wav", natif: true },
  wave: { libelle: "WAV", mime: "audio/wav", natif: true },
  bwf: { libelle: "WAV", mime: "audio/wav", natif: true },
  mp3: { libelle: "MP3", mime: "audio/mpeg", natif: true },
  m4a: { libelle: "M4A", mime: "audio/mp4", natif: true },
  mp4: { libelle: "MP4", mime: "audio/mp4", natif: true },
  aac: { libelle: "AAC", mime: "audio/aac", natif: true },
  flac: { libelle: "FLAC", mime: "audio/flac", natif: true },
  ogg: { libelle: "OGG", mime: "audio/ogg", natif: true },
  opus: { libelle: "Opus", mime: "audio/ogg", natif: true },
  aif: { libelle: "AIFF", mime: "audio/aiff", natif: false },
  aiff: { libelle: "AIFF", mime: "audio/aiff", natif: false },
  aifc: { libelle: "AIFF", mime: "audio/aiff", natif: false },
  caf: { libelle: "CAF", mime: "audio/x-caf", natif: false },
};

/** Format d'un fichier audio d'après son extension ; null si ce n'est pas un format audio connu. */
export function formatAudio(chemin: string): FormatAudio | null {
  return FORMATS[path.extname(chemin).slice(1).toLowerCase()] ?? null;
}

/** Les extensions reconnues (sans point), pour trouver les fichiers audio d'un dossier. */
export const EXTENSIONS_AUDIO: readonly string[] = Object.keys(FORMATS);
