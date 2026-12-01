/**
 * Pont entre l'interface (isolée, sans Node) et le processus principal. Il n'expose que window.api :
 * appeler() pour les requêtes du contrat, ecouter() pour ses événements, cheminDe() pour les fichiers
 * déposés. Les canaux hors contrat sont refusés. Rien à modifier ici pour ajouter un canal.
 */
import { contextBridge, ipcRenderer, webUtils } from "electron";
import { EVENEMENTS, REQUETES, type Api, type CanalEvenement, type CanalRequete } from "../commun/contrat";

const api: Api = {
  appeler: ((canal: CanalRequete, ...args: unknown[]) => {
    if (!Object.hasOwn(REQUETES, canal)) return Promise.resolve({ ok: false, erreur: `Canal inconnu : ${canal}` });
    return ipcRenderer.invoke(canal, ...args);
  }) as Api["appeler"],
  ecouter: ((canal: CanalEvenement, fn: (donnee: unknown) => void) => {
    if (!Object.hasOwn(EVENEMENTS, canal)) throw new Error(`Événement inconnu : ${canal}`);
    const relais = (_e: Electron.IpcRendererEvent, donnee: unknown) => fn(donnee);
    ipcRenderer.on(canal, relais);
    return () => {
      ipcRenderer.removeListener(canal, relais);
    };
  }) as Api["ecouter"],
  cheminDe: (fichier) => webUtils.getPathForFile(fichier),
};

contextBridge.exposeInMainWorld("api", api);
