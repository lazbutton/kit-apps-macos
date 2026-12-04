/**
 * ⚠ PROPRE À L'APP — interface de l'app, telle que le cœur la reçoit (src/renderer/hote.ts). Seul `App`
 * est obligatoire ; on y ajoute, au fil des briques branchées : charger (état initial), brancher
 * (abonnements), surAction (menus de l'app), surFichiersOuverts (Finder, Dock), reglages (aperçus,
 * sections, état des outils) et catalogue (les vues de l'app, avec des données factices).
 * Exemple complet : exemples/traitement-par-lots/src/app/renderer/index.tsx.
 */
import type { ModuleApp } from "@interface/hote";
import { App } from "./App";

export const moduleApp: ModuleApp = { App };
