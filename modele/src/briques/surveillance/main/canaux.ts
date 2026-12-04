/** Canaux de la brique dossier surveillé : état, démarrage (dossier + préréglage), arrêt. */
import { cheminAbsolu, gererDe, texte } from "@principal/ipc";
import type { RequetesSurveillance } from "../commun/contrat";
import type { Surveillance } from "./surveillance";

export function brancherCanauxSurveillance(
  surveillance: Surveillance,
  options: {
    /** Le préréglage existe-t-il ? (sinon : erreur « Préréglage introuvable »). */
    prereglageExiste: (id: string) => boolean;
  },
): void {
  const gerer = gererDe<RequetesSurveillance>();
  gerer("surveillance:etat", () => ({ etat: surveillance.etat() }));
  gerer("surveillance:demarrer", async (_e, dossier, prereglageId, opts) => {
    const id = texte(prereglageId, "préréglage");
    if (!options.prereglageExiste(id)) throw new Error("Préréglage introuvable.");
    const existants = opts?.existants === "traiter" ? "traiter" : "ignorer";
    return { etat: await surveillance.demarrer(cheminAbsolu(dossier, "dossier"), id, { existants }) };
  });
  gerer("surveillance:arreter", async () => ({ etat: await surveillance.arreter() }));
}
