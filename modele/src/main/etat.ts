/**
 * Mémoire de l'app entre deux lancements (userData/etat.json) : position de la fenêtre, dossier surveillé,
 * dernier écran ouvert… Ce ne sont pas des réglages : l'utilisateur ne les édite pas, l'app s'en souvient.
 * Chaque partie de l'app a sa clé (« fenetre », « surveillance »…).
 */
import { ecrireJson, lireJson } from "./stockage";

export class MagasinEtat {
  private etat: Record<string, unknown>;
  private minuterie: NodeJS.Timeout | undefined;

  /** `fichier` : null pour une mémoire qui ne quitte pas la mémoire vive (outil en ligne de commande, tests). */
  constructor(private fichier: string | null) {
    const brut = fichier ? lireJson(fichier) : undefined;
    this.etat = typeof brut === "object" && brut !== null && !Array.isArray(brut) ? (brut as Record<string, unknown>) : {};
  }

  lire<T>(cle: string): T | undefined {
    return this.etat[cle] as T | undefined;
  }

  /** Change une clé ; l'écriture sur disque est regroupée (une fois par demi-seconde au plus). */
  ecrire(cle: string, valeur: unknown): void {
    if (valeur === undefined) delete this.etat[cle];
    else this.etat[cle] = valeur;
    this.minuterie ??= setTimeout(() => this.enregistrer(), 500);
  }

  enregistrer(): void {
    clearTimeout(this.minuterie);
    this.minuterie = undefined;
    if (this.fichier) ecrireJson(this.fichier, this.etat);
  }
}
