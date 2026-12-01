"use strict";
// Pont minimal entre l'interface (isolée, sans Node) et le processus principal.
// Ajoutez ici une fonction par canal déclaré avec gerer() dans main.js.
const { contextBridge, ipcRenderer } = require("electron");

const appel = (canal, ...args) => ipcRenderer.invoke(canal, ...args);
const ecouter = (canal, fn) => {
  const h = (_e, donnee) => fn(donnee);
  ipcRenderer.on(canal, h);
  return () => ipcRenderer.removeListener(canal, h);
};

contextBridge.exposeInMainWorld("api", {
  reglages: { lire: () => appel("reglages:lire"), ecrire: (maj) => appel("reglages:ecrire", maj) },
  secret: { enregistrer: (s) => appel("secret:enregistrer", s), effacer: () => appel("secret:effacer") },
  exemple: { travailler: (d) => appel("exemple:travailler", d), surProgres: (fn) => ecouter("exemple:progres", fn) },
  ouvrirLien: (url) => appel("lien:ouvrir", url),
  choisir: (type) => appel("dialogue:choisir", type),
  surMenu: (fn) => ecouter("menu", fn),
});
