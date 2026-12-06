/**
 * Mise en page de la fenêtre (DESIGN.md § 3) : barre latérale à gauche (facultative), zone principale avec
 * son en-tête, inspecteur à droite (facultatif). Le cœur mémorise les panneaux affichés (Présentation ›
 * Barre latérale ⌃⌘S, Inspecteur ⌘I) ; l'app déclare ceux qu'elle a dans ses menus (`panneaux`).
 *
 * La barre latérale et l'inspecteur se redimensionnent : on glisse leur bord intérieur (zone de prise de
 * 6 px, curseur col-resize), ou ← → sur leur séparateur (Tab y mène) ; un double-clic (ou Entrée) revient à
 * la largeur du design system. Largeur bornée (jetons --l-…-min / --l-…-max), mémorisée, posée sur .app en
 * remplaçant --l-barre / --l-inspecteur ; la grille de .app (disposition.css) garde à la zone principale
 * --l-centre-min : quand la fenêtre rétrécit, les panneaux cèdent avant elle (la mémoire ne change pas).
 * Sous 1100 px de fenêtre, l'inspecteur fait au plus --l-inspecteur-etroit.
 *
 * Les listes de la barre (ListeBarre) se pilotent au clavier : une seule étape de tabulation par liste,
 * ↑ ↓ Début Fin pour aller d'un élément à l'autre, une lettre pour aller au nom qui commence par elle,
 * Entrée ou Espace pour le choisir, ⇧F10 pour son menu contextuel ; dans une liste de boutons, → (ou Tab)
 * mène à ses actions (dans une liste à choix, c'est le menu qui les donne).
 *
 *   <Disposition barre={<BarreLaterale>…</BarreLaterale>} inspecteur={<Inspecteur titre="Détails">…</Inspecteur>}>
 *     <Principal titre="Notes" outils={<Bouton variante="primaire" icone="plus">Nouvelle note</Bouton>}>…</Principal>
 *   </Disposition>
 */
import {
  Children,
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { typo } from "@commun/format";
import { basculerBarre, basculerInspecteur, largeurs, ouvrirReglages, panneaux } from "../etat/coeur";
import { useMagasin } from "../etat/magasin";
import { Bouton, BoutonIcone } from "./Boutons";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";
import { bornesPanneau, FENETRE_ETROITE, largeurAMemoriser, largeurAuClavier, largeurGlissee, largeurValide, type Bornes } from "./largeurs";

type Cote = "barre" | "inspecteur";

/** Les panneaux que la fenêtre possède (affichés ou masqués) : l'en-tête montre de quoi les rouvrir. */
const Panneaux = createContext({ barre: false, inspecteur: false, idBarre: "", idInspecteur: "" });

export function Disposition(props: { barre?: ReactNode; inspecteur?: ReactNode; children: ReactNode }) {
  const affiches = useMagasin(panneaux);
  const choisies = useMagasin(largeurs);
  // largeur pendant un glissé : elle ne s'écrit dans la mémoire qu'au lâcher
  const [apercu, setApercu] = useState<{ cote: Cote; largeur: number } | null>(null);
  const idBarre = useId();
  const idInspecteur = useId();
  const aBarre = !!props.barre;
  const aInspecteur = !!props.inspecteur;
  const possede = useMemo(() => ({ barre: aBarre, inspecteur: aInspecteur, idBarre, idInspecteur }), [aBarre, aInspecteur, idBarre, idInspecteur]);
  const barre = aBarre && affiches.barre;
  const inspecteur = aInspecteur && affiches.inspecteur;
  const largeur = (cote: Cote) => {
    const l = apercu?.cote === cote ? apercu.largeur : largeurValide(choisies[cote]);
    return l === null ? undefined : `${l}px`;
  };
  return (
    <Panneaux.Provider value={possede}>
      <div
        className={cx("app", !barre && "sans-barre", !inspecteur && "sans-inspecteur")}
        style={{ "--l-barre": largeur("barre"), "--l-inspecteur": largeur("inspecteur") }}
      >
        {barre ? props.barre : <div />}
        {props.children}
        {inspecteur ? props.inspecteur : <div />}
        {barre && <Poignee cote="barre" panneau={idBarre} etiquette="Largeur de la barre latérale" onApercu={(l) => setApercu(l === null ? null : { cote: "barre", largeur: l })} />}
        {inspecteur && (
          <Poignee cote="inspecteur" panneau={idInspecteur} etiquette="Largeur de l'inspecteur" onApercu={(l) => setApercu(l === null ? null : { cote: "inspecteur", largeur: l })} />
        )}
      </div>
    </Panneaux.Provider>
  );
}

const lirePx = (jeton: string): number => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(jeton)) || 0;

