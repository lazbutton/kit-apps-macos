/**
 * Forme d'onde d'un fichier audio : des barres fines (2 px, 1 px d'écart) dessinées d'après ses crêtes, la
 * partie écoutée en couleur de progression (--accent-texte), une tête de lecture, et un repère sous le
 * pointeur. Les crêtes sont ramenées à la plus forte : un bounce discret garde une forme lisible. Sans
 * crêtes (null), elle attend : une ligne à mi-hauteur.
 *
 * Avec `onChercher`, elle déplace l'écoute : un clic ou un glissé, et au clavier, car c'est alors un seul
 * élément focalisable, un curseur (`role="slider"`) : ← → d'un pas (`pas` secondes, 5 par défaut), Maj ou
 * Page↑ Page↓ d'un grand pas (six fois plus), Début, Fin ; la tête de lecture se montre dès qu'il a le
 * focus. Avec `duree` (secondes), VoiceOver lit « 1:23 sur 3:45 » (sinon un pourcentage, ou `position`).
 * Sans `onChercher`, c'est une image (`role="img"`), hors de la tabulation.
 *
 *   <FormeOnde pics={forme?.pics ?? null} progression={t / duree} duree={duree} onChercher={(f) => aller(f * duree)}
 *     etiquette="Position dans « Mix final »" />
 */
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cx, pourcent } from "./cx";
import { fractionApresTouche, reechantillonner, valeursCurseur } from "./onde";

const PAS = 3;
const BARRE = 2;

export function FormeOnde(props: {
  /** Crêtes de 0 à 1 ; null : pas encore calculées. */
  pics: readonly number[] | null;
  /** Partie écoutée, de 0 à 1 (absente : rien d'écouté). */
  progression?: number;
  /** Clic, glissé ou touche : la fraction visée, de 0 à 1. */
  onChercher?: (fraction: number) => void;
  /** Durée du son en secondes : valeurs lues par VoiceOver (« 1:23 sur 3:45 ») et pas du clavier en secondes. */
  duree?: number;
  /** Pas de ← → en secondes (5 par défaut ; le réglage de saut de l'app, s'il y en a un). */
  pas?: number;
  /** Ce que représente la forme, pour VoiceOver. */
  etiquette?: string;
  /** Texte de la position pour VoiceOver, s'il faut remplacer celui calculé d'après `duree`. */
  position?: string;
  compacte?: boolean;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const [taille, setTaille] = useState({ l: 0, h: 0 });
  const [survol, setSurvol] = useState<number | null>(null);
  const appui = useRef(false);

  useLayoutEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setTaille({ l: el.clientWidth, h: el.clientHeight });
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const chemin = useMemo(() => {
    if (!props.pics?.length || !taille.l || !taille.h) return "";
    const hauteurs = reechantillonner(props.pics, Math.floor((taille.l + PAS - BARRE) / PAS));
    return hauteurs
      .map((v, i) => {
        const h = Math.max(1, Math.round(v * taille.h * 10) / 10);
        return `M${i * PAS} ${Math.round(((taille.h - h) / 2) * 10) / 10}h${BARRE}v${h}h-${BARRE}z`;
      })
      .join("");
  }, [props.pics, taille]);

  const fraction = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const interactive = !!props.onChercher && !!chemin;
  const p = props.progression;
  const curseur = valeursCurseur(p ?? 0, props.duree);

  const touche = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const suivante = fractionApresTouche(e.key, p ?? 0, { duree: props.duree, pas: props.pas, maj: e.shiftKey });
    if (suivante === null) return;
    e.preventDefault();
    props.onChercher?.(suivante);
  };

  const dessin = (
    <svg width={taille.l} height={taille.h} viewBox={`0 0 ${taille.l || 1} ${taille.h || 1}`} aria-hidden="true">
      <path d={chemin} />
    </svg>
  );

  return (
    <div
      ref={boite}
      className={cx("onde", props.compacte && "compacte", !chemin && "attente", interactive && "cliquable")}
      role={interactive ? "slider" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={props.etiquette ?? "Forme d'onde"}
      aria-valuemin={interactive ? curseur.min : undefined}
      aria-valuemax={interactive ? curseur.max : undefined}
      aria-valuenow={interactive ? curseur.valeur : undefined}
      aria-valuetext={interactive ? (props.position ?? curseur.texte) : undefined}
      onKeyDown={interactive ? touche : undefined}
      onPointerDown={
        interactive
          ? (e) => {
              appui.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              props.onChercher?.(fraction(e));
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (e) => {
              setSurvol(fraction(e));
              if (appui.current) props.onChercher?.(fraction(e));
            }
          : undefined
      }
      onPointerUp={() => {
        appui.current = false;
      }}
      onPointerLeave={() => setSurvol(null)}
    >
      {chemin && (
        <>
          <div className="onde-fond">{dessin}</div>
          {p !== undefined && p > 0 && (
            <div className="onde-jouee" style={{ "--p": pourcent(p) }}>
              {dessin}
            </div>
          )}
          {/* au début, la tête ne se montre qu'au clavier : elle dit où l'on est */}
          {interactive || (p !== undefined && p > 0) ? <div className={cx("onde-tete", !(p && p > 0) && "au-debut")} style={{ "--p": pourcent(p ?? 0) }} /> : null}
          {survol !== null && <div className="onde-survol" style={{ "--p": pourcent(survol) }} />}
        </>
      )}
    </div>
  );
}
