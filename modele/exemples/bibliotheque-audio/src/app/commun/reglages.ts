/**
 * ⚠ PROPRE À L'APP — réglages : userData/reglages.json, validé par ce schéma ; le dialogue des réglages
 * (⌘,) se construit à partir de lui.
 */
import type { SchemaObjet, Valeur } from "@commun/schema";

export const SCHEMA_REGLAGES = {
  type: "objet",
  libelle: "Réglages",
  champs: {
    ecoute: {
      type: "objet",
      libelle: "Écoute",
      champs: {
        continue: { type: "booleen", libelle: "Écoute en continu", defaut: true, aide: "Pendant une écoute, choisir un autre son (↑ ↓) le fait entendre." },
        saut: { type: "nombre", libelle: "Saut ← →", defaut: 5, min: 1, max: 30, pas: 1, unite: "s", aide: "Avancer ou reculer dans l'écoute avec les flèches." },
      },
    },
    bibliotheque: {
      type: "objet",
      libelle: "Bibliothèque",
      champs: {
        profondeur: {
          type: "nombre",
          libelle: "Profondeur",
          defaut: 4,
          min: 1,
          max: 8,
          pas: 1,
          unite: "niveaux",
          aide: "Nombre de sous-dossiers parcourus sous chaque dossier suivi.",
        },
      },
    },
  },
} as const satisfies SchemaObjet;

export type Reglages = Valeur<typeof SCHEMA_REGLAGES>;
