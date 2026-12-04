/**
 * Requêtes du cœur (RequetesCoeur de src/commun/contrat.ts) : informations, réglages, dialogues natifs,
 * Finder, presse-papiers, liens, menu contextuel, journal. Les briques et l'app inscrivent les leurs.
 */
import fs from "node:fs";
import os from "node:os";
import { app, BrowserWindow, clipboard, dialog, shell } from "electron";
import { cheminAbsolu, gerer, texte } from "./ipc";
import { cheminJournal } from "./journal";
import type { MagasinReglages } from "./reglages";
import { menuContextuel } from "./systeme";

export interface ContexteCanauxCoeur {
  reglages: MagasinReglages;
  fenetre: () => BrowserWindow | null;
  demo: boolean;
  /** L'interface est prête : le principal lui transmet les fichiers ouverts entre-temps. */
  surPret: () => void;
  diagnostic: () => string;
  /** Ce chemin peut-il être montré (Finder, coup d'œil) ? */
  cheminConnu: (chemin: string) => boolean;
}

export function brancherCanauxCoeur(c: ContexteCanauxCoeur): void {
  gerer("app:infos", () => ({
    infos: {
      nom: app.getName(),
      version: app.getVersion(),
      electron: process.versions.electron,
      dev: !app.isPackaged,
      demo: c.demo,
      donnees: app.getPath("userData"),
      journal: cheminJournal() ?? "",
      dossierPerso: os.homedir(),
    },
  }));
  gerer("app:pret", () => c.surPret());
  gerer("app:diagnostic", () => ({ texte: c.diagnostic() }));

  gerer("reglages:lire", () => ({ reglages: c.reglages.lire() }));
  gerer("reglages:ecrire", (_e, maj) => {
    if (typeof maj !== "object" || maj === null) throw new Error("Paramètre invalide : réglages.");
    return { reglages: c.reglages.ecrire(maj) };
  });

  gerer("dialogue:choisir", async (_e, options) => {
    const f = c.fenetre();
    const proprietes: Electron.OpenDialogOptions["properties"] =
      options?.nature === "dossier"
        ? ["openDirectory", "createDirectory"]
        : options?.nature === "fichier"
          ? ["openFile", "treatPackageAsDirectory"]
          : ["openFile", "openDirectory", "multiSelections"];
    const res = f
      ? await dialog.showOpenDialog(f, { properties: proprietes, title: options?.titre })
      : await dialog.showOpenDialog({ properties: proprietes, title: options?.titre });
    return { chemins: res.canceled ? [] : res.filePaths };
  });

  const cheminMontrable = (chemin: unknown) => {
    const p = cheminAbsolu(chemin, "chemin");
    if (!c.cheminConnu(p)) throw new Error("Chemin inconnu de l'app.");
    if (!fs.existsSync(p)) throw new Error("Ce fichier n'existe plus.");
    return p;
  };
  gerer("systeme:montrer", (_e, chemin) => {
    shell.showItemInFolder(cheminMontrable(chemin));
  });
  gerer("systeme:apercu", (_e, chemin) => {
    c.fenetre()?.previewFile(cheminMontrable(chemin));
  });
  gerer("systeme:copier", (_e, valeur) => {
    clipboard.writeText(texte(valeur, "texte", 1_000_000));
  });
  gerer("systeme:lien", (_e, url) => {
    const u = texte(url, "url");
    if (!/^https:\/\//.test(u)) throw new Error("Seuls les liens https s'ouvrent.");
    void shell.openExternal(u);
  });
  gerer("systeme:menu", async (_e, elements) => {
    if (!Array.isArray(elements)) throw new Error("Paramètre invalide : menu.");
    return { choix: await menuContextuel(elements, c.fenetre()) };
  });
  gerer("journal:montrer", () => {
    const j = cheminJournal();
    if (j) shell.showItemInFolder(j);
  });
}