/** Largeur d'un panneau et ses bornes du moment (jetons, place de la zone principale, fenêtre étroite). */
function mesurerPanneau(cote: Cote, panneau: HTMLElement, centre: Element | null): { largeur: number; bornes: Bornes } {
  const largeur = Math.round(panneau.getBoundingClientRect().width);
  let max = lirePx(`--l-${cote}-max`);
  if (cote === "inspecteur" && matchMedia(FENETRE_ETROITE).matches) max = Math.min(max, lirePx("--l-inspecteur-etroit"));
  const placeCentre = centre ? centre.getBoundingClientRect().width - lirePx("--l-centre-min") : 0;
  return { largeur, bornes: bornesPanneau({ min: lirePx(`--l-${cote}-min`), max, courante: largeur, placeCentre }) };
}

/**
 * Séparateur posé sur le bord intérieur d'un panneau (motif « window splitter » de WAI-ARIA) : glisser,
 * double-clic, ← → (Maj : par 32 px), Début, Fin, Entrée. Pendant un glissé, la largeur passe par onApercu
 * (rien n'est écrit) ; au lâcher, elle est mémorisée.
 */
function Poignee(props: { cote: Cote; panneau: string; etiquette: string; onApercu: (largeur: number | null) => void }) {
  const { cote, panneau } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [mesure, setMesure] = useState<{ largeur: number; bornes: Bornes } | null>(null);
  const [actif, setActif] = useState(false);
  const glisse = useRef<{ x: number; depart: number; bornes: Bornes; largeur: number | null } | null>(null);
  const apercu = useRef(props.onApercu);
  apercu.current = props.onApercu;
  const sens = cote === "barre" ? 1 : -1;

  // relus à chaque fois : l'app peut remplacer son inspecteur (un autre composant, un nouvel <aside> au même id)
  const elements = () => ({ p: document.getElementById(panneau), centre: ref.current?.parentElement?.querySelector(":scope > .centre") ?? null });
  const mesurer = () => {
    const { p, centre } = elements();
    return p ? mesurerPanneau(cote, p, centre) : null;
  };

  // la largeur affichée et les bornes suivent le panneau, la zone principale et la fenêtre ; quand l'un des
  // deux est remplacé (enfants de .app), on observe le nouveau
  useEffect(() => {
    const app = ref.current?.parentElement;
    if (!app) return;
    let suivis: Element[] = [];
    const observateur = new ResizeObserver(() => maj());
    const suivre = (voulus: Element[]) => {
      if (voulus.length === suivis.length && voulus.every((el, i) => el === suivis[i])) return;
      observateur.disconnect();
      for (const el of voulus) observateur.observe(el);
      suivis = voulus;
    };
    const maj = () => {
      const { p, centre } = elements();
      suivre([app, p, centre].filter((el): el is Element => !!el));
      if (!p) return;
      const m = mesurerPanneau(cote, p, centre);
      setMesure((avant) => (avant && avant.largeur === m.largeur && avant.bornes.min === m.bornes.min && avant.bornes.max === m.bornes.max ? avant : m));
    };
    const enfants = new MutationObserver(maj);
    enfants.observe(app, { childList: true });
    maj();
    return () => {
      observateur.disconnect();
      enfants.disconnect();
    };
    // elements() ne dépend que de ces deux valeurs et du DOM
  }, [cote, panneau]);

  const ecrire = (largeur: number | null) => largeurs.ecrire((l) => ({ ...l, [cote]: largeur }));
  const finir = (valider: boolean) => {
    const g = glisse.current;
    if (!g) return;
    glisse.current = null;
    setActif(false);
    document.documentElement.classList.remove("redimensionnement");
    apercu.current(null);
    // un simple clic (sans déplacement), ou un glissé revenu à son point de départ, ne change pas la mémoire
    const l = g.largeur === null ? undefined : largeurAMemoriser(g.largeur, g.depart);
    if (valider && l !== undefined) ecrire(l);
  };
  useEffect(() => () => document.documentElement.classList.remove("redimensionnement"), []);

  const touche = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const m = mesurer();
    if (!m) return;
    const r = largeurAuClavier(e.key, e.shiftKey, m.largeur, sens, m.bornes);
    if (r === null) return;
    e.preventDefault();
    // une touche sans effet visible (borne atteinte, fenêtre étroite) n'écrase pas la largeur mémorisée
    const l = largeurAMemoriser(r, m.largeur);
    if (l !== undefined) ecrire(l);
  };

  return (
    <div
      ref={ref}
      className={cx("poignee", cote === "barre" ? "poignee-barre" : "poignee-inspecteur", actif && "actif")}
      role="separator"
      aria-orientation="vertical"
      aria-controls={panneau}
      aria-label={props.etiquette}
      aria-valuenow={mesure?.largeur}
      aria-valuemin={mesure?.bornes.min}
      aria-valuemax={mesure?.bornes.max}
      aria-valuetext={mesure ? `${mesure.largeur} px` : undefined}
      tabIndex={0}
      title={typo("Glisser pour régler la largeur ; double-clic : largeur par défaut")}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const m = mesurer();
        if (!m) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        glisse.current = { x: e.clientX, depart: m.largeur, bornes: m.bornes, largeur: null };
        setActif(true);
        document.documentElement.classList.add("redimensionnement");
      }}
      onPointerMove={(e) => {
        const g = glisse.current;
        if (!g) return;
        g.largeur = largeurGlissee(g.depart, e.clientX - g.x, sens, g.bornes);
        apercu.current(g.largeur);
      }}
      onPointerUp={() => finir(true)}
      onPointerCancel={() => finir(false)}
      onLostPointerCapture={() => finir(true)}
      onDoubleClick={() => ecrire(null)}
      onKeyDown={touche}
    />
  );
}

