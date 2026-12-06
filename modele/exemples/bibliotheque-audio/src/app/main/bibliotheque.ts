/**
 * ⚠ PROPRE À L'APP — la bibliothèque : les dossiers suivis, les sons qu'on y trouve, et la liste des
 * fichiers que l'interface a le droit de voir et d'écouter (connu). Une seule analyse à la fois ; une
 * demande faite pendant une analyse en relance une juste après. Rien n'est jamais écrit dans les dossiers
 * suivis. Sans Electron : testé par vitest.
 */
import fs from "node:fs";
import path from "node:path";
import type { Bibliotheque, DossierSuivi, Son } from "@app/commun/types";
import { urlApercu } from "@briques/apercus/main/adresse";
import { formatAudio } from "@briques/ecoute/commun/formats";
import { ErreurApp } from "@principal/erreurs";

/** Paquets macOS (projets, bibliothèques) : vus comme des fichiers par le Finder, on n'y descend pas. */
const PAQUETS = /\.(logicx|band|app|photoslibrary|musiclibrary|bundle)$/i;

/** Les sons d'un dossier suivi, jusqu'à `profondeur` niveaux de sous-dossiers ; les dossiers illisibles sont passés. */
export async function trouverSons(racine: string, profondeur: number): Promise<Son[]> {
  const sons: Son[] = [];
  const parcourir = async (dossier: string, niveau: number): Promise<void> => {
    let entrees: fs.Dirent[];
    try {
      entrees = await fs.promises.readdir(dossier, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entrees) {
      if (e.name.startsWith(".")) continue;
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) {
        if (niveau < profondeur && !PAQUETS.test(e.name)) await parcourir(chemin, niveau + 1);
        continue;
      }
      const format = e.isFile() ? formatAudio(chemin) : null;
      if (!format) continue;
      const s = await fs.promises.stat(chemin).catch(() => null);
      if (!s?.size) continue;
      sons.push({
        chemin,
        url: urlApercu(chemin),
        nom: e.name,
        format: format.libelle,
        taille: s.size,
        modifie: s.mtimeMs,
        racine,
        dossier: path.relative(racine, dossier),
      });
    }
  };
  await parcourir(racine, 0);
  return sons;
}

function decrireDossier(chemin: string): DossierSuivi {
  const d: DossierSuivi = { chemin, nom: path.basename(chemin) || chemin };
  try {
    if (!fs.statSync(chemin).isDirectory()) d.erreur = "Ce n'est plus un dossier.";
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    d.erreur =
      code === "ENOENT"
        ? "Dossier introuvable : il a été déplacé, renommé, ou son disque est débranché."
        : code === "EACCES" || code === "EPERM"
          ? "Accès refusé : autorisez l'app dans Réglages Système › Confidentialité et sécurité › Fichiers et dossiers."
          : "Dossier illisible.";
  }
  return d;
}

export interface OptionsBibliotheque {
  /** Dossiers suivis au lancement. */
  dossiers: string[];
  /** Les dossiers suivis ont changé : à mémoriser. */
  surDossiers: (dossiers: string[]) => void;
  /** Profondeur de recherche (réglages). */
  profondeur: () => number;
  /** La bibliothèque a changé : à transmettre à l'interface. */
  surMaj: (b: Bibliotheque) => void;
  /** Dossier proposé quand aucun n'est suivi. */
  suggestion?: string;
}

export class ServiceBibliotheque {
  private dossiers: string[];
  private sons: Son[] = [];
  private analyse: Promise<void> | null = null;
  private aRefaire = false;
  private analyseeLe = 0;
  private connus = new Set<string>();

  constructor(private readonly o: OptionsBibliotheque) {
    this.dossiers = [...new Set(o.dossiers.filter((d) => path.isAbsolute(d)).map((d) => path.normalize(d)))];
    this.indexer();
  }

  etat(): Bibliotheque {
    const suggestion = !this.dossiers.length && this.o.suggestion && fs.existsSync(this.o.suggestion) ? this.o.suggestion : undefined;
    return {
      dossiers: this.dossiers.map(decrireDossier),
      sons: this.sons,
      analyse: this.analyse !== null,
      analyseeLe: this.analyseeLe,
      ...(suggestion ? { suggestion } : {}),
    };
  }

  /** L'interface peut-elle montrer, écouter ou afficher dans le Finder ce chemin ? Seulement ce que l'analyse a trouvé. */
  connu(chemin: string): boolean {
    return this.connus.has(path.normalize(chemin));
  }

  async ajouter(chemin: string): Promise<Bibliotheque> {
    const dossier = path.normalize(chemin);
    let s: fs.Stats;
    try {
      s = fs.statSync(dossier);
    } catch {
      throw new ErreurApp(`Dossier introuvable : « ${path.basename(dossier)} ».`, "ENOENT");
    }
    if (!s.isDirectory()) throw new ErreurApp("Choisissez un dossier : ses sons et ceux de ses sous-dossiers seront suivis.", "PAS_UN_DOSSIER");
    const englobant = this.dossiers.find((d) => dossier === d || dossier.startsWith(`${d}/`));
    if (englobant) throw new ErreurApp(`Ce dossier est déjà suivi (dans « ${path.basename(englobant)} »).`, "DEJA_SUIVI");
    // un dossier qui englobe des dossiers suivis les remplace
    this.dossiers = [...this.dossiers.filter((d) => !d.startsWith(`${dossier}/`)), dossier].sort((a, b) => path.basename(a).localeCompare(path.basename(b), "fr"));
    this.o.surDossiers(this.dossiers);
    await this.actualiser();
    return this.etat();
  }

  async retirer(chemin: string): Promise<Bibliotheque> {
    const dossier = path.normalize(chemin);
    this.dossiers = this.dossiers.filter((d) => d !== dossier);
    this.sons = this.sons.filter((s) => s.racine !== dossier);
    this.indexer();
    this.o.surDossiers(this.dossiers);
    this.o.surMaj(this.etat());
    return this.etat();
  }

  /** Relit tous les dossiers suivis ; se termine quand la bibliothèque est à jour. */
  actualiser(): Promise<void> {
    if (this.analyse) {
      this.aRefaire = true;
      return this.analyse;
    }
    this.analyse = (async () => {
      // laisse this.analyse être posée : l'interface apprend qu'une analyse commence
      await Promise.resolve();
      this.o.surMaj(this.etat());
      do {
        this.aRefaire = false;
        const dossiers = [...this.dossiers];
        const resultats = await Promise.all(dossiers.map((d) => trouverSons(d, this.o.profondeur()).catch(() => [] as Son[])));
        // un dossier retiré pendant l'analyse ne revient pas
        this.sons = resultats.flat().filter((s) => this.dossiers.includes(s.racine));
        this.analyseeLe = Date.now();
        this.indexer();
      } while (this.aRefaire);
    })().finally(() => {
      this.analyse = null;
      this.o.surMaj(this.etat());
    });
    return this.analyse;
  }

  private indexer(): void {
    this.connus = new Set<string>([...this.dossiers, ...this.sons.map((s) => s.chemin)]);
  }
}
