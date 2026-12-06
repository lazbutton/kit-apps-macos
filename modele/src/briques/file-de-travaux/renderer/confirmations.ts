/**
 * Confirmations de la file. « Tout annuler » passe toujours par confirmerAnnulerTout() : le bouton de la
 * carte du lot, le menu (⌘.), la palette de commandes ; jamais par annulerTout() directement.
 *
 *   case "annuler-tout": void confirmerAnnulerTout(); break;
 */
import { demanderConfirmation } from "@interface/etat/confirmations";
import { demandeAnnulerTout } from "./annulation";
import { annulerTout, travaux } from "./etat";

let courante: Promise<boolean> | null = null;

/**
 * « Tout annuler », après confirmation (alerte destructrice : le focus va sur « Continuer »). L'alerte dit
 * combien de travaux sont en cours et en attente, et suit le lot tant qu'elle attend ; elle se retire
 * seule (réponse : non) quand il n'y a plus rien à annuler. Sans travail à annuler, rien n'est demandé ;
 * demandée deux fois (le bouton, puis ⌘.), une seule alerte. `signal` la retire aussi. Rend true si les
 * travaux ont été annulés.
 */
export function confirmerAnnulerTout(signal?: AbortSignal): Promise<boolean> {
  courante ??= demander(signal).finally(() => {
    courante = null;
  });
  return courante;
}

async function demander(signal?: AbortSignal): Promise<boolean> {
  const demande = demandeAnnulerTout(travaux.lire());
  if (!demande) return false;
  const d = demanderConfirmation({ ...demande, signal });
  let message = demande.message;
  // la file est mise à jour jusqu'à 20 fois par seconde : l'alerte n'est réécrite que si sa phrase change
  const fin = travaux.abonner(() => {
    const suite = demandeAnnulerTout(travaux.lire());
    if (!suite) d.retirer();
    else if (suite.message !== message) {
      message = suite.message;
      d.modifier({ message });
    }
  });
  try {
    if (!(await d.reponse)) return false;
  } finally {
    fin();
  }
  // tout a pu finir entre la réponse et l'envoi : le principal n'a alors rien à annuler
  return (await annulerTout()) !== null;
}
