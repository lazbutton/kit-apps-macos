/**
 * Mise en page de la fenêtre (DESIGN.md § 3) : barre latérale à gauche (facultative), zone principale avec
 * son en-tête, inspecteur à droite (facultatif). Le cœur mémorise les panneaux affichés (Présentation ›
 * Barre latérale ⌃⌘S, Inspecteur ⌘I) ; l'app déclare ceux qu'elle a dans ses menus (`panneaux`).
 *
 *   <Disposition barre={<BarreLaterale>…</BarreLaterale>} inspecteur={<Inspecteur titre="Détails">…</Inspecteur>}>
 *     <Principal titre="Notes" outils={<Bouton variante="primaire" icone="plus">Nouvelle note</Bouton>}>…</Principal>
 *   </Disposition>
 */
import { Children, createContext, useContext, useMemo, type ReactNode } from "react";
import { basculerBarre, basculerInspecteur, ouvrirReglages, panneaux } from "../etat/coeur";
import { useMagasin } from "../etat/magasin";
import { Bouton, BoutonIcone } from "./Boutons";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";

/** Les panneaux que la fenêtre possède (affichés ou masqués) : l'en-tête montre de quoi les rouvrir. */
const Panneaux = createContext({ barre: false, inspecteur: false });

export function Disposition(props: { barre?: ReactNode; inspecteur?: ReactNode; children: ReactNode }) {
  const affiches = useMagasin(panneaux);
  const aBarre = !!props.barre;
  const aInspecteur = !!props.inspecteur;
  const possede = useMemo(() => ({ barre: aBarre, inspecteur: aInspecteur }), [aBarre, aInspecteur]);
  const barre = aBarre && affiches.barre;
  return (
    <Panneaux.Provider value={possede}>
      <div className={cx("app", !barre && "sans-barre")}>
        {barre ? props.barre : <div />}
        {props.children}
        {aInspecteur && affiches.inspecteur ? props.inspecteur : <div />}
      </div>
    </Panneaux.Provider>
  );
}

/** Barre latérale : des groupes (GroupeBarre) et, en pied, le bouton des réglages (ou `pied`). */
export function BarreLaterale(props: { children: ReactNode; pied?: ReactNode }) {
  return (
    <aside className="barre">
      <div className="barre-tete glisser">
        <BoutonIcone icone="barre-laterale" titre="Masquer la barre latérale (⌃⌘S)" onClick={() => basculerBarre(false)} />
      </div>
      <nav className="barre-corps">{props.children}</nav>
      <div className="barre-pied">
        {props.pied ?? (
          <Bouton variante="fantome" icone="reglages" large onClick={ouvrirReglages} raccourci="⌘,">
            Réglages
          </Bouton>
        )}
      </div>
    </aside>
  );
}

/** Groupe de la barre latérale : un titre discret, une action à droite (BoutonIcone petite), puis le contenu. */
export function GroupeBarre(props: { titre: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="groupe">
      <div className="groupe-titre">
        <span>{props.titre}</span>
        {props.action}
      </div>
      {props.children}
    </div>
  );
}

/**
 * Liste de la barre latérale (ElementBarre). `choix` : un élément actif à la fois (navigation, mode) ;
 * `vide` : phrase affichée quand la liste n'a aucun élément.
 */
export function ListeBarre(props: { etiquette?: string; choix?: boolean; vide?: string; children?: ReactNode }) {
  if (!Children.toArray(props.children).length) return props.vide ? <div className="liste-vide">{props.vide}</div> : null;
  return (
    <ul className="liste" role={props.choix ? "listbox" : undefined} aria-label={props.etiquette}>
      {props.children}
    </ul>
  );
}

/**
 * Élément d'une liste de la barre latérale : icône, nom, note à droite (un nombre…), boutons au survol
 * (BoutonIcone petite ; un clic sur eux ne choisit pas l'élément). `actif` défini : élément d'une liste à
 * choix ; `alerte` : un problème en cours (icône jaune).
 */
