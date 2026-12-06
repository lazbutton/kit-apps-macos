/**
 * Le lecteur de la brique écoute : une seule balise <audio>, qui lit les pistes servies par apercu://. Le
 * lecteur « tient » une piste (celle qu'on écoute, ou celle de l'élément choisi, prête à partir) et la `cle`
 * de l'élément à qui elle appartient (un projet, un album…). La position avance à chaque image pendant
 * l'écoute, dans un magasin à part : seuls ceux qui l'affichent se redessinent.
 *
 * Tenir une piste ne convertit rien : un format que Chromium lit est préchargé (l'écoute part tout de
 * suite) ; un format converti (AIFF, CAF) n'est demandé qu'à la première écoute (preload="none"). Un format
 * que Chromium refuse malgré son extension (Apple Lossless dans un .m4a…) est redemandé converti en WAV
 * (?convertir), lui aussi à la première écoute.
 *
 *   charger(piste, { cle: projet.id, lire: true });   ecouter(piste, projet.id);   basculer();
 *   const forme = useForme(piste);   const avance = useAvancement(projet.id);
 */
import { useEffect, useSyncExternalStore } from "react";
import { api } from "@interface/api";
import { creerMagasin } from "@interface/etat/magasin";
import { formatAudio } from "../commun/formats";
import type { FormeOnde, PisteAudio } from "../commun/types";

export interface EtatLecteur {
  /** L'élément dont le lecteur tient une piste (ou dont il dit qu'il n'en a pas). */
  cle: string | null;
  piste: PisteAudio | null;
  enLecture: boolean;
  /** La piste se charge (début d'écoute, déplacement, conversion). */
  attente: boolean;
  erreur: string | null;
}

export const lecteur = creerMagasin<EtatLecteur>({ cle: null, piste: null, enLecture: false, attente: false, erreur: null });
/** Position et durée (s), mises à jour à chaque image pendant l'écoute. */
export const position = creerMagasin({ t: 0, duree: 0 });

const maj = (m: Partial<EtatLecteur>) => lecteur.ecrire((e) => ({ ...e, ...m }));
const memePiste = (a: PisteAudio | null, b: PisteAudio | null) => !!a && !!b && a.chemin === b.chemin && a.modifie === b.modifie;

// la balise est créée au premier usage : le catalogue peut montrer les composants sans elle
let balise: HTMLAudioElement | null = null;
let convertie = false;
let animation = 0;

function audio(): HTMLAudioElement {
  if (balise) return balise;
  const a = new Audio();
  const suivre = () => {
    cancelAnimationFrame(animation);
    const image = () => {
      lirePosition();
      if (!a.paused) animation = requestAnimationFrame(image);
    };
    animation = requestAnimationFrame(image);
  };
  a.addEventListener("play", () => {
    maj({ enLecture: true, erreur: null });
    suivre();
  });
  a.addEventListener("pause", () => {
    maj({ enLecture: false });
    lirePosition();
  });
  a.addEventListener("waiting", () => maj({ attente: true }));
  a.addEventListener("playing", () => maj({ attente: false }));
  a.addEventListener("canplay", () => maj({ attente: false }));
  a.addEventListener("loadedmetadata", lirePosition);
  a.addEventListener("seeked", lirePosition);
  a.addEventListener("ended", () => {
    a.currentTime = 0;
    lirePosition();
  });
  a.addEventListener("error", () => {
    const { piste } = lecteur.lire();
    if (!piste) return;
    // format refusé par Chromium : on le redemande converti en WAV, une fois (à la première écoute si on
    // n'écoute pas encore : parcourir une liste ne convertit rien)
    if (!convertie) {
      convertie = true;
      const reprendreLecture = lecteur.lire().enLecture || !a.paused;
      if (!reprendreLecture) a.preload = "none";
      a.src = `${piste.url}?convertir`;
      if (reprendreLecture) void a.play().catch(() => undefined);
      return;
    }
    maj({ enLecture: false, attente: false, erreur: `Impossible d'écouter « ${piste.nom} » : macOS ne sait pas lire ce fichier.` });
  });
  // le lecteur s'arrête quand on quitte la page (rechargement de l'interface)
  window.addEventListener("beforeunload", () => a.pause());
  balise = a;
  return a;
}

function lirePosition(): void {
  const a = audio();
  position.ecrire({ t: a.currentTime || 0, duree: Number.isFinite(a.duration) ? a.duration : 0 });
}

async function jouer(): Promise<void> {
  const a = audio();
  maj({ attente: a.readyState < 3 });
  try {
    await a.play();
  } catch (e) {
    // une pause demandée pendant le démarrage n'est pas une erreur
    if (e instanceof DOMException && e.name === "AbortError") return;
  }
}

/**
 * Fait tenir une piste au lecteur (null : l'élément `cle` n'en a pas, et le lecteur lâche le fichier qu'il
 * lisait). `lire` : l'écouter tout de suite. La même piste n'est pas rechargée : l'écoute continue.
 */
