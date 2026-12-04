/**
 * Diagnostic (menu Aide › Copier le diagnostic) : tout ce qu'il faut pour comprendre un problème, sans
 * secret ni contenu de fichier — versions, système, réglages, état de l'app (fourni par l'app), fin du
 * journal.
 */
import fs from "node:fs";
import os from "node:os";
import { app } from "electron";
import { cheminJournal } from "./journal";
import type { MagasinReglages } from "./reglages";

export function texteDiagnostic(reglages: MagasinReglages, etatApp?: () => string): string {
  let finJournal = "";
  const j = cheminJournal();
  if (j) {
    try {
      finJournal = fs.readFileSync(j, "utf8").split("\n").slice(-60).join("\n");
    } catch {
      finJournal = "(journal illisible)";
    }
  }
  let etat = "";
  try {
    etat = etatApp?.() ?? "";
  } catch (e) {
    etat = `(état de l'app illisible : ${e instanceof Error ? e.message : String(e)})`;
  }

  return [
    `${app.getName()} ${app.getVersion()} — diagnostic du ${new Date().toLocaleString("fr-FR")}`,
    "",
    `Electron ${process.versions.electron} · Chrome ${process.versions.chrome} · Node ${process.versions.node}`,
    `macOS ${process.getSystemVersion()} · ${os.arch()} · ${os.cpus().length} cœurs · ${Math.round(os.totalmem() / 1e9)} Go de mémoire`,
    `Empaquetée : ${app.isPackaged ? "oui" : "non"} · données : ${app.getPath("userData")}`,
    ...(etat ? ["", etat] : []),
    "",
    "Réglages",
    JSON.stringify(reglages.lire(), null, 2),
    "",
    "Fin du journal",
    finJournal,
  ].join("\n");
}
