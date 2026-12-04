/**
 * Où trouver les outils externes que l'app déclare (ex. ffmpeg). Ordre : chemin personnalisé des réglages
 * → paquet npm embarqué (déplié de l'asar) → Homebrew, /usr/local/bin, /usr/bin, puis le PATH (réduit
 * quand l'app est lancée depuis le Finder).
 *
 *   const outils = creerOutils({ ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] } });
 *   const ffmpeg = outils.chemin("ffmpeg", reglages.binaires);   // ou ErreurApp « OUTIL_ABSENT » explicite
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ErreurApp } from "@principal/erreurs";
import type { DeclarationBinaire, EtatBinaire } from "../commun/types";

const DOSSIERS_SYSTEME = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"];

const requerir = createRequire(import.meta.url);

/** Dans l'app empaquetée, un binaire embarqué est dans app.asar.unpacked, pas dans app.asar. */
export function cheminDeplie(chemin: string): string {
  return chemin.replace(/app\.asar(?=[/\\])/, "app.asar.unpacked");
}

function executable(chemin: string): boolean {
  try {
    fs.accessSync(chemin, fs.constants.X_OK);
    return fs.statSync(chemin).isFile();
  } catch {
    return false;
  }
}

/** « /Applications/Outil.app » → l'exécutable du paquet. */
function cheminDApp(chemin: string): string {
  if (!chemin.endsWith(".app")) return chemin;
  return path.join(chemin, "Contents", "MacOS", path.basename(chemin, ".app"));
}

export function resoudreBinaire(nom: string, personnalise: string, declarations: Record<string, DeclarationBinaire>): EtatBinaire {
  const decl = declarations[nom];
  if (!decl) throw new Error(`outil inconnu : ${nom}`);
  const base = { nom, libelle: decl.libelle };

  if (personnalise.trim()) {
    const chemin = cheminDApp(personnalise.trim());
    return executable(chemin)
      ? { ...base, chemin, origine: "reglage" }
      : { ...base, chemin: null, origine: null, erreur: `${decl.libelle} : chemin des réglages introuvable ou non exécutable (${chemin})` };
  }

  if (decl.embarque) {
    try {
      const mod = requerir(decl.embarque) as unknown;
      const brut = decl.champ ? (mod as Record<string, unknown>)[decl.champ] : ((mod as { default?: unknown }).default ?? mod);
      if (typeof brut === "string") {
        const chemin = cheminDeplie(brut);
        if (executable(chemin)) return { ...base, chemin, origine: "embarque" };
      }
    } catch {
      // paquet absent : on cherche dans le système
    }
  }

  const dossiers = [...DOSSIERS_SYSTEME, ...(process.env.PATH ?? "").split(path.delimiter).filter(Boolean)];
  for (const nomSysteme of decl.systeme ?? [nom]) {
    for (const dossier of new Set(dossiers)) {
      const chemin = path.join(dossier, nomSysteme);
      if (executable(chemin)) return { ...base, chemin, origine: "systeme" };
    }
  }
  return {
    ...base,
    chemin: null,
    origine: null,
    erreur: `${decl.libelle} introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages.`,
  };
}

export interface Outils<N extends string> {
  readonly declarations: Readonly<Record<N, DeclarationBinaire>>;
  /** Chemin d'un outil (`personnalises` : les chemins des réglages), ou ErreurApp « OUTIL_ABSENT » explicite. */
  chemin(nom: N, personnalises?: Partial<Record<string, string>>): string;
  /** État de chaque outil (trouvé où, ou pourquoi pas) : affiché dans les réglages et le diagnostic. */
  etats(personnalises?: Partial<Record<string, string>>): EtatBinaire[];
}

export function creerOutils<N extends string>(declarations: Record<N, DeclarationBinaire>): Outils<N> {
  return {
    declarations,
    chemin(nom, personnalises = {}) {
      const etat = resoudreBinaire(nom, personnalises[nom] ?? "", declarations);
      if (!etat.chemin) throw new ErreurApp(etat.erreur ?? `${nom} introuvable.`, "OUTIL_ABSENT");
      return etat.chemin;
    },
    etats(personnalises = {}) {
      return (Object.keys(declarations) as N[]).map((nom) => resoudreBinaire(nom, personnalises[nom] ?? "", declarations));
    },
  };
}
