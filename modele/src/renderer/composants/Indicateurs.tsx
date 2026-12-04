/** Étiquettes, badges, pastilles de niveau, points et barres de progression. */
import type { ReactNode } from "react";
import type { Niveau } from "@commun/types";
import { cx, pourcent } from "./cx";
import { Icone, type NomIcone } from "./Icone";

export type VarianteEtiquette = "neutre" | "ok" | "attention" | "erreur" | "info" | "accent";

/** Ton d'un résultat : prêt (vert), à vérifier (jaune), erreur (rouge). Sans ton : neutre. */
export type Ton = "ok" | "attention" | "erreur";

export function Etiquette(props: { variante?: VarianteEtiquette; mono?: boolean; titre?: string; children: ReactNode }) {
  return (
    <span className={cx("etiquette", props.variante !== "neutre" && props.variante, props.mono && "mono")} title={props.titre}>
      {props.children}
    </span>
  );
}

/**
 * Badge rond de 28 px, en tête d'une ligne ou d'une fiche : une icône sur un fond teinté par le ton ; ou,
 * pour une activité en cours (`actif`), un anneau de progression (`progression` de 0 à 1 ; absente ou
 * null : l'anneau tourne, la durée est inconnue), avec l'icône au centre si elle est donnée. Avec
 * `onClick`, c'est un bouton (lecture d'une ligne…) : `titre` est alors obligatoire (bulle et VoiceOver).
 */
export function Badge(props: { icone?: NomIcone; ton?: Ton; actif?: boolean; progression?: number | null; titre?: string; onClick?: () => void }) {
  const p = props.progression ?? null;
  const classes = cx("badge", props.actif ? "actif" : props.ton, props.actif && p === null && "indetermine", props.onClick && "bouton-badge");
  const contenu = (
    <>
      {props.actif && (
        <svg className="anneau" viewBox="0 0 28 28" aria-hidden="true">
          <circle className="piste" cx="14" cy="14" r="12" />
          <circle className="arc" cx="14" cy="14" r="12" pathLength={100} style={p === null ? undefined : { "--avance": String(Math.round(p * 100)) }} />
        </svg>
      )}
      {props.icone && <Icone nom={props.icone} />}
    </>
  );
  if (props.onClick) {
    const clic = props.onClick;
    return (
      <button
        type="button"
        className={classes}
        title={props.titre}
        aria-label={props.titre}
        onClick={(e) => {
          e.stopPropagation();
          clic();
        }}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {contenu}
      </button>
    );
  }
  return (
    <span className={classes} title={props.titre}>
      {contenu}
    </span>
  );
}

const ICONES_NIVEAUX: Record<Niveau, NomIcone> = { ok: "ok", info: "info", attention: "attention", erreur: "erreur" };
export const LIBELLES_NIVEAUX: Record<Niveau, string> = { ok: "Conforme", info: "Information", attention: "À vérifier", erreur: "Erreur" };

export function PastilleNiveau({ niveau }: { niveau: Niveau }) {
  return (
    <span className={cx("pastille", niveau)} title={LIBELLES_NIVEAUX[niveau]}>
      <Icone nom={ICONES_NIVEAUX[niveau]} />
    </span>
  );
}

/** Point de 6 px : état d'une surveillance, d'une catégorie (`actif` : en cours). */
export const Point = ({ etat }: { etat?: "ok" | "attention" | "erreur" | "actif" }) => <span className={cx("point", etat)} />;

/**
 * Barre de progression : fraction de 0 à 1, ou null pour une attente sans durée connue. `epaisse` : 4 px
 * (l'avancement d'un ensemble) ; `enPause` : barre grisée.
 */
export function Progression({ valeur, epaisse, enPause }: { valeur: number | null; epaisse?: boolean; enPause?: boolean }) {
  return (
    <div
      className={cx("progression", valeur === null && "indeterminee", epaisse && "epaisse", enPause && "en-pause")}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valeur === null ? undefined : Math.round(valeur * 100)}
    >
      <div className="progression-barre" style={valeur === null ? undefined : { "--p": pourcent(valeur) }} />
    </div>
  );
}
