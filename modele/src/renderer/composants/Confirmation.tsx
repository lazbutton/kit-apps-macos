import { useId } from "react";
import { typo } from "@commun/format";
import { confirmations, repondre, type DemandeConfirmation } from "../etat/confirmations";
import { useMagasin } from "../etat/magasin";
import { Bouton } from "./Boutons";
import { CadreDialogue, Dialogue, type ProprietesDialogue } from "./Dialogue";

/**
 * Hôte des confirmations, posé une fois pour toute l'app par Racine : montre la plus ancienne demande de
 * confirmer() (etat/confirmations.ts), puis la suivante, dans l'ordre.
 *
 *   if (!(await confirmer({ titre: "Supprimer « Radio » ?", message: "…", action: "Supprimer", danger: true }))) return;
 */
export function HoteConfirmation() {
  const [premiere] = useMagasin(confirmations);
  if (!premiere) return null;
  return <Confirmation key={premiere.id} demande={premiere} onRepondre={(oui) => repondre(premiere.id, oui)} />;
}

/**
 * Alerte de confirmation, façon macOS : la question en titre, une phrase qui dit ce qui va se passer et si
 * c'est réversible, une précision discrète, puis Annuler et l'action (bouton primaire, ou rouge si elle
 * détruit). Échap et le voile renoncent ; Entrée confirme une action ordinaire. Pour une action
 * destructrice, le focus va d'abord sur Annuler : Entrée ou Espace renoncent. Ouverte au-dessus d'un autre
 * dialogue (les réglages), elle se ferme seule, sans lui. `apercu` : rendue en place, sans voile (catalogue).
 */
export function Confirmation(props: { demande: Omit<DemandeConfirmation, "id">; onRepondre: (oui: boolean) => void; apercu?: boolean }) {
  const { demande, onRepondre } = props;
  const idMessage = useId();
  const danger = !!demande.danger;
  const proprietes: ProprietesDialogue = {
    titre: demande.titre,
    etroit: true,
    alerte: true,
    className: "confirmation",
    decritPar: idMessage,
    onFermer: () => onRepondre(false),
    onValider: danger ? undefined : () => onRepondre(true),
    pied: (
      <>
        <Bouton data-focus-initial={danger || undefined} onClick={() => onRepondre(false)}>
          {demande.annuler ?? "Annuler"}
        </Bouton>
        <Bouton variante={danger ? "danger" : "primaire"} data-focus-initial={!danger || undefined} onClick={() => onRepondre(true)}>
          {demande.action}
        </Bouton>
      </>
    ),
    children: (
      <>
        <p id={idMessage} className="confirmation-message">
          {typo(demande.message)}
        </p>
        {demande.detail && <p className="confirmation-detail">{typo(demande.detail)}</p>}
      </>
    ),
  };
  return props.apercu ? <CadreDialogue {...proprietes} /> : <Dialogue {...proprietes} />;
}
