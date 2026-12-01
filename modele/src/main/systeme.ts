/** Intégration macOS : notification de fin de lot, pastille et barre de progression du Dock, menu contextuel. */
import { app, BrowserWindow, Menu, Notification, type MenuItemConstructorOptions } from "electron";
import { texteBilan } from "@commun/rapport";
import type { BilanLot, ElementMenu } from "@commun/types";

/** Notification macOS, seulement si la fenêtre n'est pas au premier plan (sinon l'interface affiche un toast). */
export function notifierFinDeLot(bilan: BilanLot, fenetre: BrowserWindow | null): void {
  if (!Notification.isSupported() || fenetre?.isFocused()) return;
  const titre = bilan.erreur ? "Lot terminé avec des erreurs" : bilan.attention ? "Lot terminé : à vérifier" : "Lot terminé";
  const n = new Notification({ title: titre, body: texteBilan(bilan), silent: false });
  n.on("click", () => {
    if (fenetre && !fenetre.isDestroyed()) {
      fenetre.show();
      fenetre.focus();
    }
  });
  n.show();
}

/** Nombre de travaux restants sur l'icône du Dock, avancement du lot dans sa barre. */
export function majDock(restants: number, avancement: number | null, fenetre: BrowserWindow | null): void {
  app.dock?.setBadge(restants > 0 ? String(restants) : "");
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
