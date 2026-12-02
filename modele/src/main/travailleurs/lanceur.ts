/** Lance un processus de traitement isolé (utilityProcess d'Electron) ; ses sorties vont au journal. */
import { app, utilityProcess } from "electron";
import { journal } from "../journal";
import type { Lanceur } from "./pool";
import cheminTravailleur from "./travailleur?modulePath";

export const lanceurElectron: Lanceur = () => {
  const p = utilityProcess.fork(cheminTravailleur, [], { serviceName: `${app.getName()} — traitement`, stdio: "pipe" });
  const relayer = (flux: "sortie" | "erreurs") => (morceau: Buffer) => {
    for (const ligne of morceau.toString("utf8").split(/\r?\n/).filter((l) => l.trim())) journal.info(`[traitement ${flux}] ${ligne}`);
  };
  p.stdout?.on("data", relayer("sortie"));
  p.stderr?.on("data", relayer("erreurs"));
  return {
    envoyer: (message) => p.postMessage(message),
    surMessage: (fn) => p.on("message", fn),
    surSortie: (fn) => p.once("exit", fn),
    tuer: () => {
      try {
        if (p.pid) process.kill(p.pid, "SIGKILL");
        else p.kill();
      } catch {
        // déjà arrêté
      }
    },
  };
};
