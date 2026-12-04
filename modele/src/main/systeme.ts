/** Intégration macOS : notification, pastille et barre de progression du Dock, menu contextuel natif. */
import { app, BrowserWindow, Menu, Notification, type MenuItemConstructorOptions } from "electron";
import type { ElementMenu } from "@commun/types";

/** Notification macOS, seulement si la fenêtre n'est pas au premier plan (sinon l'interface le montre). */
export function notifier(titre: string, corps: string, fenetre: BrowserWindow | null): void {
  if (!Notification.isSupported() || fenetre?.isFocused()) return;
  const n = new Notification({ title: titre, body: corps, silent: false });
  n.on("click", () => {
    if (fenetre && !fenetre.isDestroyed()) {
      fenetre.show();
      fenetre.focus();
    }
  });
  n.show();
}

/** Pastille de l'icône du Dock (« 3 », vide : aucune) et avancement dans sa barre (null : aucune barre). */
export function majDock(pastille: string, avancement: number | null, fenetre: BrowserWindow | null): void {
  app.dock?.setBadge(pastille);
  if (fenetre && !fenetre.isDestroyed()) fenetre.setProgressBar(avancement === null ? -1 : Math.max(0.01, avancement));
}

/** Affiche un menu contextuel natif et renvoie l'id choisi (null si le menu est fermé sans choix). */
export function menuContextuel(elements: ElementMenu[], fenetre: BrowserWindow | null): Promise<string | null> {
  return new Promise((resoudre) => {
    let fini = false;
    const finir = (choix: string | null) => {
      if (fini) return;
      fini = true;
      resoudre(choix);
    };
    const convertir = (e: ElementMenu): MenuItemConstructorOptions =>
      e.separateur
        ? { type: "separator" }
        : {
            label: e.libelle ?? "",
            enabled: e.actif !== false,
            type: e.coche === undefined ? "normal" : "checkbox",
            checked: e.coche,
            submenu: e.sousMenu?.map(convertir),
            click: e.sousMenu ? undefined : () => finir(e.id ?? null),
          };
    const menu = Menu.buildFromTemplate(elements.map(convertir));
    // Le clic peut arriver juste après la fermeture du menu : on lui laisse un instant.
    menu.popup({ window: fenetre ?? undefined, callback: () => setTimeout(() => finir(null), 150) });
  });
}
