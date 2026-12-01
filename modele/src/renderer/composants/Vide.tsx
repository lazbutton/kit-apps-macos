import type { ReactNode } from "react";
import { typo } from "@commun/format";
import { Icone, type NomIcone } from "./Icone";

/** État vide : une phrase qui dit quoi faire, éventuellement une action. */
export function Vide(props: { icone?: NomIcone; titre?: string; children?: ReactNode; actions?: ReactNode; note?: ReactNode }) {
  return (
    <div className="vide">
      {props.icone && <Icone nom={props.icone} />}
      {props.titre && <div className="vide-titre">{props.titre}</div>}
      {props.children && <p>{typeof props.children === "string" ? typo(props.children) : props.children}</p>}
      {props.actions && <div className="vide-actions">{props.actions}</div>}
      {props.note && <div className="vide-note">{typeof props.note === "string" ? typo(props.note) : props.note}</div>}
    </div>
  );
}

/** Bannière au-dessus d'un formulaire : information (cadenas, info) ou erreur. */
export function Banniere(props: { icone: NomIcone; erreur?: boolean; texte: string; action?: ReactNode }) {
  return (
    <div className={props.erreur ? "banniere erreur" : "banniere"} role={props.erreur ? "alert" : undefined}>
      <Icone nom={props.icone} />
      <div>{typo(props.texte)}</div>
      {props.action}
    </div>
  );
}
