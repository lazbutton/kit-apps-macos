import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ToucheReact, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { typo } from "@commun/format";
import { BoutonIcone } from "./Boutons";
import { cx } from "./cx";
import { cibleTabulation, creerPile, entreeValide } from "./dialogues";

export interface ProprietesDialogue {
  /** Titre court (« Réglages ») ; pour une alerte, la question (« Supprimer « Radio » ? »). */
  titre: string;
  /** Échap, le voile, la croix (et Annuler, que le pied branche lui-même). */
  onFermer: () => void;
  /** Entrée hors d'une zone de texte, d'un bouton ou d'une liste (⌘ Entrée partout) : le bouton primaire. */
  onValider?: () => void;
  /** Le pied : action secondaire à gauche (`className="gauche"`), Annuler + un bouton primaire. */
  pied?: ReactNode;
  /** Une bannière (`<Banniere erreur>`) entre l'en-tête et le corps : toujours visible, même corps défilé. */
  banniere?: ReactNode;
  /** Largeur d'une alerte (`--l-dialogue-etroit`) : confirmation, message court. */
  etroit?: boolean;
  /** Alerte qui attend une réponse (Confirmation) : rôle alertdialog, ni croix ni filets. */
  alerte?: boolean;
  /** id de l'élément qui décrit le dialogue (aria-describedby) : le message d'une alerte. */
  decritPar?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * Dialogue modal (réglages, dossier surveillé, confirmation…) : titre, corps défilant, pied.
 *  - Clavier : Échap ou un clic sur le voile le ferment (`onFermer`) ; Entrée le valide (`onValider`, s'il
 *    est donné) hors d'une zone de texte, d'un bouton ou d'une liste, ⌘ Entrée partout ; Tab et Maj+Tab
 *    tournent dans le dialogue.
 *  - Focus : à l'ouverture, l'élément marqué `data-focus-initial`, sinon celui qui l'a déjà pris
 *    (autoFocus), sinon le premier élément atteignable du corps, sinon le dialogue ; à la fermeture, il
 *    revient à l'élément qui l'avait avant.
 *  - Dialogues empilés (une confirmation au-dessus des réglages) : seul celui du dessus réagit à Échap, au
 *    voile et à Entrée. Tant qu'un dialogue est ouvert, le reste de la fenêtre est inerte (ni clavier, ni
 *    souris, ni VoiceOver), sauf ce qui porte `data-hors-dialogue` (les toasts).
 *  - Un composant du corps qui se sert d'Échap (recherche, renommage) l'arrête (`stopPropagation` ou
 *    `preventDefault`) : le dialogue ne se ferme pas.
 */
export function Dialogue(props: ProprietesDialogue) {
  const boite = useRef<HTMLDivElement>(null);
  const voile = useRef<HTMLDivElement>(null);
  const entree = useRef<Ouvert | null>(null);
  // l'élément qui a le focus avant l'ouverture, lu au premier rendu : avant qu'un autoFocus ne le prenne
  const [luAuRendu] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  const rappels = useRef(props);
  rappels.current = props;

  useLayoutEffect(() => {
    const ouvert: Ouvert = { boite: boite.current!, voile: voile.current!, fermer: () => rappels.current.onFermer() };
    // lu au rendu dans un dialogue qui s'est fermé depuis (une confirmation qui succède à une autre) : on
    // prend l'élément auquel ce dialogue a rendu le focus
    const actif = document.activeElement;
    const precedent = luAuRendu?.isConnected ? luAuRendu : actif instanceof HTMLElement && !ouvert.boite.contains(actif) ? actif : null;
    entree.current = ouvert;
    inscrire(ouvert);
    focaliserAuDebut(ouvert.boite);
    return () => {
      const avait = ouvert.boite.contains(document.activeElement) || document.activeElement === document.body;
      desinscrire(ouvert);
      entree.current = null;
      if (avait) rendreFocus(precedent);
    };
  }, [luAuRendu]);

  // l'élément qui avait le focus a disparu du dialogue (contenu remplacé) : le focus revient à son début
  useLayoutEffect(() => {
    const b = boite.current;
    if (b && pile.dessus() === entree.current && (!document.activeElement || document.activeElement === document.body)) focaliserAuDebut(b);
  });

  const surTouche = (e: ToucheReact<HTMLDivElement>) => {
    const valider = rappels.current.onValider;
    if (!valider || e.key !== "Enter" || e.defaultPrevented || e.nativeEvent.isComposing || e.repeat) return;
    if (e.altKey || e.ctrlKey || e.shiftKey || pile.dessus() !== entree.current) return;
    const cible = e.target as HTMLElement;
    if (!e.metaKey && !entreeValide({ balise: cible.tagName.toLowerCase(), type: cible.getAttribute("type"), role: cible.getAttribute("role"), editable: cible.isContentEditable })) return;
    e.preventDefault();
    valider();
  };

  return createPortal(
    <div
      className="voile"
      ref={voile}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (pile.dessus() === entree.current) rappels.current.onFermer();
      }}
    >
      <CadreDialogue {...props} ref={boite} modal onKeyDown={surTouche} />
    </div>,
    document.body,
  );
}

