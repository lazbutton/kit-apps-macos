/**
 * Canaux de la brique file de travaux, et ses envois vers l'interface.
 *
 *   const envois = envoisTravaux();                        // à passer à la file (surMaj, surRetrait…)
 *   const file = new FileTravaux({ …, ...envois });
 *   brancherCanauxTravaux(file, { ajouter, prereglage });
 */
import type { Refus } from "@briques/fichiers/commun/types";
import { emettreDe, gererDe, texte, textes } from "@principal/ipc";
import type { EvenementsTravaux, RequetesTravaux } from "../commun/contrat";
import type { BilanLot, EtatFile, Travail } from "../commun/types";
import type { FileTravaux } from "./travaux";

/**
 * Envois de la file vers l'interface. Les mises à jour sont regroupées (un message toutes les 50 ms, même
 * pour des milliers de fichiers) ; un retrait ou une fin de lot part après les mises à jour en attente,
 * pour que l'interface ne fasse jamais réapparaître un travail retiré.
 */
export function envoisTravaux() {
  const emettre = emettreDe<EvenementsTravaux>();
  const modifies = new Map<string, Travail>();
  let minuterie: NodeJS.Timeout | undefined;
  const vider = () => {
    clearTimeout(minuterie);
    minuterie = undefined;
    if (!modifies.size) return;
    const lot = [...modifies.values()];
    modifies.clear();
    emettre("travaux:maj", lot);
  };
  return {
    surMaj: (t: Travail) => {
      modifies.set(t.id, t);
      minuterie ??= setTimeout(vider, 50);
    },
    surRetrait: (ids: string[]) => {
      vider();
      emettre("travaux:retires", ids);
    },
    surEtat: (etat: EtatFile) => emettre("file:etat", etat),
    surFinDeLot: (bilan: BilanLot) => {
      vider();
      emettre("lot:termine", bilan);
    },
  };
}

export function brancherCanauxTravaux(
  file: FileTravaux,
  options: {
    /** Ajout de fichiers ou de dossiers : l'app les parcourt, les filtre et les confie à la file. */
    ajouter: (chemins: string[], prereglageId: string) => Promise<{ ajoutes: string[]; refus: Refus[] }>;
    /** Préréglage par son id (pour relancer avec un autre) ; undefined s'il n'existe pas. */
    prereglage: (id: string) => { id: string; nom: string } | undefined;
  },
): void {
  const gerer = gererDe<RequetesTravaux>();
  gerer("travaux:lister", () => ({ travaux: file.lister(), etat: file.etat() }));
  gerer("travaux:ajouter", (_e, chemins, prereglageId) => options.ajouter(textes(chemins, "chemins"), texte(prereglageId, "préréglage")));
  gerer("travaux:annuler", (_e, id) => {
    file.annuler(texte(id, "id"));
  });
  gerer("travaux:annulerTout", () => {
    file.annulerTout();
  });
  gerer("travaux:relancer", (_e, id, prereglageId) => {
    const p = prereglageId ? options.prereglage(texte(prereglageId, "préréglage")) : undefined;
    if (prereglageId && !p) throw new Error("Préréglage introuvable.");
    file.relancer(texte(id, "id"), p);
  });
  gerer("travaux:relancerEchecs", () => ({ nombre: file.relancerEchecs() }));
  gerer("travaux:prioriser", (_e, ids) => {
    file.prioriser(textes(ids, "ids"));
  });
  gerer("travaux:retirer", (_e, ids) => {
    file.retirer(textes(ids, "ids"));
  });
  gerer("travaux:nettoyer", () => {
    file.nettoyer();
  });
  gerer("file:pause", (_e, pause) => {
    file.mettreEnPause(pause === true);
    return { etat: file.etat() };
  });
}
