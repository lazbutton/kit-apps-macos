/**
 * Canaux IPC typés par le contrat (src/commun/contrat.ts).
 *  - gerer(canal, fn) : répond { ok: true, …résultat } ou { ok: false, erreur } (message en français) ;
 *  - emettre(canal, donnee) : envoie un événement à toutes les fenêtres ;
 *  - gererDe<Requetes…>() et emettreDe<Evenements…>() : les mêmes, typés sur le contrat d'une brique.
 * Seules les pages de l'app peuvent appeler un canal : l'origine de l'expéditeur doit être exactement celle de
 * l'interface (app://interface) ou, en développement, celle du serveur de dev.
 */
import path from "node:path";
import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from "electron";
import type { Evenements, FormeRequetes, Requetes } from "@commun/contrat";
import { origineAutorisee } from "./adresse-interface";
import { journal, messageErreur } from "./journal";

/** Inscrit le gestionnaire d'une requête ; TypeScript vérifie ses paramètres et son résultat. */
export type Gerer<R extends FormeRequetes<R>> = <K extends keyof R & string>(
  canal: K,
  fn: (evt: IpcMainInvokeEvent, ...args: Parameters<R[K]>) => ReturnType<R[K]> | Promise<ReturnType<R[K]>>,
) => void;

/** Envoie un événement à l'interface. */
export type Emettre<E> = <K extends keyof E & string>(canal: K, donnee: E[K]) => void;

function expediteurAutorise(evt: IpcMainInvokeEvent): boolean {
  // le serveur de dev n'est jamais accepté par l'app empaquetée
  return origineAutorisee(evt.senderFrame?.url ?? "", app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL);
}

export const gerer: Gerer<Requetes> = (canal, fn) => {
  ipcMain.handle(canal, async (evt, ...args) => {
    if (!expediteurAutorise(evt)) {
      journal.attention(`appel refusé (${canal}) depuis ${evt.senderFrame?.url}`);
      return { ok: false, erreur: "Origine non autorisée." };
    }
    try {
      const resultat = await (fn as (evt: IpcMainInvokeEvent, ...a: unknown[]) => unknown)(evt, ...args);
      return { ok: true, ...((resultat ?? {}) as object) };
    } catch (e) {
      journal.erreur(`canal ${canal}`, messageErreur(e));
      return { ok: false, erreur: messageErreur(e) };
    }
  });
};

export const emettre: Emettre<Evenements> = (canal, donnee) => {
  for (const f of BrowserWindow.getAllWindows()) {
    if (!f.isDestroyed() && !f.webContents.isDestroyed()) f.webContents.send(canal, donnee);
  }
};

/** gerer() typé sur le contrat d'une brique (qui ne figure dans le contrat complet qu'une fois branchée). */
export const gererDe = <R extends FormeRequetes<R>>(): Gerer<R> => gerer as unknown as Gerer<R>;

/** emettre() typé sur les événements d'une brique. */
export const emettreDe = <E>(): Emettre<E> => emettre as unknown as Emettre<E>;

// Validation des arguments reçus de l'interface (ne jamais leur faire confiance).
export function texte(v: unknown, nom: string, max = 4096): string {
  if (typeof v !== "string" || !v || v.length > max) throw new Error(`Paramètre invalide : ${nom}.`);
  return v;
}

export function textes(v: unknown, nom: string, max = 10_000): string[] {
  if (!Array.isArray(v) || v.length > max || !v.every((x) => typeof x === "string")) throw new Error(`Paramètre invalide : ${nom}.`);
  return v as string[];
}

export function cheminAbsolu(v: unknown, nom: string): string {
  const c = texte(v, nom);
  if (!path.isAbsolute(c)) throw new Error(`Chemin invalide : ${nom}.`);
  return path.normalize(c);
}
