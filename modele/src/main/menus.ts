/** Barre de menus en français. Les actions propres à l'interface lui sont transmises (événement « menu »). */
import { app, Menu, shell, type MenuItemConstructorOptions } from "electron";
import type { ActionMenu } from "@commun/types";
import { emettre } from "./ipc";
import { cheminJournal } from "./journal";

export function installerMenus(options: { dev: boolean }): void {
  const nom = app.getName();
  const action = (a: ActionMenu) => () => emettre("menu", a);
  const sep: MenuItemConstructorOptions = { type: "separator" };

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
      submenu: [
        { label: "Ajouter des fichiers…", accelerator: "CmdOrCtrl+O", click: action("ajouter") },
        { label: "Surveiller un dossier…", accelerator: "CmdOrCtrl+Shift+O", click: action("surveiller") },
        sep,
        { label: "Nouveau préréglage", accelerator: "CmdOrCtrl+N", click: action("nouveau-prereglage") },
        sep,
        { role: "close", label: "Fermer la fenêtre" },
      ],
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
    {
      label: "Traitement",
      submenu: [
        { label: "Mettre en pause ou reprendre", accelerator: "CmdOrCtrl+P", click: action("pause") },
        { label: "Relancer les échecs", accelerator: "CmdOrCtrl+Shift+R", click: action("relancer-echecs") },
        { label: "Afficher les fichiers produits", accelerator: "CmdOrCtrl+Shift+F", click: action("sorties") },
        sep,
        { label: "Tout annuler", accelerator: "CmdOrCtrl+.", click: action("annuler-tout") },
        { label: "Retirer les travaux terminés", accelerator: "CmdOrCtrl+K", click: action("nettoyer") },
      ],
    },
    {
      label: "Présentation",
      submenu: [
        { label: "Tous les travaux", accelerator: "CmdOrCtrl+1", click: action("filtre:tous") },
        { label: "En cours et en attente", accelerator: "CmdOrCtrl+2", click: action("filtre:actifs") },
        { label: "Prêts", accelerator: "CmdOrCtrl+3", click: action("filtre:ok") },
        { label: "À vérifier", accelerator: "CmdOrCtrl+4", click: action("filtre:attention") },
        { label: "Erreurs", accelerator: "CmdOrCtrl+5", click: action("filtre:erreur") },
        sep,
        { label: "Barre latérale", accelerator: "Cmd+Ctrl+S", click: action("barre-laterale") },
        { label: "Inspecteur", accelerator: "CmdOrCtrl+I", click: action("inspecteur") },
        ...(options.dev
          ? ([sep, { label: "Catalogue des composants", accelerator: "CmdOrCtrl+Shift+K", click: action("catalogue") }] as MenuItemConstructorOptions[])
          : []),
        sep,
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
        { type: "separator" },
        { label: "Copier le diagnostic", click: action("diagnostic") },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(modele));
}
