/**
 * Déplacement au clavier dans un groupe qui n'a qu'un arrêt de tabulation (« roving tabindex », WAI-ARIA) :
 * segment (radiogroup), onglets (tablist). Sans DOM ; testé par deplacementClavier.test.ts.
 */

export interface OptionsDeplacement {
  /** Flèches prises en compte : ← → (horizontale), ↑ ↓ (verticale), ou toutes (un groupe de boutons radio). */
  orientation: "horizontale" | "verticale" | "les-deux";
  /** Après la dernière option, revenir à la première (et inversement), comme le veut WAI-ARIA. */
  boucle?: boolean;
  /** Options sautées (désactivées), par index. */
  desactives?: readonly boolean[];
}

/**
 * Index visé par une touche (← → ↑ ↓ selon l'orientation, Début, Fin), en sautant les options désactivées ;
 * null : la touche ne concerne pas le groupe, ou aucune option n'est disponible.
 */
export function indexApresTouche(touche: string, index: number, nombre: number, options: OptionsDeplacement): number | null {
  const libre = (i: number) => !options.desactives?.[i];
  const h = options.orientation !== "verticale";
  const v = options.orientation !== "horizontale";
  let sens: 1 | -1;
  let depart: number;
  if ((h && touche === "ArrowRight") || (v && touche === "ArrowDown")) [sens, depart] = [1, index + 1];
  else if ((h && touche === "ArrowLeft") || (v && touche === "ArrowUp")) [sens, depart] = [-1, index - 1];
  else if (touche === "Home") [sens, depart] = [1, 0];
  else if (touche === "End") [sens, depart] = [-1, nombre - 1];
  else return null;
  for (let pas = 0, i = depart; pas < nombre; pas++, i += sens) {
    if (i >= nombre || i < 0) {
      if (!options.boucle) return null;
      i = (i + nombre) % nombre;
    }
    if (libre(i)) return i;
  }
  return null;
}

/** L'option qui reçoit la tabulation : celle qui est choisie si elle est disponible, sinon la première disponible (-1 : aucune). */
export function arretTabulation(choisi: number, nombre: number, desactives?: readonly boolean[]): number {
  if (choisi >= 0 && choisi < nombre && !desactives?.[choisi]) return choisi;
  for (let i = 0; i < nombre; i++) if (!desactives?.[i]) return i;
  return -1;
}
