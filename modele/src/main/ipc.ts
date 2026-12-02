/**
 * Canaux IPC typés par le contrat (src/commun/contrat.ts).
 *  - gerer(canal, fn) : répond { ok: true, …résultat } ou { ok: false, erreur } (message en français) ;
 *  - emettre(canal, donnee) : envoie un événement à toutes les fenêtres.
 * Seules les pages de l'app peuvent appeler un canal (l'expéditeur est vérifié).
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from "electron";
import type { CanalEvenement, CanalRequete, Evenements, Requetes } from "@commun/contrat";
import type { Travail } from "@commun/types";
import { journal, messageErreur } from "./journal";

type Gestionnaire<K extends CanalRequete> = (
  evt: IpcMainInvokeEvent,
  ...args: Parameters<Requetes[K]>
) => ReturnType<Requetes[K]> | Promise<ReturnType<Requetes[K]>>;

const racineInterface = pathToFileURL(path.join(__dirname, "../renderer")).href;

function expediteurAutorise(evt: IpcMainInvokeEvent): boolean {
  const url = evt.senderFrame?.url ?? "";
  const dev = process.env.ELECTRON_RENDERER_URL;
  return (dev !== undefined && url.startsWith(dev)) || url.startsWith(racineInterface);
}

export function gerer<K extends CanalRequete>(canal: K, fn: Gestionnaire<K>): void {
  ipcMain.handle(canal, async (evt, ...args) => {
    if (!expediteurAutorise(evt)) {
      journal.attention(`appel refusé (${canal}) depuis ${evt.senderFrame?.url}`);
      return { ok: false, erreur: "Origine non autorisée." };
    }
    try {
      const resultat = await fn(evt, ...(args as Parameters<Requetes[K]>));
      return { ok: true, ...((resultat ?? {}) as object) };
    } catch (e) {
      journal.erreur(`canal ${canal}`, messageErreur(e));
      return { ok: false, erreur: messageErreur(e) };
    }
  });
}

export function emettre<K extends CanalEvenement>(canal: K, donnee: Evenements[K]): void {
  if (canal === "travaux:retires" || canal === "lot:termine") envoyerTravaux();
  for (const f of BrowserWindow.getAllWindows()) {
    if (!f.isDestroyed() && !f.webContents.isDestroyed()) f.webContents.send(canal, donnee);
  }
}

// Mises à jour de travaux regroupées : un seul message toutes les 50 ms, même pour des milliers de fichiers.
const travauxModifies = new Map<string, Travail>();
let minuterieTravaux: NodeJS.Timeout | undefined;

function envoyerTravaux(): void {
  clearTimeout(minuterieTravaux);
  minuterieTravaux = undefined;
  if (!travauxModifies.size) return;
  const lot = [...travauxModifies.values()];
  travauxModifies.clear();
  emettre("travaux:maj", lot);
}

export function emettreTravail(t: Travail): void {
  travauxModifies.set(t.id, t);
  minuterieTravaux ??= setTimeout(envoyerTravaux, 50);
}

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
