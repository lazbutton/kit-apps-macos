/**
 * ⚠ PROPRE À L'APP — processus principal de l'app. Le cœur appelle creerApp au lancement avec un contexte
 * (dossier des données, réglages, mémoire, gerer/emettre pour les canaux, notifications…) ; l'app y crée
 * ses services, branche les canaux de ses briques et les siens, et rend ses crochets : menus, activité
 * (Dock, veille, confirmation pour quitter), diagnostic, fermeture. Voir src/main/hote.ts.
 *
 * App vierge : une barre latérale, rien d'autre. Exemple complet, qui branche six briques :
 * exemples/traitement-par-lots/src/app/main/index.ts.
 */
import type { CreerApp } from "@principal/hote";

export const creerApp: CreerApp = () => ({
  menus: {
    // Présentation › Barre latérale (⌃⌘S) ; ajouter `inspecteur: true` quand l'app a un panneau de droite
    panneaux: { barre: true },
  },
});
