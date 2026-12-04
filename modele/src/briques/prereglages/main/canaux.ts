/** Canaux de la brique préréglages : liste, enregistrement, duplication, suppression ; liste publiée à chaque changement. */
import { emettreDe, gererDe, texte } from "@principal/ipc";
import type { EvenementsPrereglages, RequetesPrereglages } from "../commun/contrat";
import type { Prereglages } from "./prereglages";

export function brancherCanauxPrereglages<P extends object>(prereglages: Prereglages<P>, options: { surSuppression?: (id: string) => void } = {}): void {
  const gerer = gererDe<RequetesPrereglages>();
  const emettre = emettreDe<EvenementsPrereglages>();
  prereglages.surChangement((liste) => emettre("prereglages:maj", liste));
  gerer("prereglages:lister", () => ({ prereglages: prereglages.lister() }));
  gerer("prereglages:enregistrer", (_e, p) => ({ prereglage: prereglages.enregistrer(p) }));
  gerer("prereglages:dupliquer", (_e, id) => ({ prereglage: prereglages.dupliquer(texte(id, "id")) }));
  gerer("prereglages:supprimer", (_e, id) => {
    prereglages.supprimer(texte(id, "id"));
    options.surSuppression?.(id);
  });
}
