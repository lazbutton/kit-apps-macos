/** Types de la brique fichiers, partagés par le principal et l'interface. */

/** Élément écarté d'un dépôt, avec la raison en français (« format non pris en charge »). */
export interface Refus {
  chemin: string;
  raison: string;
}
