/**
 * ⚠ PROPRE À L'APP — le clavier : l'aide affichée (lecteur vide) et les touches de l'écoute (← → reculent ou
 * avancent), communes à la liste et au reste de la fenêtre.
 */
import { decaler, lecteur } from "@briques/ecoute/renderer/etat";
import { reglages } from "@interface/etat/coeur";

export const AIDES_CLAVIER = [
  { touches: ["Espace"], libelle: "écouter" },
  { touches: ["↑", "↓"], libelle: "changer de son" },
  { touches: ["←", "→"], libelle: "reculer, avancer" },
] as const;

/** ← → dans l'écoute (si une piste est tenue) ; vrai si la touche est traitée. */
export function toucheEcoute(e: { key: string; metaKey: boolean; altKey: boolean; ctrlKey: boolean; preventDefault: () => void }): boolean {
  if (e.metaKey || e.altKey || e.ctrlKey) return false;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false;
  if (!lecteur.lire().piste) return false;
  e.preventDefault();
  const pas = reglages.lire()?.ecoute.saut ?? 5;
  decaler(e.key === "ArrowRight" ? pas : -pas);
  return true;
}
