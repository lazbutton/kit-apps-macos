/**
 * Lance un processus de traitement isolé (utilityProcess d'Electron) depuis le point d'entrée de l'app ;
 * ses sorties vont au journal.
 *
 *   import cheminTravailleur from "./travailleur?modulePath";   // src/app/main/travailleur.ts
 *   const pool = new PoolTravailleurs(creerLanceur(cheminTravailleur), sorties);
 */
import { app, utilityProcess } from "electron";
import { journal } from "@principal/journal";
import type { Lanceur } from "./pool";

export function creerLanceur(cheminModule: string): Lanceur {
  return () => {
    const p = utilityProcess.fork(cheminModule, [], { serviceName: `${app.getName()} — traitement`, stdio: "pipe" });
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
}
