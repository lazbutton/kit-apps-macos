/** Types des outils externes, partagés par le principal et l'interface (état affiché dans les réglages). */

/** Outil externe déclaré par l'app (ex. ffmpeg) : où le trouver. */
export interface DeclarationBinaire {
  libelle: string;
  /** Paquet npm qui fournit le binaire (ex. "ffmpeg-static"), à déplier de l'asar au paquetage. */
  embarque?: string;
  /** Champ de l'export du paquet qui contient le chemin (ex. "path" pour ffprobe-static). */
  champ?: string;
  /** Noms à chercher dans Homebrew, /usr/local/bin, /usr/bin et le PATH. */
  systeme?: readonly string[];
}

export interface EtatBinaire {
  nom: string;
  libelle: string;
  chemin: string | null;
  origine: "reglage" | "embarque" | "systeme" | null;
  erreur?: string;
}
