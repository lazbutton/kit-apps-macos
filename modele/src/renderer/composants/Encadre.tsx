import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * Encadré : un résultat expliqué en clair, teinté selon le ton (prêt, à vérifier, erreur ; neutre sinon),
 * avec l'action utile du moment (relancer, traiter en premier…).
 */
export function Encadre(props: { ton?: "ok" | "attention" | "erreur"; titre: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className={cx("encadre", props.ton)} role={props.ton === "erreur" ? "alert" : undefined}>
      <div className="encadre-titre">{props.titre}</div>
      {props.children}
      {props.action && <div className="encadre-action">{props.action}</div>}
    </div>
  );
}
