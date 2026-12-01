/** Étiquettes, pastilles d'état, points et barres de progression. */
import type { ReactNode } from "react";
import { estActif, LIBELLES_ETATS, type EtatTravail, type Niveau } from "@commun/types";
import { cx, pourcent } from "./cx";
import { Icone, type NomIcone } from "./Icone";

export type VarianteEtiquette = "neutre" | "ok" | "attention" | "erreur" | "info" | "accent";

export function Etiquette(props: { variante?: VarianteEtiquette; mono?: boolean; titre?: string; children: ReactNode }) {
  return (
    <span className={cx("etiquette", props.variante !== "neutre" && props.variante, props.mono && "mono")} title={props.titre}>
      {props.children}
    </span>
  );
}

/** Variante d'étiquette et classe de couleur d'un état de travail. */
export const VARIANTE_ETAT: Record<EtatTravail, VarianteEtiquette> = {
  attente: "neutre",
  analyse: "neutre",
  traitement: "neutre",
  verification: "neutre",
  ok: "ok",
  attention: "attention",
  erreur: "erreur",
  annule: "neutre",
};

const ICONES_ETATS: Partial<Record<EtatTravail, NomIcone>> = {
  attente: "horloge",
  ok: "ok",
  attention: "attention",
  erreur: "erreur",
  annule: "annule",
};

/** Pastille d'un travail : horloge, roue qui tourne pendant le calcul, puis le résultat. */
export function PastilleEtat({ etat }: { etat: EtatTravail }) {
  if (estActif(etat)) {
    return (
      <span className="pastille" title={LIBELLES_ETATS[etat]}>
        <span className="spin" />
      </span>
    );
  }
  const icone = ICONES_ETATS[etat] ?? "horloge";
  return (
    <span className={cx("pastille", VARIANTE_ETAT[etat] !== "neutre" && VARIANTE_ETAT[etat])} title={LIBELLES_ETATS[etat]}>
      <Icone nom={icone} />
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

export const Point = ({ etat }: { etat?: "ok" | "attention" | "erreur" }) => <span className={cx("point", etat)} />;

/** Barre de 2 px : fraction de 0 à 1, ou null pour une attente sans durée connue. */
export function Progression({ valeur, className }: { valeur: number | null; className?: string }) {
  return (
    <div
      className={cx("progression", valeur === null && "indeterminee", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valeur === null ? undefined : Math.round(valeur * 100)}
    >
      <div className="progression-barre" style={valeur === null ? undefined : { "--p": pourcent(valeur) }} />
    </div>
  );
}
