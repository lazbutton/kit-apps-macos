/**
 * La barre de menus décrite sans Electron (testable par vitest) : la seule source des menus. menus.ts la
 * traduit pour Electron ; la palette de commandes (⌘K) en reçoit la liste aplatie (commandesDe, canal
 * app:commandes) ; conflitsRaccourcis() signale un raccourci donné à deux commandes.
 *
 * Un élément est soit une action transmise à l'interface (événement « menu » : le cœur traite les siennes,
 * l'app les autres), soit un rôle natif de macOS (Copier, Quitter…), soit une opération faite par le
 * principal (Afficher le journal), soit un séparateur.
 */
import type { CommandeMenu } from "@commun/contrat";
import { symbolesRaccourci } from "@commun/raccourcis";
import type { EntreeMenu, MenusApp } from "./hote";

/** Rôles natifs utilisés par le cœur (MenuItemConstructorOptions.role). */
export type RoleMenu =
  | "about"
  | "hide"
  | "hideOthers"
  | "unhide"
  | "quit"
  | "close"
  | "undo"
  | "redo"
  | "cut"
  | "copy"
  | "paste"
  | "selectAll"
  | "reload"
  | "toggleDevTools"
  | "togglefullscreen";

/** Opérations faites par le principal lui-même (elles servent aussi quand l'interface ne répond plus). */
export type OperationMenu = "journal" | "donnees";

export type ElementBarreMenus =
  | { libelle: string; raccourci?: string; action: string }
  | { libelle: string; raccourci?: string; role: RoleMenu }
  | { libelle: string; raccourci?: string; principal: OperationMenu }
  | "-";

export interface MenuBarre {
  titre: string;
  /** windowMenu : menu Fenêtre construit par macOS ; help : menu d'aide (champ de recherche de macOS). */
  role?: "windowMenu" | "help";
  elements: ElementBarreMenus[];
}

/** Action qui ouvre la palette de commandes (Présentation › Commandes…, ⌘K) : elle ne s'y liste pas. */
export const ACTION_COMMANDES = "commandes";

/** Raccourcis que macOS donne lui-même (menu Fenêtre) : une commande ne doit pas les reprendre. */
const RACCOURCIS_SYSTEME: readonly { libelle: string; raccourci: string }[] = [{ libelle: "Fenêtre › Placer dans le Dock", raccourci: "CmdOrCtrl+M" }];

const entrees = (liste: readonly EntreeMenu[] = []): ElementBarreMenus[] =>
  liste.map((e) => (e === "-" ? "-" : { libelle: e.libelle, raccourci: e.raccourci, action: e.action }));
const avecSeparateur = (liste: ElementBarreMenus[]): ElementBarreMenus[] => (liste.length ? [...liste, "-"] : []);

