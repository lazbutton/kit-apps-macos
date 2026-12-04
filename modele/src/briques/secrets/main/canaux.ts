/** Canaux de la brique secrets : lecture des états (masqués), enregistrement, effacement. */
import { gererDe, texte } from "@principal/ipc";
import type { RequetesSecrets } from "../commun/contrat";
import type { Secrets } from "./secrets";

export function brancherCanauxSecrets(secrets: Secrets): void {
  const gerer = gererDe<RequetesSecrets>();
  gerer("secrets:lire", async () => ({ secrets: await secrets.etats() }));
  gerer("secret:enregistrer", async (_e, nom, valeur) => {
    await secrets.enregistrer(texte(nom, "nom"), texte(valeur, "valeur", 10_000));
    return { secrets: await secrets.etats() };
  });
  gerer("secret:effacer", async (_e, nom) => {
    secrets.effacer(texte(nom, "nom"));
    return { secrets: await secrets.etats() };
  });
}
