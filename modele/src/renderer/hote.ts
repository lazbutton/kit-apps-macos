/**
 * Ce qui lie le cœur et l'app dans l'interface. Le cœur (Racine.tsx) charge son état, s'abonne à ses
 * événements, traite ses actions de menu (réglages, catalogue, diagnostic, panneaux, palette de commandes),
 * affiche les toasts et le dialogue des réglages ; l'app lui fournit un ModuleApp
 * (src/app/renderer/index.tsx), dont tout est facultatif sauf App.
 */
import type { ComponentType, ReactNode } from "react";
import type { Reglages } from "@app/commun/reglages";
import type { EtatOutil } from "./composants/FormulaireSchema";
import type { Commande } from "./composants/commandes";

export interface ModuleApp {
  /** L'interface de l'app, en général une <Disposition> (composants/Disposition.tsx). */
  App: ComponentType;
  /** Données à charger avant que le principal n'envoie les fichiers ouverts (Finder, Dock). */
  charger?: () => Promise<void>;
  /** Abonnements aux événements du principal ; renvoie de quoi se désabonner. */
  brancher?: () => () => void;
  /** Action d'un menu déclaré par l'app (src/app/main : menus), venue du menu ou de la palette de commandes (⌘K). */
  surAction?: (action: string) => void;
  /**
   * Commandes de l'app hors des menus, ajoutées à la palette (⌘K) après celles des menus — lu à chaque
   * ouverture : la liste peut suivre l'état (« Écouter le son choisi » seulement s'il y en a un).
   *   commandes: () => [{ id: "app:aleatoire", libelle: "Écouter un son au hasard", groupe: "Lecture", executer: ecouterAuHasard }]
   */
  commandes?: () => Commande[];
  /** Fichiers ouverts depuis le Finder ou déposés sur l'icône du Dock. */
  surFichiersOuverts?: (chemins: string[]) => void;
  /** Compléments du dialogue des réglages. */
  reglages?: {
    /** Contenu ajouté à la fin d'une section, par clé (ex. un aperçu qui suit les valeurs saisies). */
    apres?: (brouillon: Reglages) => Partial<Record<string, ReactNode>>;
    /** Sections ajoutées après celles du schéma (secrets…). */
    sections?: ReactNode;
    /** État des outils externes, affiché sous leurs champs de chemin (brique outils-externes). */
    outils?: () => Promise<readonly EtatOutil[]>;
  };
  /** Sections propres à l'app dans le catalogue des composants (ses vues, avec des données factices). */
  catalogue?: SectionCatalogue[];
}

/** Section du catalogue des composants : un titre, d'où vient ce qu'elle montre, et son contenu. */
export interface SectionCatalogue {
  titre: string;
  /** Fichier ou dossier source, affiché sous le titre (« src/briques/file-de-travaux »). */
  source?: string;
  /** Une phrase : à quoi ça sert, quand s'en servir. */
  description?: string;
  Contenu: ComponentType;
}
