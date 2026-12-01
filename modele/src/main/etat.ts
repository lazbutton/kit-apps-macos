/**
 * État de l'app entre deux lancements (userData/etat.json) : position de la fenêtre, dossier surveillé.
 * Ce ne sont pas des réglages : l'utilisateur ne les édite pas, l'app s'en souvient.
 */
import { ecrireJson, lireJson } from "./reglages";

export interface EtatApp {
  fenetre?: { x?: number; y?: number; largeur: number; hauteur: number; maximisee?: boolean };
  surveillance?: { dossier: string; prereglageId: string } | null;
}

export class MagasinEtat {
  private etat: EtatApp;
  private minuterie: NodeJS.Timeout | undefined;

  constructor(private fichier: string) {
    const brut = lireJson(fichier);
    this.etat = typeof brut === "object" && brut !== null ? (brut as EtatApp) : {};
  }

  lire(): EtatApp {
    return this.etat;
  }

  /** Modifie l'état ; l'écriture est regroupée (une fois par demi-seconde au plus). */
  modifier(fn: (e: EtatApp) => void): void {
    fn(this.etat);
    clearTimeout(this.minuterie);
    this.minuterie = setTimeout(() => this.enregistrer(), 500);
  }

  enregistrer(): void {
    clearTimeout(this.minuterie);
    ecrireJson(this.fichier, this.etat);
  }
}