export function ElementBarre(props: {
  icone: NomIcone;
  libelle: ReactNode;
  actif?: boolean;
  alerte?: boolean;
  titre?: string;
  note?: ReactNode;
  actions?: ReactNode;
  onClick?: () => void;
  onDoubleClick?: () => void;
  /** Menu contextuel (clic droit), en général ouvrirMenu(…). */
  onMenu?: () => void;
}) {
  const choix = props.actif !== undefined;
  const menu = props.onMenu;
  return (
    <li
      role={choix ? "option" : undefined}
      aria-selected={choix ? props.actif : undefined}
      className={cx(props.actif && "actif", props.alerte && "alerte", (props.onClick || props.onDoubleClick) && "cliquable")}
      title={props.titre}
      onClick={props.onClick}
      onDoubleClick={props.onDoubleClick}
      onContextMenu={
        menu &&
        ((e) => {
          e.preventDefault();
          menu();
        })
      }
    >
      <Icone nom={props.icone} />
      <span className="nom">{props.libelle}</span>
      {props.actions && (
        <span className="actions" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
          {props.actions}
        </span>
      )}
      {props.note !== undefined && <span className="note">{props.note}</span>}
    </li>
  );
}

/**
 * Zone principale, avec son en-tête (qui sert aussi à déplacer la fenêtre) : un titre et un détail, ou un
 * `contexte` libre (Selecteur, InfoEntete…) ; à droite, les `outils`, puis le bouton de l'inspecteur si la
 * fenêtre en a un (`inspecteur` : ce qu'il montre, pour son infobulle). Quand la barre latérale est
 * masquée, un bouton permet de la rouvrir.
 */
export function Principal(props: { titre?: ReactNode; detail?: ReactNode; contexte?: ReactNode; outils?: ReactNode; inspecteur?: string; children: ReactNode }) {
  const possede = useContext(Panneaux);
  const affiches = useMagasin(panneaux);
  const infobulle = (verbe: string) => `${verbe} l'inspecteur${props.inspecteur ? ` : ${props.inspecteur}` : ""} (⌘I)`;
  return (
    <main className="centre">
      <header className="entete glisser">
        {possede.barre && !affiches.barre && <BoutonIcone icone="barre-laterale" titre="Afficher la barre latérale (⌃⌘S)" onClick={() => basculerBarre(true)} />}
        {props.contexte ? (
          <div className="contexte">{props.contexte}</div>
        ) : (
          <div className="titre">
            {props.titre && <strong>{props.titre}</strong>}
            {props.detail && <span>{props.detail}</span>}
          </div>
        )}
        {(props.outils || possede.inspecteur) && (
          <div className="outils">
            {props.outils}
            {possede.inspecteur && (
              <BoutonIcone
                icone="inspecteur"
                titre={infobulle(affiches.inspecteur ? "Masquer" : "Afficher")}
                active={affiches.inspecteur}
                onClick={() => basculerInspecteur()}
              />
            )}
          </div>
        )}
      </header>
      {props.children}
    </main>
  );
}

/** Inspecteur (panneau de droite) : un titre, un bouton pour fermer ce qu'il montre (facultatif), son contenu. */
export function Inspecteur(props: { titre: ReactNode; fermer?: { titre: string; onClick: () => void }; children: ReactNode }) {
  return (
    <aside className="inspecteur">
      <header className="entete glisser">
        <span className="entete-titre">{props.titre}</span>
        {props.fermer && <BoutonIcone icone="fermer" titre={props.fermer.titre} onClick={props.fermer.onClick} />}
      </header>
      <div className="panneau">{props.children}</div>
    </aside>
  );
}

/** Sélecteur de l'en-tête : ce qui s'applique (mode, projet, préréglage…) ; un clic ouvre la liste (ouvrirMenu). */
export function Selecteur(props: { icone: NomIcone; libelle: string; titre?: string; onClick: () => void }) {
  return (
    <button type="button" className="selecteur" onClick={props.onClick} title={props.titre}>
      <Icone nom={props.icone} />
      <span>{props.libelle}</span>
      <Icone nom="chevron-bas" />
    </button>
  );
}

/** Précision discrète de l'en-tête (« Fichiers produits à côté des sources ») ; un clic mène à son réglage. */
export function InfoEntete(props: { icone: NomIcone; children: ReactNode; titre?: string; onClick?: () => void }) {
  return (
    <button type="button" className="info-entete" onClick={props.onClick} title={props.titre}>
      <Icone nom={props.icone} />
      <span>{props.children}</span>
    </button>
  );
}
