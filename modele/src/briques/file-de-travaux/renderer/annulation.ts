/**
 * « Tout annuler » : ce que dit la confirmation, d'après la file. Logique pure (testée) ; confirmations.ts
 * la recalcule à chaque changement de la file, pour que l'alerte suive le lot tant qu'elle attend.
 */
import { pluriel } from "@commun/format";
import type { OptionsConfirmation } from "@interface/etat/confirmations";
import { estActif, estFini, type Travail } from "../commun/types";

/** Ce que « Tout annuler » toucherait : les travaux commencés et ceux qui attendent leur tour. */
export interface CompteAnnulation {
  enCours: number;
  enAttente: number;
}

export function compterAnnulation(travaux: readonly Pick<Travail, "etat">[]): CompteAnnulation {
  let enCours = 0;
  let enAttente = 0;
  for (const t of travaux) {
    if (estActif(t.etat)) enCours++;
    else if (!estFini(t.etat)) enAttente++;
  }
  return { enCours, enAttente };
}

/**
 * La phrase de l'alerte : combien de travaux, en cours ou en attente, et ce qui est gardé ; null s'il n'y
 * a plus rien à annuler.
 *   « Le travail en cours sera annulé. » · « Les 3 travaux en attente seront annulés. »
 *   « 7 travaux seront annulés : 2 en cours et 5 en attente. »
 */
export function messageAnnulerTout({ enCours, enAttente }: CompteAnnulation): string | null {
  const total = enCours + enAttente;
  if (total <= 0) return null;
  let phrase: string;
  if (total === 1) phrase = `Le travail ${enCours ? "en cours" : "en attente"} sera annulé.`;
  else if (!enCours || !enAttente) phrase = `Les ${pluriel(total, "travail", "travaux")} ${enCours ? "en cours" : "en attente"} seront annulés.`;
  else phrase = `${pluriel(total, "travail", "travaux")} seront annulés : ${enCours} en cours et ${enAttente} en attente.`;
  return `${phrase} Les fichiers déjà produits sont gardés.`;
}

/** La demande de confirmation complète (alerte destructrice : le focus va sur « Continuer ») ; null : rien à annuler. */
export function demandeAnnulerTout(travaux: readonly Pick<Travail, "etat">[]): Omit<OptionsConfirmation, "signal"> | null {
  const message = messageAnnulerTout(compterAnnulation(travaux));
  if (message === null) return null;
  return {
    titre: "Annuler tous les travaux ?",
    message,
    detail: "Un travail annulé reste dans la file : il peut être relancé.",
    action: "Tout annuler",
    annuler: "Continuer",
    danger: true,
  };
}