/** Barre latérale : des groupes (GroupeBarre) et, en pied, le bouton des réglages (ou `pied`). */
export function BarreLaterale(props: { children: ReactNode; pied?: ReactNode }) {
  const { idBarre } = useContext(Panneaux);
  return (
    <aside className="barre" id={idBarre || undefined} aria-label="Barre latérale">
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

/** L'id du titre du groupe : il nomme la liste qui n'a pas d'`etiquette`. */
const TitreGroupe = createContext<string | undefined>(undefined);

/** Groupe de la barre latérale : un titre discret, une action à droite (BoutonIcone petite), puis le contenu. */
export function GroupeBarre(props: { titre: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <div className="groupe">
      <div className="groupe-titre">
        <span id={id}>{props.titre}</span>
        {props.action}
      </div>
      <TitreGroupe.Provider value={id}>{props.children}</TitreGroupe.Provider>
    </div>
  );
}

/** La liste est-elle à choix (listbox) ? ElementBarre en tire son rôle. */
const ListeAChoix = createContext(false);

/** L'élément qui prend le focus dans chaque ligne (l'option, ou le bouton de la ligne), dans l'ordre. */
const elementsDe = (liste: HTMLElement) => Array.from(liste.querySelectorAll<HTMLElement>(":scope > li[data-element], :scope > li > [data-element]"));
/** Les boutons d'action de la ligne d'un élément. */
const actionsDe = (element: HTMLElement) => Array.from(element.closest("li")?.querySelectorAll<HTMLElement>(":scope > .actions button") ?? []);
const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Une liste à choix (listbox) : ses options ne contiennent rien qui prenne le focus. */
const estAChoix = (liste: HTMLElement) => liste.getAttribute("role") === "listbox";

/**
 * Tabulation itinérante (roving tabindex) : un seul élément de la liste est dans l'ordre de tabulation —
 * celui qui a le focus, sinon l'élément choisi, sinon le dernier visité, sinon le premier — avec, dans une
 * liste de boutons, les boutons d'action de sa ligne. Dans une liste à choix, les actions restent hors de
 * la tabulation (une option ne contient pas de bouton : ⇧F10 en donne l'équivalent).
 */
function rangerTabulation(liste: HTMLElement, dernier: HTMLElement | null): void {
  const elements = elementsDe(liste);
  const choix = estAChoix(liste);
  const focus = document.activeElement;
  const courant =
    elements.find((el) => el.closest("li")?.contains(focus)) ??
    elements.find((el) => el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") === "true") ??
    (dernier && elements.includes(dernier) ? dernier : undefined) ??
    elements[0];
  for (const el of elements) {
    el.tabIndex = el === courant ? 0 : -1;
    for (const b of actionsDe(el)) b.tabIndex = el === courant && !choix ? 0 : -1;
  }
}

/** ↑ ↓ Début Fin, une lettre ; dans une liste de boutons, → ← Échap entre un élément et ses actions. */
function toucheListe(e: KeyboardEvent<HTMLUListElement>): void {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const elements = elementsDe(e.currentTarget);
  const cible = e.target as HTMLElement;
  const i = elements.findIndex((el) => el.closest("li")?.contains(cible));
  if (i < 0) return;
  const surElement = cible === elements[i];
  const actions = estAChoix(e.currentTarget) ? [] : actionsDe(elements[i]);
  const aller = (j: number) => elements[Math.max(0, Math.min(elements.length - 1, j))]?.focus();
  const prendre = () => e.preventDefault();
  switch (e.key) {
    case "ArrowDown":
      prendre();
      aller(i + 1);
      return;
    case "ArrowUp":
      prendre();
      aller(i - 1);
      return;
    case "Home":
      prendre();
      aller(0);
      return;
    case "End":
      prendre();
      aller(elements.length - 1);
      return;
    case "ArrowRight": {
      const suivante = actions[surElement ? 0 : actions.indexOf(cible) + 1];
      if (suivante) {
        prendre();
        suivante.focus();
      }
      return;
    }
    case "ArrowLeft":
    case "Escape":
      if (!surElement) {
        prendre();
        const k = e.key === "ArrowLeft" ? actions.indexOf(cible) - 1 : -1;
        (k >= 0 ? actions[k] : elements[i]).focus();
      }
      return;
  }
  // une lettre : l'élément suivant dont le nom commence par elle
  if (surElement && e.key.length === 1 && e.key !== " ") {
    const lettre = sansAccents(e.key);
    for (let pas = 1; pas <= elements.length; pas++) {
      const el = elements[(i + pas) % elements.length];
      if (sansAccents(el.querySelector(".nom")?.textContent ?? "").startsWith(lettre)) {
        prendre();
        el.focus();
        return;
      }
    }
  }
}

/**
 * Liste de la barre latérale (ElementBarre). `choix` : un élément actif à la fois (navigation, mode) — une
 * listbox d'options ; sinon des boutons. `etiquette` : son nom pour VoiceOver (sinon le titre du groupe) ;
 * `vide` : phrase affichée quand la liste n'a aucun élément. Au clavier : une seule étape de tabulation,
 * ↑ ↓ Début Fin pour parcourir, une lettre, Entrée ou Espace pour choisir ; un clic ne lui prend pas le
 * focus (la liste principale garde le clavier).
 */
export function ListeBarre(props: { etiquette?: string; choix?: boolean; vide?: string; children?: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const dernier = useRef<HTMLElement | null>(null);
  const titreGroupe = useContext(TitreGroupe);
  const choix = !!props.choix;
  // après chaque rendu : la sélection a pu changer, des éléments arriver ou partir
  useLayoutEffect(() => {
    if (ref.current) rangerTabulation(ref.current, dernier.current);
  });
  if (!Children.toArray(props.children).length) return props.vide ? <div className="liste-vide">{props.vide}</div> : null;
  return (
    <ListeAChoix.Provider value={choix}>
      <ul
        ref={ref}
        className="liste"
        role={choix ? "listbox" : undefined}
        aria-label={props.etiquette}
        aria-labelledby={props.etiquette ? undefined : titreGroupe}
        onFocus={(e) => {
          const el = elementsDe(e.currentTarget).find((x) => x.closest("li")?.contains(e.target));
          if (el) dernier.current = el;
          rangerTabulation(e.currentTarget, dernier.current);
        }}
        onKeyDown={toucheListe}
      >
        {props.children}
      </ul>
    </ListeAChoix.Provider>
  );
}

/**
 * Élément d'une liste de la barre latérale : icône, nom, note à droite (un nombre…), boutons d'action
 * (BoutonIcone petite) qui paraissent au survol et quand l'élément a le focus — un clic sur eux ne choisit
 * pas l'élément. Dans une liste à choix (ListeBarre choix) c'est une option, `actif` la marque choisie ;
 * ailleurs, un bouton (s'il réagit à quelque chose). Entrée ou Espace : onClick ; Entrée sur l'élément
 * déjà actif : onDoubleClick s'il existe ; ⇧F10 ou clic droit : onMenu. `alerte` : un problème en cours
 * (icône jaune), expliqué par `titre` (la bulle).
 *
 * Les actions au clavier : dans une liste de boutons, → (ou Tab) y mène, ← ou Échap revient. Une option
 * ne peut pas contenir de bouton (WAI-ARIA) : dans une liste à choix, les actions sont un raccourci pour la
 * souris, hors de la tabulation et de VoiceOver, et `onMenu` (⇧F10) doit offrir les mêmes choix.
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
  /** Menu contextuel (clic droit, ⇧F10), en général ouvrirMenu(…). */
  onMenu?: () => void;
}) {
  const choix = useContext(ListeAChoix);
  const menu = props.onMenu;
  const interactif = !!(props.onClick || props.onDoubleClick || menu);
  const sansClavier = choix && !!props.actions && !menu;
  useEffect(() => {
    if (import.meta.env.DEV && sansClavier) console.warn("ElementBarre : dans une liste à choix, donnez onMenu (⇧F10) pour que ses actions se joignent au clavier.");
  }, [sansClavier]);
  const surMenu =
    menu &&
    ((e: MouseEvent) => {
      e.preventDefault();
      menu();
    });
  const touche = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "F10" && e.shiftKey) {
      if (menu) {
        e.preventDefault();
        menu();
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Entrée sur l'élément déjà actif : onDoubleClick (une option comme un bouton)
    if (e.key === "Enter" && props.actif && props.onDoubleClick) {
      e.preventDefault();
      props.onDoubleClick();
      return;
    }
    // un bouton réagit seul à Entrée et Espace ; une option, ici
    if (!choix || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    props.onClick?.();
  };
  // un clic ne prend pas le focus : la liste principale garde le clavier (comme avant que la barre en ait)
  const garderFocus = (e: MouseEvent) => {
    if (e.button === 0) e.preventDefault();
  };
  const contenu = (
    <>
      <Icone nom={props.icone} />
      <span className="nom">{props.libelle}</span>
      {props.note !== undefined && <span className="note">{props.note}</span>}
    </>
  );
  // dans une option : raccourci pour la souris, hors de VoiceOver (le nom de l'option ne change pas au focus)
  const actions = props.actions && (
    <span className="actions" aria-hidden={choix || undefined} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      {props.actions}
    </span>
  );

  if (choix) {
    return (
      <li
        role="option"
        aria-selected={!!props.actif}
        data-element=""
        className={cx(props.actif && "actif", props.alerte && "alerte", interactif && "cliquable")}
        title={props.titre}
        onClick={props.onClick}
        onDoubleClick={props.onDoubleClick}
        onContextMenu={surMenu}
        onKeyDown={touche}
        onMouseDown={garderFocus}
      >
        {contenu}
        {actions}
      </li>
    );
  }
  return (
    <li className={cx(props.actif && "actif", props.alerte && "alerte")}>
      {interactif ? (
        <button
          type="button"
          className="element"
          data-element=""
          aria-current={props.actif ? "true" : undefined}
          title={props.titre}
          onClick={props.onClick}
          onDoubleClick={props.onDoubleClick}
          onContextMenu={surMenu}
          onKeyDown={touche}
          onMouseDown={garderFocus}
        >
          {contenu}
        </button>
      ) : (
        <span className="element" title={props.titre}>
          {contenu}
        </span>
      )}
      {actions}
    </li>
  );
}

/**
 * Zone principale, avec son en-tête (qui sert aussi à déplacer la fenêtre) : un titre et un détail, ou un
 * `contexte` libre (Selecteur, InfoEntete, FilAriane…) ; à droite, les `outils`, puis le bouton de
 * l'inspecteur si la fenêtre en a un (`inspecteur` : ce qu'il montre, pour son infobulle). Quand la barre
 * latérale est masquée, un bouton permet de la rouvrir.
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
                aria-expanded={affiches.inspecteur}
                aria-controls={affiches.inspecteur ? possede.idInspecteur : undefined}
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

/** Inspecteur (panneau de droite, redimensionnable) : un titre, un bouton pour fermer ce qu'il montre (facultatif), son contenu. */
export function Inspecteur(props: { titre: ReactNode; fermer?: { titre: string; onClick: () => void }; children: ReactNode }) {
  const { idInspecteur } = useContext(Panneaux);
  return (
    <aside className="inspecteur" id={idInspecteur || undefined} aria-label={typeof props.titre === "string" ? props.titre : "Inspecteur"}>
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
    <button type="button" className="selecteur" aria-haspopup="menu" onClick={props.onClick} title={props.titre}>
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
