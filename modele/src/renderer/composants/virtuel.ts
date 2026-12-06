/**
 * Listes virtuelles : seules les lignes visibles (et une marge de chaque côté) existent dans la page, des
 * dizaines de milliers d'éléments restent fluides. Les lignes ont une hauteur fixe ; elles sont placées par
 * `--y` dans un contenu de hauteur `--total`, lui-même dans une zone qui défile.
 *
 *   const v = useVirtuel({ nombre: elements.length, hauteur: "--h-ligne-double", ecart: "--e-1" });
 *   <div ref={v.refZone} className="…" tabIndex={0}>           (overflow-y: auto, hauteur bornée)
 *     <div ref={v.refContenu} style={{ "--total": `${v.total}px` }}>
 *       {indices(v.debut, v.fin, choisi).map((i) => <div data-index={i} style={{ "--y": `${i * v.pas}px` }}>…</div>)}
 *
 * Calculs purs (testés, sans DOM) : plage(), hauteurTotale(), defilementPour(), estVisible(),
 * indexApresTouche(), estToucheMenu(), menuSansPointeur(), indices() ; le hook useVirtuel() mesure la zone
 * et la suit (défilement, taille) ; useChoisiVisible() ramène la ligne choisie en vue quand le choix change
 * (du minimum nécessaire ; centrée seulement à l'ouverture). Utilisé par ListeLignes, Tableau et la file
 * de travaux.
 */
import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Ce qu'on sait de la zone qui défile, en pixels. */
export interface Mesures {
  /** Défilement (scrollTop). */
  haut: number;
  /** Hauteur visible (clientHeight). */
  visible: number;
  /** Du haut du contenu de la zone à la première ligne : marge intérieure, en-tête. */
  decalage: number;
  /** Hauteur couverte en haut de la zone par un en-tête collant (les lignes passent dessous). */
  couvert: number;
  /** Défilement maximal (scrollHeight − clientHeight). */
  max: number;
}

/** Géométrie des lignes : `pas` d'une ligne à la suivante, `hauteur` d'une ligne (pas moins l'écart). */
export interface Geometrie {
  nombre: number;
  pas: number;
  hauteur: number;
}

export const MESURES_VIDES: Mesures = { haut: 0, visible: 0, decalage: 0, couvert: 0, max: 0 };

/** Lignes à dessiner : de `debut` (compris) à `fin` (exclu), visibles plus `marge` de chaque côté. */
export function plage(m: Mesures, g: Pick<Geometrie, "nombre" | "pas">, marge = 6): { debut: number; fin: number } {
  if (g.nombre <= 0 || g.pas <= 0) return { debut: 0, fin: 0 };
  const haut = m.haut + m.couvert - m.decalage;
  const bas = m.haut + m.visible - m.decalage;
  const debut = Math.min(g.nombre, Math.max(0, Math.floor(haut / g.pas) - marge));
  const fin = Math.min(g.nombre, Math.max(debut, Math.ceil(bas / g.pas) + marge));
  return { debut, fin };
}

/** Hauteur du contenu : `nombre` lignes séparées par `ecart` (pas d'écart après la dernière). */
export const hauteurTotale = (nombre: number, pas: number, ecart = 0): number => (nombre > 0 ? nombre * pas - ecart : 0);

/** Lignes qui tiennent dans la partie visible (Page↑ Page↓ en avancent d'autant, moins une). */
export const lignesParPage = (m: Mesures, pas: number): number => Math.max(1, Math.floor((m.visible - m.couvert) / Math.max(1, pas)) - 1);

/** La ligne `index` est-elle entièrement visible ? */
export function estVisible(m: Mesures, g: Geometrie, index: number): boolean {
  if (index < 0 || index >= g.nombre) return false;
  const haut = m.decalage + index * g.pas;
  return haut >= m.haut + m.couvert && haut + g.hauteur <= m.haut + m.visible;
}

/**
 * Défilement qui fait voir la ligne `index` en bougeant le moins possible (ou en la centrant), borné à
 * [0, max] ; null si elle est déjà visible (ou hors de la liste). La première ligne ramène tout en haut, la
 * dernière tout en bas : on voit les marges, donc qu'il n'y a rien avant ou après.
 */
export function defilementPour(m: Mesures, g: Geometrie, index: number, centrer = false): number | null {
  if (index < 0 || index >= g.nombre) return null;
  const borne = (v: number) => Math.round(Math.min(Math.max(0, m.max), Math.max(0, v)));
  const haut = m.decalage + index * g.pas;
  const bas = haut + g.hauteur;
  let cible: number;
  if (centrer) cible = haut - m.couvert - (m.visible - m.couvert - g.hauteur) / 2;
  else if (estVisible(m, g, index)) return null;
  else if (haut < m.haut + m.couvert) cible = index === 0 ? 0 : haut - m.couvert;
  else cible = index === g.nombre - 1 ? m.max : bas - m.visible;
  const v = borne(cible);
  return v === Math.round(m.haut) ? null : v;
}

