import { cx } from "./cx";
import { Point } from "./Indicateurs";

/**
 * Pilule de filtre avec un point de couleur et un nombre (« ● À vérifier 3 ») : les compteurs d'un lot
 * qui filtrent la file. Dans un groupe `role="radiogroup"`.
 */
export function Puce(props: { libelle: string; compte: number; active?: boolean; point?: "ok" | "attention" | "erreur" | "actif"; titre?: string; onClick?: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={!!props.active} className={cx("puce", props.active && "active")} title={props.titre} onClick={props.onClick}>
      {props.point && <Point etat={props.point} />}
      {props.libelle}
      <span className="compte">{props.compte}</span>
    </button>
  );
}
