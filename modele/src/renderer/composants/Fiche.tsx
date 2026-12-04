/** Fiche de l'inspecteur : un en-tête qui dit ce qu'on regarde, puis des sections (Section) et des listes d'informations. */
import { Fragment, type ReactNode } from "react";
import { cx } from "./cx";

/**
 * En-tête d'une fiche : un badge facultatif (Badge), le titre (sélectionnable) suivi de ses étiquettes, une
 * ligne d'informations discrètes (des <span>), une description, un contenu libre (un Encadre qui explique
 * l'état…) et une rangée d'actions (Bouton petit).
 */
export function EnTeteFiche(props: {
  titre: string;
  badge?: ReactNode;
  etiquettes?: ReactNode;
  ligne?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const identite = (
    <>
      <div className="fiche-titre">
        <h2 className="selectionnable">{props.titre}</h2>
        {props.etiquettes}
      </div>
      {props.ligne && <div className="fiche-ligne">{props.ligne}</div>}
    </>
  );
  return (
    <div className="fiche-tete">
      {props.badge ? (
        <div className="fiche-identite">
          {props.badge}
          <div>{identite}</div>
        </div>
      ) : (
        identite
      )}
      {props.description && <p className="fiche-description">{props.description}</p>}
      {props.children}
      {props.actions && <div className="fiche-actions">{props.actions}</div>}
    </div>
  );
}

/** Libellés et valeurs, sur deux colonnes ; `mono` pour un chemin, une mesure, un identifiant. */
export function ListeInfos(props: { infos: readonly { libelle: string; valeur: ReactNode; mono?: boolean }[] }) {
  return (
    <dl className="infos">
      {props.infos.map((i) => (
        <Fragment key={i.libelle}>
          <dt>{i.libelle}</dt>
          <dd className={cx("selectionnable", i.mono && "mono")}>{i.valeur}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
