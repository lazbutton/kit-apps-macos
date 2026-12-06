/**
 * Barre de menus en français : les menus du cœur (app, Fichier, Édition, Présentation, Fenêtre, Aide) et
 * ceux que l'app déclare (CrochetsApp.menus), décrits une seule fois par modeleMenus() (modele-menus.ts) et
 * traduits ici pour Electron. Les actions sont transmises à l'interface (événement « menu ») : le cœur
 * traite les siennes, l'app les autres (moduleApp.surAction). La même liste, aplatie, nourrit la palette de
 * commandes (⌘K) par le canal app:commandes ; un raccourci donné deux fois est signalé au journal.
 */
import { app, Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { CommandeMenu } from "@commun/contrat";
import type { MenusApp } from "./hote";
import { emettre } from "./ipc";
import { cheminJournal, journal } from "./journal";
import { commandesDe, conflitsRaccourcis, modeleMenus, type ElementBarreMenus, type OperationMenu } from "./modele-menus";

/** Ce que fait le principal lui-même : ces commandes servent aussi quand l'interface ne répond plus. */
const OPERATIONS: Record<OperationMenu, () => void> = {
  journal: () => {
    const j = cheminJournal();
    if (j) shell.showItemInFolder(j);
  },
  donnees: () => void shell.openPath(app.getPath("userData")),
};

let commandes: CommandeMenu[] = [];

/** Les commandes de la barre de menus installée, pour la palette (canal app:commandes). */
export const commandesMenus = (): CommandeMenu[] => commandes;

/** Exécute une opération du principal demandée par la palette (canal app:commande), comme son menu. */
export function executerOperation(nom: string): void {
  if (!Object.hasOwn(OPERATIONS, nom)) throw new Error(`Commande inconnue : « ${nom} ».`);
  OPERATIONS[nom as OperationMenu]();
}

export function installerMenus(options: { dev: boolean; app?: MenusApp }): void {
  const menus = modeleMenus({ nom: app.getName(), dev: options.dev, app: options.app });
  for (const c of conflitsRaccourcis(menus)) {
    journal.attention(`raccourci ${c.raccourci} donné à plusieurs commandes (${c.libelles.join(", ")}) : seule la première répond`);
  }
  const traduire = (e: ElementBarreMenus): MenuItemConstructorOptions => {
    if (e === "-") return { type: "separator" };
    if ("role" in e) return { role: e.role, label: e.libelle, accelerator: e.raccourci };
    if ("principal" in e) return { label: e.libelle, accelerator: e.raccourci, click: OPERATIONS[e.principal] };
    const action = e.action;
    return { label: e.libelle, accelerator: e.raccourci, click: () => emettre("menu", action) };
  };
  const modele: MenuItemConstructorOptions[] = menus.map((m) =>
    m.role === "windowMenu" ? { role: "windowMenu", label: m.titre } : { label: m.titre, role: m.role, submenu: m.elements.map(traduire) },
  );
  Menu.setApplicationMenu(Menu.buildFromTemplate(modele));
  commandes = commandesDe(menus);
}
