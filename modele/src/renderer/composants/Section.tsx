/**
 * Section repliable de l'inspecteur : titre 530 et chevron, `compte` ou `note` à droite. Son ouverture,
 * choisie par l'utilisateur, est mémorisée sous `cle` ; `ouverte` : ouverture tant qu'il n'a rien choisi
 * (vrai par défaut). `ouvrirSi` : condition qui l'ouvre d'office, par-dessus la mémoire, chaque fois qu'elle
 * passe à vrai (le journal d'un travail qui échoue) ; refermée à la main, la section le reste ; quand la
 * condition retombe, elle reprend son état mémorisé.
 *
 *   <Section cle="rapport.journal" titre="Journal" ouverte={false} ouvrirSi={travail.etat === "erreur"}>…</Section>
 */
import { useRef, useState, type ReactNode } from "react";
import { Icone } from "./Icone";
import { apresCondition, CLE_OUVERTURES, estOuverte, lireOuvertures } from "./sections";

const ouvertures = (): Record<string, boolean> => {
  try {
    return lireOuvertures(localStorage.getItem(CLE_OUVERTURES));
  } catch {
    return {};
  }
};

function memoriser(cle: string, ouverte: boolean): void {
  try {
    localStorage.setItem(CLE_OUVERTURES, JSON.stringify({ ...ouvertures(), [cle]: ouverte }));
  } catch {
    // mémoire pleine ou refusée : l'ouverture vaut pour cette fois
  }
}

export function Section(props: { cle: string; titre: string; ouverte?: boolean; ouvrirSi?: boolean; note?: ReactNode; compte?: number; children: ReactNode }) {
  const condition = !!props.ouvrirSi;
  const relire = () => ({ cle: props.cle, choix: ouvertures()[props.cle] as boolean | undefined, forcee: condition, condition });
  const [etat, setEtat] = useState(relire);
  // une autre section à la même place (cle changée), ou la condition qui change : ajusté pendant le rendu
  let e = etat;
  if (e.cle !== props.cle) e = relire();
  else if (e.condition !== condition) e = { ...e, forcee: apresCondition(e.forcee, e.condition, condition), condition };
  if (e !== etat) setEtat(e);
  const ouverte = estOuverte({ forcee: e.forcee, choix: e.choix, defaut: props.ouverte ?? true });
  // ce que le rendu a demandé : un « toggle » qui y correspond vient de lui (ouverture d'office), pas d'un clic
  const rendu = useRef(ouverte);
  rendu.current = ouverte;
  return (
    <details
      className="section"
      open={ouverte}
      onToggle={(evt) => {
        const o = evt.currentTarget.open;
        if (o === rendu.current) return;
        setEtat((x) => ({ ...x, choix: o, forcee: false }));
        memoriser(props.cle, o);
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
