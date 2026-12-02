/**
 * Implémentation des requêtes du contrat (src/commun/contrat.ts). Une ligne gerer() par canal ;
 * TypeScript vérifie les paramètres et le résultat de chacun.
 */
import fs from "node:fs";
import os from "node:os";
import { app, BrowserWindow, clipboard, dialog, shell } from "electron";
import type { Prereglage } from "@commun/prereglage";
import { DESCRIPTION_ENTREES, EXTENSIONS } from "@commun/traitement";
import { etatBinaires } from "./binaires";
import { texteDiagnostic } from "./diagnostic";
import { cheminAbsolu, gerer, texte, textes } from "./ipc";
import { cheminJournal } from "./journal";
import type { Secrets } from "./secrets";
import type { Services } from "./services";
import { menuContextuel } from "./systeme";

export interface ContexteCanaux {
  services: Services;
  secrets: Secrets;
  fenetre: () => BrowserWindow | null;
  /** L'interface est prête : le principal lui transmet les fichiers ouverts entre-temps. */
  surPret: () => void;
  demo: boolean;
}

export function enregistrerCanaux(c: ContexteCanaux): void {
  const { services: s, secrets } = c;

  /** Un chemin que l'app connaît (entrée ou sortie d'un travail) : on refuse les autres. */
  const cheminConnu = (chemin: string) =>
    s.file.lister().some((t) => t.entree === chemin || t.sorties.includes(chemin)) ||
    s.surveillance.etat().dossier === chemin;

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
      extensions: EXTENSIONS,
      descriptionEntrees: DESCRIPTION_ENTREES,
    },
  }));
  gerer("app:pret", () => c.surPret());
  gerer("app:diagnostic", () => ({ texte: texteDiagnostic(s) }));

  // ---------------------------------------------------------------- réglages et secrets
  gerer("reglages:lire", async () => ({ reglages: s.reglages.lire(), secrets: await secrets.etats() }));
  gerer("reglages:ecrire", (_e, maj) => {
    if (typeof maj !== "object" || maj === null) throw new Error("Paramètre invalide : réglages.");
    return { reglages: s.reglages.ecrire(maj) };
  });
  gerer("secret:enregistrer", async (_e, nom, valeur) => {
    await secrets.enregistrer(texte(nom, "nom"), texte(valeur, "valeur", 10_000));
    return { secrets: await secrets.etats() };
  });
  gerer("secret:effacer", async (_e, nom) => {
    secrets.effacer(texte(nom, "nom"));
    return { secrets: await secrets.etats() };
  });
  gerer("binaires:etat", () => ({ binaires: etatBinaires(s.reglages.lire().binaires) }));

  // ---------------------------------------------------------------- préréglages
  gerer("prereglages:lister", () => ({ prereglages: s.prereglages.lister() }));
  gerer("prereglages:enregistrer", (_e, p: Prereglage) => ({ prereglage: s.prereglages.enregistrer(p) }));
  gerer("prereglages:dupliquer", (_e, id) => ({ prereglage: s.prereglages.dupliquer(texte(id, "id")) }));
  gerer("prereglages:supprimer", (_e, id) => {
    s.prereglages.supprimer(texte(id, "id"));
    const surv = s.surveillance.etat();
    if (surv.active && surv.prereglageId === id) s.surveillance.changerPrereglage(s.prereglages.lireOuPremier(null).id);
  });

  // ---------------------------------------------------------------- travaux
  gerer("travaux:lister", () => ({ travaux: s.file.lister(), etat: s.file.etat() }));
  gerer("travaux:ajouter", (_e, chemins, prereglageId) =>
    s.ajouterFichiers(textes(chemins, "chemins"), texte(prereglageId, "préréglage"), "manuel"),
  );
  gerer("travaux:annuler", (_e, id) => {
    s.file.annuler(texte(id, "id"));
  });
  gerer("travaux:annulerTout", () => {
    s.file.annulerTout();
  });
  gerer("travaux:relancer", (_e, id, prereglageId) => {
    const p = prereglageId ? s.prereglages.lire(texte(prereglageId, "préréglage")) : undefined;
    if (prereglageId && !p) throw new Error("Préréglage introuvable.");
    s.file.relancer(texte(id, "id"), p && { id: p.id, nom: p.nom });
  });
  gerer("travaux:relancerEchecs", () => ({ nombre: s.file.relancerEchecs() }));
  gerer("travaux:prioriser", (_e, ids) => {
    s.file.prioriser(textes(ids, "ids"));
  });
  gerer("travaux:retirer", (_e, ids) => {
    s.file.retirer(textes(ids, "ids"));
  });
  gerer("travaux:nettoyer", () => {
    s.file.nettoyer();
  });
  gerer("file:pause", (_e, pause) => {
    s.file.mettreEnPause(pause === true);
    return { etat: s.file.etat() };
  });

  // ---------------------------------------------------------------- surveillance
  gerer("surveillance:etat", () => ({ etat: s.surveillance.etat() }));
  gerer("surveillance:demarrer", async (_e, dossier, prereglageId, options) => {
    const p = s.prereglages.lire(texte(prereglageId, "préréglage"));
    if (!p) throw new Error("Préréglage introuvable.");
    const existants = options?.existants === "traiter" ? "traiter" : "ignorer";
    return { etat: await s.surveillance.demarrer(cheminAbsolu(dossier, "dossier"), p.id, { existants }) };
  });
  gerer("surveillance:arreter", async () => ({ etat: await s.surveillance.arreter() }));

  // ---------------------------------------------------------------- système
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
  gerer("systeme:montrer", (_e, chemin) => {
    const p = cheminAbsolu(chemin, "chemin");
    if (!cheminConnu(p)) throw new Error("Chemin inconnu de l'app.");
    if (!fs.existsSync(p)) throw new Error("Ce fichier n'existe plus.");
    shell.showItemInFolder(p);
  });
  gerer("systeme:apercu", (_e, chemin) => {
    const p = cheminAbsolu(chemin, "chemin");
    if (!cheminConnu(p) || !fs.existsSync(p)) throw new Error("Ce fichier n'existe plus.");
    c.fenetre()?.previewFile(p);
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
