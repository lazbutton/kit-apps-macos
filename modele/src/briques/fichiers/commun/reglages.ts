/**
 * Réglages de la brique fichiers : où et sous quel nom écrire les fichiers produits. L'app place cette
 * section dans son schéma (src/app/commun/reglages.ts) : `sortie: SECTION_SORTIE`.
 */
import type { SchemaObjet, Valeur } from "@commun/schema";

export const SECTION_SORTIE = {
  type: "objet",
  libelle: "Fichiers produits",
  champs: {
    emplacement: {
      type: "choix",
      libelle: "Emplacement",
      defaut: "sous-dossier",
      options: [
        { valeur: "a-cote", libelle: "À côté du fichier source" },
        { valeur: "sous-dossier", libelle: "Dans un sous-dossier" },
        { valeur: "dossier", libelle: "Dans un dossier choisi" },
      ],
    },
    sousDossier: {
      type: "texte",
      libelle: "Sous-dossier",
      defaut: "Traités",
      max: 80,
      motif: /^[^/:]+$/,
      messageMotif: "nom de dossier sans « / » ni « : »",
      visibleSi: (s: { emplacement: string }) => s.emplacement === "sous-dossier",
    },
    dossier: {
      type: "chemin",
      nature: "dossier",
      libelle: "Dossier",
      defaut: "",
      visibleSi: (s: { emplacement: string }) => s.emplacement === "dossier",
    },
    modele: {
      type: "texte",
      libelle: "Nom des fichiers",
      defaut: "{nom}_{etiquette}",
      mono: true,
      max: 120,
      motif: /\{nom\}/,
      messageMotif: "le modèle doit contenir {nom}",
      aide: "Jetons : {nom} {etiquette} {prereglage} {date} {heure}. L'extension est ajoutée.",
    },
    conflit: {
      type: "choix",
      libelle: "Si le fichier existe",
      defaut: "suffixe",
      options: [
        { valeur: "suffixe", libelle: "Ajouter un suffixe (-2, -3…)" },
        { valeur: "ignorer", libelle: "Ne pas traiter le fichier" },
        { valeur: "remplacer", libelle: "Remplacer l'ancien fichier" },
      ],
    },
  },
} as const satisfies SchemaObjet;

export type ReglagesSortie = Valeur<typeof SECTION_SORTIE>;
