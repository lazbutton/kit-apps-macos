import type { ReactNode } from "react";
import { Icone, type NomIcone } from "./Icone";

/**
 * Accueil d'une zone encore vide (premier lancement, liste vide) : une icône, un titre, une phrase, quelques
 * points qui disent ce que fait l'app et ce qu'elle garantit, les actions pour commencer, une note discrète.
 * Dans une zone de dépôt, le placer dans un <CadreDepot>.
 */
export function Accueil(props: {
  icone: NomIcone;
  titre: string;
  children?: ReactNode;
  points?: readonly { icone: NomIcone; texte: ReactNode }[];
  actions?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="accueil">
      <span className="accueil-icone">
        <Icone nom={props.icone} />
      </span>
      <h1>{props.titre}</h1>
      {props.children && <p>{props.children}</p>}
      {!!props.points?.length && (
        <ul className="accueil-points">
          {props.points.map((p, i) => (
            <li key={i}>
              <Icone nom={p.icone} />
              <span>{p.texte}</span>
            </li>
          ))}
        </ul>
      )}
      {props.actions && <div className="accueil-actions">{props.actions}</div>}
      {props.note && <p className="accueil-note">{props.note}</p>}
    </div>
  );
}
