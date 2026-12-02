/**
 * Point d'entrée d'un processus de traitement isolé (utilityProcess d'Electron, construit à part par
 * electron-vite grâce à l'import « ?modulePath » de lanceur.ts). Il exécute le traitement de l'app.
 */
import { observerProcessus, tuerGroupe } from "../processus";
import { traiter } from "../traitement";
import { demarrerTravailleur } from "./coeur";
import type { DepuisTravailleur, VersTravailleur } from "./protocole";

const port = process.parentPort;

demarrerTravailleur(
  {
    envoyer: (message: DepuisTravailleur) => port.postMessage(message),
    recevoir: (fn: (message: VersTravailleur) => void) => port.on("message", (e) => fn(e.data as VersTravailleur)),
  },
  traiter,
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
