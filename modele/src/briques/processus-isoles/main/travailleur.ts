/**
 * À appeler depuis le point d'entrée d'un processus de traitement isolé, fourni par l'app (par exemple
 * src/app/main/travailleur.ts, construit à part grâce à l'import « ?modulePath ») :
 *
 *   import { executerDansCeProcessus } from "@briques/processus-isoles/main/travailleur";
 *   import { traiterIsole } from "./traitement";
 *   executerDansCeProcessus(traiterIsole);
 *
 * Le processus reçoit ses travaux du principal, lui rend compte, et s'arrête de lui-même (avec les outils
 * qu'il a lancés) si l'app disparaît sans l'arrêter.
 */
import { observerProcessus, tuerGroupe } from "@briques/outils-externes/main/processus";
import { demarrerTravailleur } from "./coeur";
import type { TraitementIsole } from "./environnement";
import type { DepuisTravailleur, VersTravailleur } from "./protocole";

export function executerDansCeProcessus<D>(traiter: TraitementIsole<D>): void {
  const port = process.parentPort;
  demarrerTravailleur(
    {
      envoyer: (message: DepuisTravailleur) => port.postMessage(message),
      recevoir: (fn: (message: VersTravailleur) => void) => port.on("message", (e) => fn(e.data as VersTravailleur)),
    },
    traiter as TraitementIsole,
    { suivreProcessus: true },
  );

  // L'app a disparu sans arrêter ce processus (sortie forcée) : il s'arrête aussi, avec les outils qu'il a
  // lancés, au lieu de continuer seul. Ses temporaires, notés par l'app, seront supprimés au prochain lancement.
  const outils = new Set<number>();
  observerProcessus((evenement, pid) => {
    if (evenement === "lance") outils.add(pid);
    else if (evenement === "fini") outils.delete(pid);
  });
  const parent = process.ppid;
  setInterval(() => {
    if (process.ppid === parent) return;
    for (const pid of outils) tuerGroupe(pid, "SIGKILL");
    process.exit(0);
  }, 1000).unref();
}
