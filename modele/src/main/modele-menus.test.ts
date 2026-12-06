import { describe, expect, it } from "vitest";
import type { MenusApp } from "./hote";
import { ACTION_COMMANDES, commandesDe, conflitsRaccourcis, modeleMenus } from "./modele-menus";

// les menus de l'exemple « traitement par lots » (exemples/traitement-par-lots/src/app/main/index.ts)
const LOTS: MenusApp = {
  fichier: [
    { libelle: "Ajouter des fichiers…", raccourci: "CmdOrCtrl+O", action: "ajouter" },
    { libelle: "Surveiller un dossier…", raccourci: "CmdOrCtrl+Shift+O", action: "surveiller" },
    "-",
    { libelle: "Nouveau préréglage", raccourci: "CmdOrCtrl+N", action: "nouveau-prereglage" },
  ],
  menus: [
    {
      titre: "Traitement",
      elements: [
        { libelle: "Mettre en pause ou reprendre", raccourci: "CmdOrCtrl+P", action: "pause" },
        { libelle: "Relancer les échecs", raccourci: "CmdOrCtrl+Shift+R", action: "relancer-echecs" },
        { libelle: "Afficher les fichiers produits", raccourci: "CmdOrCtrl+Shift+F", action: "sorties" },
        "-",
        { libelle: "Tout annuler", raccourci: "CmdOrCtrl+.", action: "annuler-tout" },
        { libelle: "Retirer les travaux terminés", raccourci: "CmdOrCtrl+Shift+Backspace", action: "nettoyer" },
      ],
    },
  ],
  presentation: [
    { libelle: "Tous les travaux", raccourci: "CmdOrCtrl+1", action: "filtre:tous" },
    { libelle: "Erreurs", raccourci: "CmdOrCtrl+5", action: "filtre:erreur" },
  ],
  panneaux: { barre: true, inspecteur: true },
};

// les menus de l'exemple « bibliothèque audio »
const BIBLIOTHEQUE: MenusApp = {
  fichier: [
    { libelle: "Afficher dans le Finder", raccourci: "CmdOrCtrl+Shift+R", action: "finder" },
    "-",
    { libelle: "Suivre un dossier…", raccourci: "CmdOrCtrl+Shift+O", action: "ajouter-dossier" },
    { libelle: "Actualiser", raccourci: "CmdOrCtrl+R", action: "actualiser" },
  ],
  menus: [{ titre: "Lecture", elements: [{ libelle: "Arrêter", raccourci: "CmdOrCtrl+.", action: "arreter" }] }],
  presentation: [{ libelle: "Rechercher", raccourci: "CmdOrCtrl+F", action: "rechercher" }],
  panneaux: { barre: true, inspecteur: true },
};

describe("modèle de la barre de menus", () => {
  it("place les menus de l'app entre Édition et Présentation, ses entrées de Fichier en tête", () => {
    const menus = modeleMenus({ nom: "Essai", dev: false, app: LOTS });
    expect(menus.map((m) => m.titre)).toEqual(["Essai", "Fichier", "Édition", "Traitement", "Présentation", "Fenêtre", "Aide"]);
    const fichier = menus[1].elements;
    expect(fichier[0]).toMatchObject({ action: "ajouter" });
    expect(fichier[fichier.length - 1]).toMatchObject({ role: "close" });
  });

  it("Présentation › Commandes… (⌘K) toujours ; le catalogue (⇧⌘K) seulement en développement", () => {
    const presentation = (dev: boolean) => modeleMenus({ nom: "Essai", dev }).find((m) => m.titre === "Présentation")?.elements ?? [];
    expect(presentation(false)).toContainEqual({ libelle: "Commandes…", raccourci: "CmdOrCtrl+K", action: ACTION_COMMANDES });
    expect(presentation(false).some((e) => e !== "-" && "action" in e && e.action === "catalogue")).toBe(false);
    expect(presentation(true).some((e) => e !== "-" && "action" in e && e.action === "catalogue")).toBe(true);
  });

  it("panneaux : seulement ceux que l'app déclare", () => {
    const actions = (app?: MenusApp) => commandesDe(modeleMenus({ nom: "Essai", dev: false, app })).map((c) => c.action);
    expect(actions()).not.toContain("inspecteur");
    expect(actions({ panneaux: { inspecteur: true } })).toContain("inspecteur");
    expect(actions({ panneaux: { inspecteur: true } })).not.toContain("barre-laterale");
  });

  it("aplatit les commandes pour la palette : actions et opérations du principal, sans rôles natifs ni la palette elle-même", () => {
    const commandes = commandesDe(modeleMenus({ nom: "Essai", dev: true, app: LOTS }));
    expect(commandes[0]).toEqual({ action: "reglages", libelle: "Réglages…", chemin: ["Essai"], raccourci: "CmdOrCtrl+," });
    expect(commandes).toContainEqual({ action: "surveiller", libelle: "Surveiller un dossier…", chemin: ["Fichier"], raccourci: "CmdOrCtrl+Shift+O" });
    expect(commandes).toContainEqual({ action: "pause", libelle: "Mettre en pause ou reprendre", chemin: ["Traitement"], raccourci: "CmdOrCtrl+P" });
    expect(commandes).toContainEqual({ action: "journal", libelle: "Afficher le journal", chemin: ["Aide"], principal: true });
    expect(commandes).toContainEqual({ action: "diagnostic", libelle: "Copier le diagnostic", chemin: ["Aide"] });
    expect(commandes.map((c) => c.action)).not.toContain(ACTION_COMMANDES);
    expect(commandes.some((c) => c.libelle === "Copier" || c.libelle === "Fermer la fenêtre")).toBe(false);
  });

  it("aucun raccourci en double dans le cœur ni avec les menus des exemples", () => {
    expect(conflitsRaccourcis(modeleMenus({ nom: "Essai", dev: true }))).toEqual([]);
    expect(conflitsRaccourcis(modeleMenus({ nom: "Essai", dev: true, app: LOTS }))).toEqual([]);
    expect(conflitsRaccourcis(modeleMenus({ nom: "Essai", dev: true, app: BIBLIOTHEQUE }))).toEqual([]);
  });

  it("signale un raccourci repris, quelle que soit son écriture (Cmd, CmdOrCtrl, ordre des modificateurs)", () => {
    const app: MenusApp = {
      fichier: [{ libelle: "Nettoyer", raccourci: "Cmd+K", action: "nettoyer" }],
      menus: [{ titre: "Outils", elements: [{ libelle: "Réduire", raccourci: "CmdOrCtrl+M", action: "reduire" }, { libelle: "Refaire", raccourci: "CmdOrCtrl+Shift+Z", action: "refaire" }] }],
    };
    expect(conflitsRaccourcis(modeleMenus({ nom: "Essai", dev: false, app }))).toEqual([
      { raccourci: "⌘M", libelles: ["Fenêtre › Placer dans le Dock", "Outils › Réduire"] },
      { raccourci: "⌘K", libelles: ["Fichier › Nettoyer", "Présentation › Commandes…"] },
      { raccourci: "⇧⌘Z", libelles: ["Édition › Rétablir", "Outils › Refaire"] },
    ]);
  });
});