/** La barre de menus complète : le cœur (app, Fichier, Édition, Présentation, Fenêtre, Aide) et ce que l'app déclare. */
export function modeleMenus(o: { nom: string; dev: boolean; app?: MenusApp }): MenuBarre[] {
  const m = o.app ?? {};
  const panneaux: ElementBarreMenus[] = [
    ...(m.panneaux?.barre ? [{ libelle: "Barre latérale", raccourci: "Cmd+Ctrl+S", action: "barre-laterale" }] : []),
    ...(m.panneaux?.inspecteur ? [{ libelle: "Inspecteur", raccourci: "CmdOrCtrl+I", action: "inspecteur" }] : []),
  ];
  return [
    {
      titre: o.nom,
      elements: [
        { role: "about", libelle: `À propos de ${o.nom}` },
        "-",
        { libelle: "Réglages…", raccourci: "CmdOrCtrl+,", action: "reglages" },
        "-",
        { role: "hide", libelle: `Masquer ${o.nom}`, raccourci: "Cmd+H" },
        { role: "hideOthers", libelle: "Masquer les autres", raccourci: "Cmd+Alt+H" },
        { role: "unhide", libelle: "Tout afficher" },
        "-",
        { role: "quit", libelle: `Quitter ${o.nom}`, raccourci: "Cmd+Q" },
      ],
    },
    {
      titre: "Fichier",
      elements: [...avecSeparateur(entrees(m.fichier)), { role: "close", libelle: "Fermer la fenêtre", raccourci: "CmdOrCtrl+W" }],
    },
    {
      titre: "Édition",
      elements: [
        { role: "undo", libelle: "Annuler", raccourci: "CmdOrCtrl+Z" },
        { role: "redo", libelle: "Rétablir", raccourci: "Shift+CmdOrCtrl+Z" },
        "-",
        { role: "cut", libelle: "Couper", raccourci: "CmdOrCtrl+X" },
        { role: "copy", libelle: "Copier", raccourci: "CmdOrCtrl+C" },
        { role: "paste", libelle: "Coller", raccourci: "CmdOrCtrl+V" },
        { role: "selectAll", libelle: "Tout sélectionner", raccourci: "CmdOrCtrl+A" },
      ],
    },
    ...(m.menus ?? []).map((menu) => ({ titre: menu.titre, elements: entrees(menu.elements) })),
    {
      titre: "Présentation",
      elements: [
        ...avecSeparateur(entrees(m.presentation)),
        ...avecSeparateur(panneaux),
        { libelle: "Commandes…", raccourci: "CmdOrCtrl+K", action: ACTION_COMMANDES },
        ...(o.dev ? [{ libelle: "Catalogue des composants et des briques", raccourci: "CmdOrCtrl+Shift+K", action: "catalogue" }] : []),
        "-",
        { role: "reload", libelle: "Recharger l'interface", raccourci: "CmdOrCtrl+Alt+R" },
        { role: "toggleDevTools", libelle: "Outils de développement", raccourci: "CmdOrCtrl+Alt+I" },
        "-",
        { role: "togglefullscreen", libelle: "Plein écran", raccourci: "Ctrl+Cmd+F" },
      ],
    },
    { titre: "Fenêtre", role: "windowMenu", elements: [] },
    {
      titre: "Aide",
      role: "help",
      elements: [
        { libelle: "Afficher le journal", principal: "journal" },
        { libelle: "Ouvrir le dossier des données", principal: "donnees" },
        "-",
        { libelle: "Copier le diagnostic", action: "diagnostic" },
      ],
    },
  ];
}

/**
 * Les commandes de la barre de menus, dans l'ordre des menus, pour la palette : les actions (cœur et app)
 * et les opérations du principal ; ni les rôles natifs (ils agissent sur ce qui a le focus : la palette
 * elle-même), ni l'ouverture de la palette.
 */
export function commandesDe(menus: readonly MenuBarre[]): CommandeMenu[] {
  const commandes: CommandeMenu[] = [];
  for (const menu of menus) {
    for (const e of menu.elements) {
      if (e === "-" || "role" in e) continue;
      const commune = { libelle: e.libelle, chemin: [menu.titre], ...(e.raccourci ? { raccourci: e.raccourci } : {}) };
      if ("action" in e) {
        if (e.action !== ACTION_COMMANDES) commandes.push({ action: e.action, ...commune });
      } else {
        commandes.push({ action: e.principal, ...commune, principal: true });
      }
    }
  }
  return commandes;
}

/** Les raccourcis donnés à plusieurs commandes (macOS n'en déclencherait qu'une) : « ⌘K » → les libellés. */
export function conflitsRaccourcis(menus: readonly MenuBarre[]): { raccourci: string; libelles: string[] }[] {
  const parRaccourci = new Map<string, string[]>();
  const noter = (raccourci: string | undefined, libelle: string) => {
    const s = raccourci ? symbolesRaccourci(raccourci) : "";
    if (!s) return;
    parRaccourci.set(s, [...(parRaccourci.get(s) ?? []), libelle]);
  };
  for (const r of RACCOURCIS_SYSTEME) noter(r.raccourci, r.libelle);
  for (const menu of menus) for (const e of menu.elements) if (e !== "-") noter(e.raccourci, `${menu.titre} › ${e.libelle}`);
  return [...parRaccourci].filter(([, libelles]) => libelles.length > 1).map(([raccourci, libelles]) => ({ raccourci, libelles }));
}
