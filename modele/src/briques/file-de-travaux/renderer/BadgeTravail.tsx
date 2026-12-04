import type { NomIcone } from "@interface/composants/Icone";
import { Badge, type VarianteEtiquette } from "@interface/composants/Indicateurs";
import { estActif, LIBELLES_ETATS, type EtatTravail } from "../commun/types";

/** Variante d'étiquette (et classe de couleur) d'un état de travail. */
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

const ICONES_ETATS: Record<EtatTravail, NomIcone> = {
  attente: "horloge",
  analyse: "horloge",
  traitement: "horloge",
  verification: "horloge",
  ok: "ok",
  attention: "attention",
  erreur: "erreur",
  annule: "annule",
};

/**
 * Badge d'un travail : teinté par le résultat (prêt, à vérifier, erreur), anneau de progression pendant
 * le traitement (tournant quand la durée est inconnue). `nouvelEssai` : erreur passagère, le travail attend
 * sa nouvelle tentative.
 */
export function BadgeTravail({ etat, progression = null, nouvelEssai }: { etat: EtatTravail; progression?: number | null; nouvelEssai?: boolean }) {
  if (estActif(etat)) return <Badge actif progression={etat === "traitement" ? progression : null} titre={LIBELLES_ETATS[etat]} />;
  const variante = nouvelEssai ? "attention" : VARIANTE_ETAT[etat];
  return (
    <Badge
      ton={variante === "ok" || variante === "attention" || variante === "erreur" ? variante : undefined}
      icone={nouvelEssai ? "relancer" : ICONES_ETATS[etat]}
      titre={nouvelEssai ? "Nouvel essai" : LIBELLES_ETATS[etat]}
    />
  );
}
