/**
 * Barre de menus en français : les menus du cœur (app, Fichier, Édition, Présentation, Fenêtre, Aide) et
 * ceux que l'app déclare (CrochetsApp.menus). Les actions sont transmises à l'interface (événement
 * « menu ») : le cœur traite les siennes, l'app les autres (moduleApp.surAction).
 */
import { app, Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { EntreeMenu, MenusApp } from "./hote";
import { emettre } from "./ipc";
import { cheminJournal } from "./journal";

export function installerMenus(options: { dev: boolean; app?: MenusApp }): void {
  const nom = app.getName();
  const m = options.app ?? {};
  const action = (a: string) => () => emettre("menu", a);
  const sep: MenuItemConstructorOptions = { type: "separator" };
  const convertir = (entrees: EntreeMenu[] = []): MenuItemConstructorOptions[] =>
    entrees.map((e) => (e === "-" ? sep : { label: e.libelle, accelerator: e.raccourci, click: action(e.action) }));
  const avecSeparateur = (entrees: MenuItemConstructorOptions[]) => (entrees.length ? [...entrees, sep] : []);

  const panneaux: MenuItemConstructorOptions[] = [
    ...(m.panneaux?.barre ? [{ label: "Barre latérale", accelerator: "Cmd+Ctrl+S", click: action("barre-laterale") }] : []),
    ...(m.panneaux?.inspecteur ? [{ label: "Inspecteur", accelerator: "CmdOrCtrl+I", click: action("inspecteur") }] : []),
  ];

  const modele: MenuItemConstructorOptions[] = [
    {
      label: nom,
      submenu: [
        { role: "about", label: `À propos de ${nom}` },
        sep,
        { label: "Réglages…", accelerator: "CmdOrCtrl+,", click: action("reglages") },
        sep,
        { role: "hide", label: `Masquer ${nom}` },
        { role: "hideOthers", label: "Masquer les autres" },
        { role: "unhide", label: "Tout afficher" },
        sep,
        { role: "quit", label: `Quitter ${nom}` },
      ],
    },
    {
      label: "Fichier",
      submenu: [...avecSeparateur(convertir(m.fichier)), { role: "close", label: "Fermer la fenêtre" }],
    },
    {
      label: "Édition",
      submenu: [
        { role: "undo", label: "Annuler" },
        { role: "redo", label: "Rétablir" },
        sep,
        { role: "cut", label: "Couper" },
        { role: "copy", label: "Copier" },
        { role: "paste", label: "Coller" },
        { role: "selectAll", label: "Tout sélectionner" },
      ],
    },
    ...(m.menus ?? []).map((menu) => ({ label: menu.titre, submenu: convertir(menu.elements) })),
    {
      label: "Présentation",
      submenu: [
        ...avecSeparateur(convertir(m.presentation)),
        ...avecSeparateur(panneaux),
        ...(options.dev ? [{ label: "Catalogue des composants et des briques", accelerator: "CmdOrCtrl+Shift+K", click: action("catalogue") }, sep] : []),
        { role: "reload", label: "Recharger l'interface", accelerator: "CmdOrCtrl+Alt+R" },
        { role: "toggleDevTools", label: "Outils de développement", accelerator: "CmdOrCtrl+Alt+I" },
        sep,
        { role: "togglefullscreen", label: "Plein écran" },
      ],
    },
    { role: "windowMenu", label: "Fenêtre" },
    {
      role: "help",
      label: "Aide",
      submenu: [
        {
          label: "Afficher le journal",
          click: () => {
            const j = cheminJournal();
            if (j) shell.showItemInFolder(j);
          },
        },
        { label: "Ouvrir le dossier des données", click: () => void shell.openPath(app.getPath("userData")) },
        sep,
        { label: "Copier le diagnostic", click: action("diagnostic") },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(modele));
}
