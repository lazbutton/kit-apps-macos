/**
 * Réglages : userData/reglages.json (droits 600), validés par le schéma de l'app (SCHEMA_REGLAGES de
 * src/app/commun/reglages.ts, qui réunit ses réglages et ceux des briques qu'elle branche).
 * Un fichier abîmé ou incomplet est réparé avec les valeurs par défaut (et signalé dans le journal) ;
 * une mise à jour invalide venant de l'interface est refusée avec un message en français.
 */
import { SCHEMA_REGLAGES } from "@app/commun/reglages";
import { fusionner, valeurParDefaut, valider, type Partiel, type SchemaObjet, type Valeur } from "@commun/schema";
import { journal } from "./journal";
import { ecrireJson, lireJson } from "./stockage";

/** `S` : le schéma des réglages, celui de l'app par défaut (un autre pour les tests). */
export class MagasinReglages<S extends SchemaObjet = typeof SCHEMA_REGLAGES> {
  private cache: Valeur<S> | null = null;
  private abonnes = new Set<(r: Valeur<S>) => void>();

  /** `fichier` : null pour des réglages par défaut qui ne quittent pas la mémoire vive (tests, capture). */
  constructor(
    private fichier: string | null,
    private schema: S = SCHEMA_REGLAGES as unknown as S,
  ) {}

  lire(): Valeur<S> {
    if (!this.cache) {
      const brut = this.fichier ? lireJson(this.fichier) : undefined;
      const { valeur, erreurs } = valider(this.schema, brut ?? valeurParDefaut(this.schema));
      if (erreurs.length) journal.attention("réglages réparés", erreurs);
      this.cache = valeur;
    }
    return this.cache;
  }

  ecrire(maj: Partiel<Valeur<S>>): Valeur<S> {
    const valeur = this.valider(maj);
    if (this.fichier) ecrireJson(this.fichier, valeur);
    this.cache = valeur;
    for (const fn of this.abonnes) fn(valeur);
    return valeur;
  }

  /** Change les réglages en mémoire seulement (outil en ligne de commande, tests). */
  surcharger(maj: Partiel<Valeur<S>>): Valeur<S> {
    this.cache = this.valider(maj);
    return this.cache;
  }

  surChangement(fn: (r: Valeur<S>) => void): () => void {
    this.abonnes.add(fn);
    return () => this.abonnes.delete(fn);
  }

  private valider(maj: Partiel<Valeur<S>>): Valeur<S> {
    const { valeur, erreurs } = valider(this.schema, fusionner(this.lire(), maj));
    if (erreurs.length) throw new Error(`Réglages refusés : ${erreurs.join(" ; ")}`);
    return valeur;
  }
}
