/**
 * Confirmations en attente : confirmer() demande et rend une promesse, résolue par la réponse (true :
 * l'action est confirmée). HoteConfirmation (composants/Confirmation.tsx, posé par Racine) montre la plus
 * ancienne demande ; les suivantes attendent leur tour, dans l'ordre.
 *
 *   if (!(await confirmer({ titre: "Supprimer « Radio » ?", message: "Le préréglage sera supprimé. Cette action est définitive.", action: "Supprimer", danger: true }))) return;
 *
 * Quand ce que dit la demande change pendant qu'elle attend (un lot qui avance), demanderConfirmation()
 * rend une poignée : `modifier({ message })` réécrit l'alerte affichée, `retirer()` la retire (réponse false).
 *
 *   const d = demanderConfirmation({ … });
 *   const fin = travaux.abonner(() => (plusRien() ? d.retirer() : d.modifier({ message: messageAJour() })));
 *   const oui = await d.reponse; fin();
 */
import { creerMagasin } from "./magasin";

export interface OptionsConfirmation {
  /** Une question courte : « Annuler tous les travaux ? ». */
  titre: string;
  /** Ce qui va se passer et si l'on peut revenir en arrière. */
  message: string;
  /** Libellé du bouton qui confirme, un verbe : « Supprimer ». */
  action: string;
  /** Action destructrice : bouton rouge, et le focus va d'abord sur Annuler. */
  danger?: boolean;
  /** Libellé du bouton qui renonce (« Annuler » par défaut ; « Continuer » quand l'action est « Tout annuler »). */
  annuler?: string;
  /** Une précision, discrète, sous le message. */
  detail?: string;
  /** Retire la demande quand elle n'a plus lieu d'être (le lot s'est terminé entre-temps) : réponse false. */
  signal?: AbortSignal;
}

export interface DemandeConfirmation extends Omit<OptionsConfirmation, "signal"> {
  id: number;
}

/** Demandes en attente, la plus ancienne d'abord (celle qui s'affiche). */
export const confirmations = creerMagasin<readonly DemandeConfirmation[]>([]);

const reponses = new Map<number, (oui: boolean) => void>();
let compteur = 0;

/** Demande confirmation ; true si l'utilisateur confirme, false s'il renonce (Annuler, Échap, voile) ou si la demande est retirée. */
export function confirmer(options: OptionsConfirmation): Promise<boolean> {
  return demanderConfirmation(options).reponse;
}

/** Une demande en attente, qu'on peut réécrire ou retirer tant qu'elle n'a pas de réponse. */
export interface PoigneeConfirmation {
  readonly id: number;
  /** true si l'utilisateur confirme ; false s'il renonce ou si la demande est retirée. */
  readonly reponse: Promise<boolean>;
  /** Réécrit la demande (le message qui suit un compte, par exemple) ; sans effet une fois répondue. */
  modifier(changement: Partial<Omit<OptionsConfirmation, "signal">>): void;
  /** Retire la demande, qui n'a plus lieu d'être (réponse false) ; sans effet une fois répondue. */
  retirer(): void;
}

/** Comme confirmer(), mais rend une poignée pour réécrire ou retirer la demande pendant qu'elle attend. */
export function demanderConfirmation(options: OptionsConfirmation): PoigneeConfirmation {
  const { signal, ...demande } = options;
  const id = ++compteur;
  const poignee = {
    id,
    modifier(changement: Partial<Omit<OptionsConfirmation, "signal">>) {
      if (!reponses.has(id)) return;
      confirmations.ecrire((liste) => liste.map((d) => (d.id === id ? { ...d, ...changement, id } : d)));
    },
    retirer: () => repondre(id, false),
  };
  if (signal?.aborted) return { ...poignee, reponse: Promise.resolve(false) };
  const reponse = new Promise<boolean>((resoudre) => {
    const retirer = () => repondre(id, false);
    signal?.addEventListener("abort", retirer, { once: true });
    reponses.set(id, (oui) => {
      signal?.removeEventListener("abort", retirer);
      resoudre(oui);
    });
    confirmations.ecrire((liste) => [...liste, { ...demande, id }]);
  });
  return { ...poignee, reponse };
}

/** Répond à une demande (HoteConfirmation) ; sans effet si elle a déjà reçu sa réponse. */
export function repondre(id: number, oui: boolean): void {
  const resoudre = reponses.get(id);
  if (!resoudre) return;
  reponses.delete(id);
  confirmations.ecrire((liste) => liste.filter((d) => d.id !== id));
  resoudre(oui);
}
