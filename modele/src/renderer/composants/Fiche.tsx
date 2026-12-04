/** Fiche de l'inspecteur : un en-tête qui dit ce qu'on regarde, puis des sections (Section) et des listes d'informations. */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { typo } from "@commun/format";
import { BoutonIcone } from "./Boutons";
import { cx } from "./cx";

/** Un titre qu'on peut renommer sur place (voir EnTeteFiche). */
export interface Renommage {
  /** Enregistre le nouveau nom (sans espaces autour) ; true quand c'est fait, false pour garder la saisie ouverte. */
  onValider: (nom: string) => boolean | Promise<boolean>;
  /** Pourquoi un nom est refusé (dit sous la saisie pendant la frappe), ou null. */
  verifier?: (nom: string) => string | null;
  /** Saisie ouverte, pilotée de l'extérieur (un menu « Renommer… ») ; sinon gérée par le titre. */
  enEdition?: boolean;
  onEdition?: (enEdition: boolean) => void;
  /** Bulle du crayon et nom lu par VoiceOver : « Renommer le projet ». */
  titre?: string;
  /** Une ligne sous la saisie : ce que le renommage change. */
  aide?: ReactNode;
}

/**
 * Titre renommable : un crayon au survol (ou un double-clic sur le titre) ouvre une saisie à la place du
 * titre, dans la même typographie. Entrée enregistre, Échap renonce, quitter la saisie enregistre (comme
 * le Finder) ; un nom refusé est dit dessous, et un échec garde la saisie ouverte.
 */
function TitreModifiable({ titre, r }: { titre: string; r: Renommage }) {
  const [interne, setInterne] = useState(false);
  const edition = r.enEdition ?? interne;
  const [brouillon, setBrouillon] = useState(titre);
  const [enCours, setEnCours] = useState(false);
  const occupe = useRef(false);
  // la saisie est-elle encore ouverte ? (une saisie retirée après Échap peut encore recevoir « blur »)
  const ouverte = useRef(false);
  const saisie = useRef<HTMLInputElement>(null);
  const ouvrir = (b: boolean) => {
    ouverte.current = b;
    setInterne(b);
    r.onEdition?.(b);
  };

  // à chaque ouverture (seulement : une relecture pendant la frappe ne l'efface pas) : le nom actuel, tout sélectionné
  useEffect(() => {
    ouverte.current = edition;
    if (!edition) return;
    setBrouillon(titre);
    requestAnimationFrame(() => saisie.current?.select());
  }, [edition]);

  if (!edition) {
    return (
      <>
        <h2 className="selectionnable" onDoubleClick={() => ouvrir(true)}>
          {titre}
        </h2>
        <BoutonIcone icone="crayon" petite className="fiche-renommer" titre={r.titre ?? "Renommer"} onClick={() => ouvrir(true)} />
      </>
    );
  }

  const nom = brouillon.trim();
  const erreur = nom && nom !== titre ? (r.verifier?.(nom) ?? null) : null;
  const valider = async (parSortie: boolean) => {
    if (occupe.current || !ouverte.current) return;
    if (!nom || nom === titre || erreur) {
      // Entrée sur un nom refusé : la saisie reste ouverte, l'erreur est dite dessous
      if (!parSortie && erreur) return;
      ouvrir(false);
      return;
    }
    occupe.current = true;
    setEnCours(true);
    const ok = await r.onValider(nom);
    occupe.current = false;
    setEnCours(false);
    if (ok || parSortie) ouvrir(false);
    else saisie.current?.focus();
  };

  return (
    <div className="titre-modifiable">
      <input
        ref={saisie}
        className={cx("saisie", erreur && "invalide")}
        value={brouillon}
        readOnly={enCours}
        aria-label={r.titre ?? "Nouveau nom"}
        aria-invalid={!!erreur}
        spellCheck={false}
        onChange={(e) => setBrouillon(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void valider(false);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            ouvrir(false);
          }
        }}
        onBlur={() => void valider(true)}
      />
      {erreur ? <div className="erreur-champ">{typo(erreur)}</div> : r.aide ? <div className="aide">{typeof r.aide === "string" ? typo(r.aide) : r.aide}</div> : null}
    </div>
  );
}

/**
 * En-tête d'une fiche : un visuel facultatif en tête (aperçu, pochette, capture : un `.cadre`), un badge
 * facultatif (Badge), le titre (sélectionnable, renommable sur place avec `renommer`) suivi de ses
 * étiquettes, une ligne d'informations discrètes (des <span>), une description, un contenu libre (un Encadre
 * qui explique l'état, des Chiffres…) et une rangée d'actions (Bouton petit).
 */
export function EnTeteFiche(props: {
  titre: string;
  renommer?: Renommage;
  visuel?: ReactNode;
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
        {props.renommer ? <TitreModifiable titre={props.titre} r={props.renommer} /> : <h2 className="selectionnable">{props.titre}</h2>}
        {props.etiquettes}
      </div>
      {props.ligne && <div className="fiche-ligne">{props.ligne}</div>}
    </>
  );
  return (
    <div className="fiche-tete">
      {props.visuel}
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
