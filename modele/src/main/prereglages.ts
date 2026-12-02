/**
 * Préréglages : intégrés (ressources/prereglages/*.json, embarqués dans l'app à la construction,
 * lecture seule) et personnels (userData/prereglages/<id>.json). Un préréglage invalide sur disque est
 * ignoré et signalé dans le journal ; un enregistrement invalide est refusé avec ses erreurs.
 */
import fs from "node:fs";
import path from "node:path";
import { identifiantLibre, nomLibre, validerPrereglage, type Prereglage } from "@commun/prereglage";
import { journal } from "./journal";
import { ecrireJson } from "./stockage";

const BRUTS = import.meta.glob("../../ressources/prereglages/*.json", { eager: true, import: "default" }) as Record<string, unknown>;

/** Préréglages livrés avec l'app, validés (une erreur ici est un défaut du kit : les tests la détectent). */
export function prereglagesIntegres(): { prereglages: Prereglage[]; erreurs: string[] } {
  const prereglages: Prereglage[] = [];
  const erreurs: string[] = [];
  for (const [fichier, brut] of Object.entries(BRUTS)) {
    const { prereglage, erreurs: e } = validerPrereglage({ ...(brut as object), integre: true });
    if (e.length) erreurs.push(`${path.basename(fichier)} : ${e.join(" ; ")}`);
    else prereglages.push(prereglage);
  }
  prereglages.sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, "fr"));
  return { prereglages, erreurs };
}

export class Prereglages {
  private integres: Prereglage[];
  private personnels = new Map<string, Prereglage>();
  private abonnes = new Set<(liste: Prereglage[]) => void>();

  constructor(private dossier: string) {
    const { prereglages, erreurs } = prereglagesIntegres();
    if (erreurs.length) journal.erreur("préréglages intégrés invalides", erreurs);
    this.integres = prereglages;
    this.charger();
  }

  private charger(): void {
    this.personnels.clear();
    let fichiers: string[] = [];
    try {
      fichiers = fs.readdirSync(this.dossier).filter((f) => f.endsWith(".json"));
    } catch {
      return; // pas encore de préréglage personnel
    }
    for (const f of fichiers) {
      try {
        const brut = JSON.parse(fs.readFileSync(path.join(this.dossier, f), "utf8"));
        const { prereglage, erreurs } = validerPrereglage({ ...brut, integre: false });
        if (erreurs.length) journal.attention(`préréglage ignoré (${f})`, erreurs);
        else if (this.integres.some((p) => p.id === prereglage.id)) journal.attention(`préréglage ignoré (${f}) : identifiant réservé`);
        else this.personnels.set(prereglage.id, prereglage);
      } catch (e) {
        journal.attention(`préréglage illisible (${f})`, e);
      }
    }
  }

  lister(): Prereglage[] {
    const personnels = [...this.personnels.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    return [...this.integres, ...personnels].map((p) => structuredClone(p));
  }

  lire(id: string): Prereglage | undefined {
    const p = this.integres.find((x) => x.id === id) ?? this.personnels.get(id);
    return p && structuredClone(p);
  }

  /** Le préréglage demandé, ou le premier (un fichier d'un dossier surveillé ne reste jamais sans préréglage). */
  lireOuPremier(id: string | null | undefined): Prereglage {
    return (id && this.lire(id)) || structuredClone(this.integres[0] ?? this.lister()[0]);
  }

  enregistrer(brut: unknown): Prereglage {
    const { prereglage, erreurs } = validerPrereglage({ ...(brut as object), integre: false });
    if (this.integres.some((p) => p.id === prereglage.id)) throw new Error("Les préréglages intégrés sont en lecture seule : dupliquez-le pour le modifier.");
    if (erreurs.length) throw new Error(`Préréglage refusé : ${erreurs.join(" ; ")}`);
    const { integre: _, ...donnees } = prereglage;
    ecrireJson(path.join(this.dossier, `${prereglage.id}.json`), donnees, 0o644);
    this.personnels.set(prereglage.id, prereglage);
    this.publier();
    return structuredClone(prereglage);
  }

  dupliquer(id: string): Prereglage {
    const source = this.lire(id);
    if (!source) throw new Error("Préréglage introuvable.");
    const liste = this.lister();
    const nom = nomLibre(source.nom, new Set(liste.map((p) => p.nom)));
    const nouveau = { ...source, id: identifiantLibre(nom, new Set(liste.map((p) => p.id))), nom, integre: false, ordre: 1000 };
    return this.enregistrer(nouveau);
  }

  supprimer(id: string): void {
    if (this.integres.some((p) => p.id === id)) throw new Error("Un préréglage intégré ne peut pas être supprimé.");
    if (!this.personnels.has(id)) throw new Error("Préréglage introuvable.");
    fs.rmSync(path.join(this.dossier, `${id}.json`), { force: true });
    this.personnels.delete(id);
    this.publier();
  }

  surChangement(fn: (liste: Prereglage[]) => void): () => void {
    this.abonnes.add(fn);
    return () => this.abonnes.delete(fn);
  }

  private publier(): void {
    const liste = this.lister();
    for (const fn of this.abonnes) fn(liste);
  }
}