/**
 * La boîte d'un dialogue, sans voile ni comportement : Dialogue la pose au-dessus de la fenêtre ; le
 * catalogue la montre en place (`modal` absent : ni rôle ni titre relié).
 */
export function CadreDialogue({
  ref,
  modal,
  onKeyDown,
  ...props
}: ProprietesDialogue & { ref?: Ref<HTMLDivElement>; modal?: boolean; onKeyDown?: (e: ToucheReact<HTMLDivElement>) => void }) {
  const idTitre = useId();
  return (
    <div
      ref={ref}
      className={cx("dialogue", props.etroit && "dialogue-etroit", props.alerte && "dialogue-alerte", props.className)}
      role={modal ? (props.alerte ? "alertdialog" : "dialog") : undefined}
      aria-modal={modal || undefined}
      aria-labelledby={modal ? idTitre : undefined}
      aria-describedby={modal ? props.decritPar : undefined}
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      <header>
        <h2 id={idTitre}>{typo(props.titre)}</h2>
        {!props.alerte && <BoutonIcone icone="fermer" titre="Fermer (Échap)" onClick={props.onFermer} />}
      </header>
      {props.banniere}
      <div className="dialogue-corps">{props.children}</div>
      {props.pied && <footer>{props.pied}</footer>}
    </div>
  );
}

/** Un dialogue est-il ouvert ? (Un raccourci global de l'app s'abstient alors.) */
export function dialogueOuvert(): boolean {
  return pile.taille > 0;
}

// ------------------------------------------------------------------ pile des dialogues ouverts

interface Ouvert {
  boite: HTMLDivElement;
  voile: HTMLDivElement;
  fermer: () => void;
}

const pile = creerPile<Ouvert>();
/** Éléments rendus inertes par les dialogues (et seulement ceux-là : on ne touche pas aux autres). */
const inertes = new Set<HTMLElement>();

function inscrire(ouvert: Ouvert): void {
  if (!pile.taille) document.addEventListener("keydown", surToucheGlobale);
  pile.empiler(ouvert);
  appliquerInertie();
}

function desinscrire(ouvert: Ouvert): void {
  pile.retirer(ouvert);
  appliquerInertie();
  if (!pile.taille) document.removeEventListener("keydown", surToucheGlobale);
}

/** Tout ce qui est à côté du dialogue du dessus devient inerte, sauf les éléments data-hors-dialogue. */
function appliquerInertie(): void {
  for (const el of inertes) el.inert = false;
  inertes.clear();
  const dessus = pile.dessus();
  if (!dessus) return;
  for (const el of Array.from(document.body.children)) {
    if (!(el instanceof HTMLElement) || el === dessus.voile || el.inert || el.hasAttribute("data-hors-dialogue")) continue;
    el.inert = true;
    inertes.add(el);
  }
}

/**
 * Échap et Tab, pour le dialogue du dessus. Écouté sur le document, après les composants (qui peuvent
 * s'approprier Échap) et avant les raccourcis de l'app posés sur window (Échap ne les atteint pas).
 */
function surToucheGlobale(e: KeyboardEvent): void {
  const dessus = pile.dessus();
  if (!dessus || e.defaultPrevented || e.isComposing) return;
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    dessus.fermer();
  } else if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
    const elements = atteignables(dessus.boite);
    const cible = cibleTabulation(elements.length, elements.indexOf(document.activeElement as HTMLElement), e.shiftKey);
    if (cible === null) return;
    e.preventDefault();
    (cible < 0 ? dessus.boite : elements[cible]).focus();
  }
}

const SELECTEUR_ATTEIGNABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]:not([contenteditable="false"])';

/** Les éléments que Tab atteint dans `racine`, dans l'ordre du document (un seul bouton radio par groupe). */
function atteignables(racine: Element): HTMLElement[] {
  const radios = new Set<string>();
  return Array.from(racine.querySelectorAll<HTMLElement>(SELECTEUR_ATTEIGNABLE)).filter((el) => {
    if (el.tabIndex < 0 || el.matches(":disabled") || el.closest("[inert]") || !el.checkVisibility()) return false;
    if (el instanceof HTMLInputElement) {
      if (el.type === "hidden") return false;
      if (el.type === "radio" && el.name) {
        const groupe = Array.from(racine.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(el.name)}"]`));
        const retenu = groupe.find((r) => r.checked) ?? groupe[0];
        if (el !== retenu || radios.has(el.name)) return false;
        radios.add(el.name);
      }
    }
    return true;
  });
}

function focaliserAuDebut(boite: HTMLElement): void {
  const marque = boite.querySelector<HTMLElement>("[data-focus-initial]");
  if (marque) return marque.focus();
  if (boite.contains(document.activeElement)) return;
  const corps = boite.querySelector(".dialogue-corps");
  (atteignables(corps ?? boite)[0] ?? boite).focus();
}

/** Rend le focus à l'élément qui l'avait avant ; s'il a disparu, au dialogue resté dessous. */
function rendreFocus(precedent: HTMLElement | null): void {
  if (precedent && precedent !== document.body && precedent.isConnected && !precedent.closest("[inert]")) {
    precedent.focus({ preventScroll: true });
    return;
  }
  const dessous = pile.dessus();
  if (dessous && !dessous.boite.contains(document.activeElement)) focaliserAuDebut(dessous.boite);
}
