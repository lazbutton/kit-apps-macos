/** Canaux de la brique écoute : la forme d'onde d'un fichier que l'app connaît. */
import { cheminAbsolu, gererDe } from "@principal/ipc";
import type { RequetesEcoute } from "../commun/contrat";
import type { Ecoute } from "./ecoute";

export interface OptionsCanauxEcoute {
  /** L'interface peut-elle demander ce fichier ? Seulement ceux que l'app a trouvés ou que l'utilisateur a choisis. */
  connu: (chemin: string) => boolean;
}

export function brancherCanauxEcoute(ecoute: Ecoute, o: OptionsCanauxEcoute): void {
  const gerer = gererDe<RequetesEcoute>();
  gerer("ecoute:forme", async (_e, chemin) => {
    const c = cheminAbsolu(chemin, "fichier");
    if (!o.connu(c)) throw new Error("Fichier inconnu : actualisez la liste.");
    return { forme: await ecoute.forme(c) };
  });
}
