import type { ReactNode } from "react";

/**
 * Chiffres clés d'une fiche (tempo, durée, taille…) : quelques tuiles côte à côte, la valeur en avant
 * (unité discrète), le libellé dessous. Au plus quatre : au-delà, une ListeInfos.
 */
export function Chiffres(props: { elements: readonly { libelle: string; valeur: ReactNode; unite?: string; titre?: string }[] }) {
  return (
    <dl className="chiffres">
      {props.elements.map((c) => (
        <div key={c.libelle} className="chiffre" title={c.titre}>
          <dd className="selectionnable">
            {c.valeur}
            {c.unite && <span className="chiffre-unite">{c.unite}</span>}
          </dd>
          <dt>{c.libelle}</dt>
        </div>
      ))}
    </dl>
  );
}