/**
 * Ligne visée par une touche de navigation, ou null si la touche n'en est pas une : ↑ ↓ (une ligne),
 * Page↑ Page↓ (`parPage` lignes), Début Fin. Sans ligne choisie (index −1), toute flèche choisit la
 * première.
 */
export function indexApresTouche(touche: string, index: number, nombre: number, parPage: number): number | null {
  if (nombre <= 0) return null;
  const borne = (i: number) => Math.min(nombre - 1, Math.max(0, i));
  switch (touche) {
    case "ArrowDown":
      return index < 0 ? 0 : borne(index + 1);
    case "ArrowUp":
      return index < 0 ? 0 : borne(index - 1);
    case "PageDown":
      return index < 0 ? 0 : borne(index + Math.max(1, parPage));
    case "PageUp":
      return index < 0 ? 0 : borne(index - Math.max(1, parPage));
    case "Home":
      return 0;
    case "End":
      return nombre - 1;
    default:
      return null;
  }
}

/**
 * Touche du menu contextuel au clavier : ⇧F10 (comme la barre latérale du kit), ou la touche Menu d'un
 * clavier qui en a une. macOS n'en a pas d'autre, et Chromium n'y produit aucun `contextmenu` au clavier :
 * les listes l'ouvrent elles-mêmes depuis onKeyDown.
 */
export function estToucheMenu(t: { key: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }): boolean {
  if (t.metaKey || t.ctrlKey || t.altKey) return false;
  return (t.key === "F10" && t.shiftKey) || t.key === "ContextMenu";
}

/**
 * Un `contextmenu` venu sans pointeur (clavier, VoiceOver) : un PointerEvent dont `pointerType` est vide
 * (« pointerId −1, pointerType "" », Pointer Events 3). Un clic droit (« mouse ») ou un événement sans
 * cette information compte comme venu du pointeur : le menu s'ouvre alors sous lui.
 */
export const menuSansPointeur = (evt: object): boolean => (evt as { pointerType?: unknown }).pointerType === "";

/**
 * Indices à dessiner, dans l'ordre : la plage, plus la ligne choisie si elle en sort (elle doit exister
 * dans la page : aria-activedescendant la désigne, même quand on a fait défiler la liste ailleurs).
 */
export function indices(debut: number, fin: number, choisi = -1): number[] {
  const sortie: number[] = [];
  if (choisi >= 0 && choisi < debut) sortie.push(choisi);
  for (let i = debut; i < fin; i++) sortie.push(i);
  if (choisi >= fin) sortie.push(choisi);
  return sortie;
}

// ------------------------------------------------------------------ DOM

/** Valeur en pixels d'un jeton de jetons.css (« --h-ligne-double » → 52), lue sur `el`. */
export function jetonPx(el: Element, nom: string, defaut: number): number {
  const v = Number.parseFloat(getComputedStyle(el).getPropertyValue(nom));
  return Number.isFinite(v) ? v : defaut;
}

