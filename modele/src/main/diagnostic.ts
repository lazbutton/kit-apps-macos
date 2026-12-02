/**
 * Diagnostic (menu Aide › Copier le diagnostic) : tout ce qu'il faut pour comprendre un problème, sans
 * secret ni contenu de fichier — versions, système, réglages, outils externes, état de la file et de la
 * surveillance, fin du journal.
 */
import fs from "node:fs";
import os from "node:os";
import { app } from "electron";
import { LIBELLES_ETATS, type EtatTravail } from "@commun/types";
import { etatBinaires } from "./binaires";
import { cheminJournal } from "./journal";
import type { Services } from "./services";

export function texteDiagnostic(s: Services): string {
  const travaux = s.file.lister();
  const compte = (etat: EtatTravail) => travaux.filter((t) => t.etat === etat).length;
  const etats = (Object.keys(LIBELLES_ETATS) as EtatTravail[]).map((e) => `${LIBELLES_ETATS[e]} ${compte(e)}`).join(", ");
  const surveillance = s.surveillance.etat();
  const outils = etatBinaires(s.reglages.lire().binaires)
    .map((b) => `  ${b.libelle} : ${b.chemin ? `${b.chemin} (${b.origine})` : `introuvable — ${b.erreur}`}`)
    .join("\n");
  let finJournal = "";
  const j = cheminJournal();
  if (j) {
    try {
      finJournal = fs.readFileSync(j, "utf8").split("\n").slice(-60).join("\n");
    } catch {
      finJournal = "(journal illisible)";
    }
  }
  const erreurs = travaux
    .filter((t) => t.etat === "erreur")
    .slice(-10)
    .map((t) => `  ${t.nom} [${t.codeErreur}] ${t.erreur}`)
    .join("\n");

  return [
    `${app.getName()} ${app.getVersion()} — diagnostic du ${new Date().toLocaleString("fr-FR")}`,
    "",
    `Electron ${process.versions.electron} · Chrome ${process.versions.chrome} · Node ${process.versions.node}`,
    `macOS ${process.getSystemVersion()} · ${os.arch()} · ${os.cpus().length} cœurs · ${Math.round(os.totalmem() / 1e9)} Go de mémoire`,
    `Empaquetée : ${app.isPackaged ? "oui" : "non"} · données : ${app.getPath("userData")}`,
    "",
    "Outils externes",
    outils,
    "",
    `File : ${etats}${s.file.estEnPause() ? " (en pause)" : ""} · processus de traitement : ${s.pool?.taille() ?? "aucun (traitement dans le principal)"}`,
    `Gardien des outils : ${s.gardien?.pid() ? `actif (processus ${s.gardien.pid()})` : "inactif"}`,
    erreurs ? `Dernières erreurs\n${erreurs}` : "Aucune erreur dans la file.",
    "",
    `Surveillance : ${surveillance.active ? `${surveillance.dossier} (${surveillance.mode}, ${surveillance.traites} fichier(s))${surveillance.erreur ? ` — ${surveillance.erreur}` : ""}` : "inactive"}`,
    "",
    "Réglages",
    JSON.stringify(s.reglages.lire(), null, 2),
    "",
    "Fin du journal",
    finJournal,
  ].join("\n");
}
