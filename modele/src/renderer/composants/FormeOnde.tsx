/**
 * Forme d'onde d'un fichier audio : des barres fines (2 px, 1 px d'écart) dessinées d'après ses crêtes, la
 * partie écoutée en couleur de progression (--accent-texte), une tête de lecture, et un repère sous le
 * pointeur. Un clic ou un glissé déplace l'écoute (onChercher). Les crêtes sont ramenées à la plus forte :
 * un bounce discret garde une forme lisible. Sans crêtes (null), elle attend : une ligne à mi-hauteur.
 *
 *   <FormeOnde pics={forme?.pics ?? null} progression={position / duree} onChercher={(f) => aller(f * duree)} />
 */
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { cx, pourcent } from "./cx";

const PAS = 3;
const BARRE = 2;

/** Ramène les crêtes au nombre de barres qui tiennent dans la largeur (crête de chaque tranche). */
function reechantillonner(pics: readonly number[], barres: number): number[] {
  const n = pics.length;
  if (!n || barres <= 0) return [];
  const max = Math.max(0.05, ...pics);
  return Array.from({ length: barres }, (_, b) => {
    const de = Math.floor((b * n) / barres);
    const a = Math.max(de + 1, Math.floor(((b + 1) * n) / barres));
    let v = 0;
    for (let i = de; i < a && i < n; i++) v = Math.max(v, pics[i]);
    return v / max;
  });
}

export function FormeOnde(props: {
  /** Crêtes de 0 à 1 ; null : pas encore calculées. */
  pics: readonly number[] | null;
  /** Partie écoutée, de 0 à 1 (absente : rien d'écouté). */
  progression?: number;
  /** Clic ou glissé : la fraction visée, de 0 à 1. */
  onChercher?: (fraction: number) => void;
  /** Ce que représente la forme, pour VoiceOver. */
  etiquette?: string;
  /** Texte de la position, pour VoiceOver (« 0:42 sur 3:10 »). */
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
      aria-label={props.etiquette ?? "Forme d'onde"}
      aria-valuemin={interactive ? 0 : undefined}
      aria-valuemax={interactive ? 100 : undefined}
      aria-valuenow={interactive && p !== undefined ? Math.round(p * 100) : undefined}
      aria-valuetext={interactive ? props.position : undefined}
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
          {p !== undefined && p > 0 && <div className="onde-tete" style={{ "--p": pourcent(p) }} />}
          {survol !== null && <div className="onde-survol" style={{ "--p": pourcent(survol) }} />}
        </>
      )}
    </div>
  );
}
