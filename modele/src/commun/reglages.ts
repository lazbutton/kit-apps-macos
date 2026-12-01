/**
 * Réglages de l'app : userData/reglages.json, validé par ce schéma. Le dialogue des réglages (⌘,) est
 * construit à partir de lui : ajouter un réglage = ajouter un champ ici, puis le lire dans le principal.
 */
import type { SchemaChemin, SchemaObjet, Valeur } from "./schema";
import { BINAIRES, type NomBinaire } from "./traitement";

const CHAMPS_BINAIRES = Object.fromEntries(
  Object.entries(BINAIRES).map(([nom, b]) => [
    nom,
    { type: "chemin", nature: "fichier", libelle: b.libelle, defaut: "", binaire: nom, aide: "Vide : détection automatique." },
  ]),
) as Record<NomBinaire, SchemaChemin>;

export const SCHEMA_REGLAGES = {
  type: "objet",
  libelle: "Réglages",
  champs: {
    sortie: {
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
    },
    traitement: {
      type: "objet",
      libelle: "Traitement",
      champs: {
        simultanes: { type: "nombre", libelle: "Travaux simultanés", defaut: 2, min: 1, max: 4, pas: 1 },
        notifier: {
          type: "booleen",
          libelle: "Notifier la fin d'un lot",
          defaut: true,
          aide: "Notification macOS quand la fenêtre n'est pas au premier plan.",
        },
      },
    },
    binaires: {
      type: "objet",
      libelle: "Outils externes",
      champs: CHAMPS_BINAIRES,
    },
  },
} as const satisfies SchemaObjet;

export type Reglages = Valeur<typeof SCHEMA_REGLAGES>;
export type ReglagesSortie = Reglages["sortie"];
