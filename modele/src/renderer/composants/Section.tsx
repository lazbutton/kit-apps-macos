import { useState, type ReactNode } from "react";
import { Icone } from "./Icone";

const ouvertures = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem("sections") ?? "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
};

/** Section repliable de l'inspecteur ; son ouverture est mémorisée sous `cle`. */
export function Section(props: { cle: string; titre: string; ouverte?: boolean; note?: ReactNode; compte?: number; children: ReactNode }) {
  const [ouverte, setOuverte] = useState(() => ouvertures()[props.cle] ?? props.ouverte ?? true);
  return (
    <details
      className="section"
      open={ouverte}
      onToggle={(e) => {
        const o = e.currentTarget.open;
        setOuverte(o);
        localStorage.setItem("sections", JSON.stringify({ ...ouvertures(), [props.cle]: o }));
      }}
    >
      <summary>
        <Icone nom="chevron" className="chevron" />
        <span>{props.titre}</span>
        {props.compte !== undefined && <span className="compte">{props.compte}</span>}
        {props.note !== undefined && <span className="note">{props.note}</span>}
      </summary>
      <div className="section-corps">{props.children}</div>
    </details>
  );
}

/** Groupe de champs encadré, repliable (élément d'une liste, sous-objet). */
export function GroupeChamps(props: { titre: ReactNode; ouvert?: boolean; actions?: ReactNode; children: ReactNode }) {
  return (
    <details className="groupe-champs" open={props.ouvert ?? true}>
      <summary>
        <Icone nom="chevron" className="chevron" />
        <span className="titre-groupe">{props.titre}</span>
        {props.actions && (
          <span
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {props.actions}
          </span>
        )}
      </summary>
      <div className="groupe-corps">{props.children}</div>
    </details>
  );
}