export function charger(piste: PisteAudio | null, o: { cle?: string | null; lire?: boolean } = {}): void {
  const a = audio();
  const cle = o.cle ?? null;
  if (memePiste(lecteur.lire().piste, piste)) {
    maj({ cle });
    if (o.lire && a.paused) void jouer();
    return;
  }
  a.pause();
  convertie = false;
  lecteur.ecrire({ cle, piste, enLecture: false, attente: false, erreur: null });
  if (!piste) {
    // le lecteur lâche le fichier qu'il lisait (il peut être renommé, supprimé)
    a.removeAttribute("src");
    a.load();
  } else if (formatAudio(piste.chemin)?.natif === false) {
    // à convertir : rien n'est demandé avant la première écoute (load() passerait outre preload="none")
    a.preload = "none";
    a.src = piste.url;
  } else {
    // lu tel quel : préchargé pour partir tout de suite ; l'adresse avant preload, qui chargerait sinon
    // la piste différée d'avant
    a.src = piste.url;
    a.load();
    a.preload = "auto";
  }
  // la position choisie sur une piste jamais chargée resterait à la balise (Chromium) : la suivante part du début
  a.currentTime = 0;
  position.ecrire({ t: 0, duree: 0 });
  if (o.lire && piste) void jouer();
}

/** Écoute cette piste, ou la met en pause (ou la reprend) si c'est déjà elle. */
export function ecouter(piste: PisteAudio, cle?: string | null): void {
  if (memePiste(lecteur.lire().piste, piste)) basculer();
  else charger(piste, { cle, lire: true });
}

/** Lecture ou pause de la piste tenue (Espace). */
export function basculer(): void {
  if (!lecteur.lire().piste) return;
  if (audio().paused) void jouer();
  else audio().pause();
}

/** Arrête l'écoute et revient au début. */
export function arreter(): void {
  const a = audio();
  a.pause();
  if (a.src) a.currentTime = 0;
  lirePosition();
}

/** Va à une position (s) ; sur une piste pas encore chargée, l'écoute partira de là. */
export function chercher(t: number): void {
  const a = audio();
  if (!lecteur.lire().piste) return;
  a.currentTime = Math.max(0, Number.isFinite(a.duration) ? Math.min(a.duration - 0.05, t) : t);
  lirePosition();
}

/** Avance (pas > 0) ou recule de quelques secondes (les flèches ← →). */
export function decaler(pas: number): void {
  chercher(audio().currentTime + pas);
}

/** Ce qu'il faut pour reprendre une écoute interrompue (le temps d'un renommage, d'un déplacement). */
export interface Reprise {
  piste: PisteAudio;
  cle: string | null;
  t: number;
  lire: boolean;
}

/**
 * Le lecteur lâche son fichier (avant de le renommer, de le déplacer : macOS le garderait ouvert) ;
 * rend de quoi reprendre, ou null s'il ne tenait rien (ou une piste d'un autre élément que `cle`).
 */
export function lacher(cle?: string | null): Reprise | null {
  const e = lecteur.lire();
  if (!e.piste || (cle !== undefined && e.cle !== cle)) return null;
  const reprise = { piste: e.piste, cle: e.cle, t: audio().currentTime || 0, lire: e.enLecture };
  charger(null, { cle: e.cle });
  return reprise;
}

/** Reprend une écoute lâchée, sur `piste` (la même, ou ce qu'elle est devenue : nouveau chemin, nouvelle adresse). */
export function reprendre(piste: PisteAudio, r: Reprise, cle: string | null = r.cle): void {
  charger(piste, { cle });
  if (r.t > 0) audio().currentTime = r.t;
  lirePosition();
  if (r.lire) void jouer();
}

const abonnerLecture = (fn: () => void) => {
  const a = position.abonner(fn);
  const b = lecteur.abonner(fn);
  return () => {
    a();
    b();
  };
};

/** Avancement de l'écoute de l'élément `cle` (0 à 1), ou null si le lecteur ne tient pas sa piste. */
export function useAvancement(cle: string): number | null {
  return useSyncExternalStore(abonnerLecture, () => {
    if (lecteur.lire().cle !== cle) return null;
    const { t, duree } = position.lire();
    return duree > 0 ? Math.round((t / duree) * 500) / 500 : 0;
  });
}

// ------------------------------------------------------------------ formes d'onde

/** Par fichier et date : un fichier réécrit sous le même nom a une nouvelle forme. */
const formes = creerMagasin<Record<string, FormeOnde | "erreur">>({});
const demandees = new Set<string>();

/**
 * Forme d'onde d'une piste : null tant qu'elle se calcule, "erreur" si le fichier est illisible (sans toast :
 * c'est à la vue de le dire, comme la barre du lecteur).
 */
export function useForme(piste: PisteAudio | null | undefined): FormeOnde | "erreur" | null {
  const cle = piste ? `${piste.chemin}\0${piste.modifie ?? 0}` : null;
  const f = useSyncExternalStore(formes.abonner, () => (cle ? formes.lire()[cle] : undefined));
  useEffect(() => {
    if (!piste || !cle || demandees.has(cle)) return;
    demandees.add(cle);
    void (api.appeler as (canal: string, chemin: string) => Promise<{ ok: boolean; forme?: FormeOnde }>)("ecoute:forme", piste.chemin).then((r) =>
      formes.ecrire((avant) => ({ ...avant, [cle]: r.ok && r.forme ? r.forme : "erreur" })),
    );
  }, [piste, cle]);
  return f ?? null;
}