/** La zone qui défile autour d'un élément (pour une liste qui ne défile pas elle-même : son panneau). */
function ancetreDefilant(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

/**
 * Fait voir `el` en ne déplaçant que la zone qui défile autour, et seulement si `liste` est à l'écran
 * (scrollIntoView déplacerait aussi la page autour : le catalogue, un panneau voisin). Centrée seulement si
 * elle est hors de vue : la page autour ne bouge pas pour une ligne déjà visible.
 */
function montrerDansAncetre(el: HTMLElement, liste: HTMLElement, centrer: boolean): void {
  const zone = ancetreDefilant(liste);
  if (!zone) return;
  const z = zone.getBoundingClientRect();
  const l = liste.getBoundingClientRect();
  if (l.top >= z.bottom || l.bottom <= z.top) return;
  const r = el.getBoundingClientRect();
  if (centrer && (r.top < z.top || r.bottom > z.bottom)) zone.scrollTop += r.top - z.top - (z.height - r.height) / 2;
  else if (r.top < z.top) zone.scrollTop -= z.top - r.top;
  else if (r.bottom > z.bottom) zone.scrollTop += r.bottom - z.bottom;
}

/** Au clavier, le menu contextuel s'ouvre sous la ligne (ramenée en vue d'abord), pas sous le pointeur. */
export function positionSousLigne(zone: HTMLElement | null, index: number, montrer: (index: number) => void): { x: number; y: number } | undefined {
  montrer(index);
  const r = zone?.querySelector(`[data-index="${index}"]`)?.getBoundingClientRect();
  return r ? { x: Math.round(r.left), y: Math.round(r.bottom + 4) } : undefined;
}

const FOCALISABLES = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Retire de la tabulation ce qui se focalise dans `el` (boutons des lignes) : le clavier passe par la liste. */
function horsTabulation(el: HTMLElement): void {
  for (const f of el.querySelectorAll<HTMLElement>(FOCALISABLES)) if (f.tabIndex !== -1) f.tabIndex = -1;
}

export interface OptionsVirtuel {
  nombre: number;
  /** Hauteur d'une ligne : en pixels, ou un jeton lu sur la zone (« --h-ligne-double »). */
  hauteur: number | string;
  /** Écart entre deux lignes : en pixels, ou un jeton (« --e-1 »). */
  ecart?: number | string;
  /** Lignes dessinées en plus de chaque côté de la partie visible. */
  marge?: number;
  /** Les boutons des lignes (badge, actions) sortent de la tabulation : un seul arrêt, la liste. */
  horsTabulation?: boolean;
}

export interface Virtuel {
  debut: number;
  fin: number;
  /** Hauteur du contenu (`--total`), pas d'une ligne à l'autre (`--y` = index × pas), hauteur d'une ligne. */
  total: number;
  pas: number;
  hauteur: number;
  parPage: number;
  /** Fait voir la ligne `index` (centrée si demandé) ; la plage suit avant l'affichage. */
  montrer: (index: number, centrer?: boolean) => void;
  /** La ligne est-elle visible, d'après les dernières mesures ? */
  visible: (index: number) => boolean;
  refZone: (el: HTMLElement | null) => (() => void) | void;
  refContenu: (el: HTMLElement | null) => (() => void) | void;
  /** En-tête collant en haut de la zone (Tableau) : les lignes passent dessous. */
  refEntete: (el: HTMLElement | null) => void;
}

const px = (v: number | string | undefined, el: Element | null, defaut: number): number =>
  typeof v === "number" ? v : v && el ? jetonPx(el, v, defaut) : defaut;

/**
 * Suit la zone qui défile (défilement, taille, remontée après un état vide : les refs sont des callbacks)
 * et donne la plage des lignes à dessiner. La zone doit avoir une hauteur bornée (flex: 1; min-height: 0
 * dans un panneau) ; sinon elle grandit avec son contenu, et toutes les lignes sont dessinées.
 */
export function useVirtuel(options: OptionsVirtuel): Virtuel {
  const zone = useRef<HTMLElement | null>(null);
  const contenu = useRef<HTMLElement | null>(null);
  const entete = useRef<HTMLElement | null>(null);
  const opt = useRef(options);
  opt.current = options;
  const [m, setM] = useState<Mesures>(MESURES_VIDES);
  const initiale = { hauteur: typeof options.hauteur === "number" ? options.hauteur : 0, ecart: typeof options.ecart === "number" ? options.ecart : 0 };
  const [taille, setTaille] = useState(initiale);
  // les jetons sont lus dès que la zone existe ; montrer() s'en sert avant le rendu suivant
  const tailleLue = useRef(initiale);

  const lire = useCallback((): Mesures | null => {
    const z = zone.current;
    if (!z) return null;
    const c = contenu.current;
    const decalage = c ? Math.round(c.getBoundingClientRect().top - z.getBoundingClientRect().top - z.clientTop + z.scrollTop) : 0;
    return { haut: z.scrollTop, visible: z.clientHeight, decalage, couvert: entete.current?.offsetHeight ?? 0, max: Math.max(0, z.scrollHeight - z.clientHeight) };
  }, []);

  const mesurer = useCallback(() => {
    const z = zone.current;
    const suivantes = lire();
    if (!z || !suivantes) return;
    const t = { hauteur: px(opt.current.hauteur, z, 32), ecart: px(opt.current.ecart, z, 0) };
    if (t.hauteur !== tailleLue.current.hauteur || t.ecart !== tailleLue.current.ecart) {
      tailleLue.current = t;
      setTaille(t);
    }
    setM((p) => (memesMesures(p, suivantes) ? p : suivantes));
  }, [lire]);

  const refZone = useCallback(
    (el: HTMLElement | null) => {
      zone.current = el;
      if (!el) return;
      mesurer();
      const observateur = new ResizeObserver(mesurer);
      observateur.observe(el);
      // au défilement, seul le haut change : pas de mesure complète (elle forcerait la mise en page)
      const defile = () => setM((p) => (p.haut === el.scrollTop ? p : { ...p, haut: el.scrollTop, max: Math.max(0, el.scrollHeight - el.clientHeight) }));
      el.addEventListener("scroll", defile, { passive: true });
      return () => {
        observateur.disconnect();
        el.removeEventListener("scroll", defile);
        if (zone.current === el) zone.current = null;
      };
    },
    [mesurer],
  );

  const refContenu = useCallback(
    (el: HTMLElement | null) => {
      contenu.current = el;
      if (!el) return;
      mesurer();
      if (!opt.current.horsTabulation) return;
      horsTabulation(el);
      const observateur = new MutationObserver(() => horsTabulation(el));
      observateur.observe(el, { childList: true, subtree: true });
      return () => {
        observateur.disconnect();
        if (contenu.current === el) contenu.current = null;
      };
    },
    [mesurer],
  );

  const refEntete = useCallback(
    (el: HTMLElement | null) => {
      entete.current = el;
      if (el) mesurer();
    },
    [mesurer],
  );

  // le nombre change : la hauteur du contenu aussi, donc le défilement maximal
  useLayoutEffect(() => {
    const z = zone.current;
    if (z) setM((p) => ({ ...p, max: Math.max(0, z.scrollHeight - z.clientHeight) }));
  }, [options.nombre]);

  const geometrie = useCallback((): Geometrie => {
    const t = tailleLue.current;
    return { nombre: opt.current.nombre, pas: t.hauteur + t.ecart, hauteur: t.hauteur };
  }, []);

  const montrer = useCallback(
    (index: number, centrer = false) => {
      const z = zone.current;
      const mesures = lire();
      if (!z || !mesures) return;
      if (mesures.max <= 0) {
        // la zone ne défile pas elle-même (hauteur non bornée) : c'est son panneau qui défile
        const ligne = contenu.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
        if (ligne) montrerDansAncetre(ligne, z, centrer);
        return;
      }
      const cible = defilementPour(mesures, geometrie(), index, centrer);
      if (cible === null) return;
      z.scrollTop = cible;
      // la plage suit tout de suite (sans attendre l'événement de défilement) : pas d'image à moitié vide
      setM({ ...mesures, haut: z.scrollTop });
    },
    [lire, geometrie],
  );

  const derniere = useRef(m);
  derniere.current = m;
  const visible = useCallback((index: number) => estVisible(derniere.current, geometrie(), index), [geometrie]);

  const pas = taille.hauteur + taille.ecart;
  const { debut, fin } = plage(m, { nombre: options.nombre, pas }, options.marge);
  return {
    debut,
    fin,
    total: hauteurTotale(options.nombre, pas, taille.ecart),
    pas,
    hauteur: taille.hauteur,
    parPage: lignesParPage(m, pas),
    montrer,
    visible,
    refZone,
    refContenu,
    refEntete,
  };
}

const memesMesures = (a: Mesures, b: Mesures) =>
  a.haut === b.haut && a.visible === b.visible && a.decalage === b.decalage && a.couvert === b.couvert && a.max === b.max;

/**
 * Garde la ligne choisie en vue. Le choix déjà là quand la liste devient prête (rouverte sur un élément
 * loin dans la liste) est centré, une seule fois. Ensuite, quand le choix change (clavier, clic, sélection
 * venue d'ailleurs), la liste défile du minimum nécessaire : une ligne déjà visible ne bouge jamais (un clic
 * ou un double-clic restent sous le pointeur). Quand seule sa place change (tri, filtre, ajout au-dessus),
 * on la suit si elle était visible, sans ramener en arrière quelqu'un qui a fait défiler la liste ailleurs.
 */
export function useChoisiVisible(v: Pick<Virtuel, "montrer" | "visible" | "pas">, choisi: string | null, index: number): void {
  const avant = useRef<{ choisi: string | null; index: number; premier: boolean }>({ choisi: null, index: -1, premier: true });
  const { montrer, visible } = v;
  // tant que la hauteur des lignes n'est pas lue (jetons, au premier rendu), le contenu n'a pas sa hauteur
  const pret = v.pas > 0;
  useLayoutEffect(() => {
    if (!pret) return;
    const p = avant.current;
    const etaitVisible = p.index >= 0 && visible(p.index);
    // le centrage ne vaut que pour ce premier passage, qu'il y ait un choix ou non : un choix fait ensuite
    // (le premier clic dans une liste sans choix) ne déplace pas la ligne visée
    avant.current = { choisi, index, premier: false };
    if (index < 0) return;
    if (choisi !== p.choisi) montrer(index, p.premier);
    else if (index !== p.index && etaitVisible) montrer(index);
  }, [choisi, index, montrer, visible, pret]);
}
