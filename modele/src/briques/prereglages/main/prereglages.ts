/**
 * Préréglages : intégrés (livrés avec l'app, lecture seule) et personnels (userData/prereglages/<id>.json).
 * Un préréglage invalide sur disque est ignoré et signalé dans le journal ; un enregistrement invalide est
 * refusé avec ses erreurs.
 *
 *   // l'app lit ses préréglages intégrés (fichiers JSON embarqués à la construction par Vite) :
 *   const BRUTS = import.meta.glob("../../../ressources/prereglages/*.json", { eager: true, import: "default" });
 *   const prereglages = new Prereglages(path.join(ctx.donnees, "prereglages"), { schema: SCHEMA_PREREGLAGE, integres: BRUTS });
 */
import fs from "node:fs";
import path from "node:path";
import type { SchemaObjet } from "@commun/schema";
import { journal } from "@principal/journal";
import { ecrireJson } from "@principal/stockage";
import { identifiantLibre, nomLibre, validerPrereglage, type Prereglage } from "../commun/prereglage";

export interface OptionsPrereglages {
  /** Schéma des paramètres propres à l'app. */
  schema: SchemaObjet;
  /** Préréglages intégrés bruts, par nom de fichier (import.meta.glob de l'app). */
  integres: Record<string, unknown>;
}

/** Préréglages livrés avec l'app, validés (une erreur ici est un défaut de l'app : ses tests la détectent). */
export function prereglagesIntegres(options: OptionsPrereglages): { prereglages: Prereglage[]; erreurs: string[] } {
  const prereglages: Prereglage[] = [];
  const erreurs: string[] = [];
  for (const [fichier, brut] of Object.entries(options.integres)) {
    const { prereglage, erreurs: e } = validerPrereglage({ ...(brut as object), integre: true }, options.schema);
    if (e.length) erreurs.push(`${path.basename(fichier)} : ${e.join(" ; ")}`);
    else prereglages.push(prereglage);
  }
  prereglages.sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, "fr"));
  return { prereglages, erreurs };
}

/** `P` : les paramètres décrits par le schéma de l'app (Valeur<typeof SCHEMA_PREREGLAGE>). */
export class Prereglages<P extends object = object> {
  private integres: Prereglage<P>[];
  private personnels = new Map<string, Prereglage<P>>();
  private abonnes = new Set<(liste: Prereglage<P>[]) => void>();

  constructor(
    private dossier: string,
    private options: OptionsPrereglages,
  ) {
    const { prereglages, erreurs } = prereglagesIntegres(options);
    if (erreurs.length) journal.erreur("préréglages intégrés invalides", erreurs);
    this.integres = prereglages as Prereglage<P>[];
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
        const { prereglage, erreurs } = validerPrereglage({ ...brut, integre: false }, this.options.schema);
        if (erreurs.length) journal.attention(`préréglage ignoré (${f})`, erreurs);
        else if (this.integres.some((p) => p.id === prereglage.id)) journal.attention(`préréglage ignoré (${f}) : identifiant réservé`);
        else this.personnels.set(prereglage.id, prereglage as Prereglage<P>);
      } catch (e) {
        journal.attention(`préréglage illisible (${f})`, e);
      }
    }
  }

  lister(): Prereglage<P>[] {
    const personnels = [...this.personnels.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    return [...this.integres, ...personnels].map((p) => structuredClone(p));
  }

  lire(id: string): Prereglage<P> | undefined {
    const p = this.integres.find((x) => x.id === id) ?? this.personnels.get(id);
    return p && structuredClone(p);
  }

  /** Le préréglage demandé, ou le premier (un fichier d'un dossier surveillé ne reste jamais sans préréglage). */
  lireOuPremier(id: string | null | undefined): Prereglage<P> {
    return (id && this.lire(id)) || structuredClone(this.integres[0] ?? this.lister()[0]);
  }

  enregistrer(brut: unknown): Prereglage<P> {
    const { prereglage, erreurs } = validerPrereglage({ ...(brut as object), integre: false }, this.options.schema);
    if (this.integres.some((p) => p.id === prereglage.id)) throw new Error("Les préréglages intégrés sont en lecture seule : dupliquez-le pour le modifier.");
    if (erreurs.length) throw new Error(`Préréglage refusé : ${erreurs.join(" ; ")}`);
    const { integre: _, ...donnees } = prereglage;
    ecrireJson(path.join(this.dossier, `${prereglage.id}.json`), donnees, 0o644);
    this.personnels.set(prereglage.id, prereglage as Prereglage<P>);
    this.publier();
    return structuredClone(prereglage as Prereglage<P>);
  }

  dupliquer(id: string): Prereglage<P> {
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

  surChangement(fn: (liste: Prereglage<P>[]) => void): () => void {
    this.abonnes.add(fn);
    return () => this.abonnes.delete(fn);
  }

  private publier(): void {
    const liste = this.lister();
    for (const fn of this.abonnes) fn(liste);
  }
}
