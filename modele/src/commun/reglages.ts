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
        simultanes: { type: "nombre", libelle: "Travaux simultanés", defaut: 2, min: 1, max: 8, pas: 1 },
        tentatives: {
          type: "nombre",
          libelle: "Nouvelles tentatives",
          defaut: 2,
          min: 0,
          max: 5,
          pas: 1,
          aide: "Après une erreur passagère (volume réseau, fichier occupé, arrêt brutal), au bout de 2 s, 4 s, 8 s…",
        },
        inactiviteMin: {
          type: "nombre",
          libelle: "Arrêter un travail inactif",
          optionnel: true,
          actifParDefaut: true,
          defaut: 30,
          min: 1,
          max: 240,
          pas: 1,
          unite: "min",
          aide: "Un travail sans aucun signe d'activité pendant ce délai est arrêté et signalé en erreur.",
        },
        veille: {
          type: "booleen",
          libelle: "Empêcher la mise en veille",
          defaut: true,
          aide: "Pendant un lot, le Mac ne se met pas en veille (l'écran peut s'éteindre).",
        },
        notifier: {
          type: "booleen",
          libelle: "Notifier la fin d'un lot",
          defaut: true,
          aide: "Notification macOS quand la fenêtre n'est pas au premier plan.",
        },
      },
    },
    surveillance: {
      type: "objet",
      libelle: "Dossier surveillé",
      champs: {
        stabiliteS: {
          type: "nombre",
          libelle: "Attendre la fin de la copie",
          defaut: 2,
          min: 1,
          max: 60,
          pas: 1,
          unite: "s",
          aide: "Un fichier n'est lu qu'après ce délai sans changement de taille (plus long sur un volume réseau lent).",
        },
        scrutation: {
          type: "choix",
          libelle: "Détection des fichiers",
          defaut: "auto",
          options: [
            { valeur: "auto", libelle: "Automatique" },
            { valeur: "toujours", libelle: "Scrutation toutes les 2 s" },
          ],
          aide: "Automatique : les volumes réseau (SMB, AFP, NFS), qui ne signalent pas leurs changements, sont scrutés.",
        },
      },
    },
    avance: {
      type: "objet",
      libelle: "Avancé",
      replie: true,
      champs: {
        isoler: {
          type: "booleen",
          libelle: "Processus séparé",
          defaut: true,
          aide: "Chaque traitement tourne dans un processus à part : un plantage ou un blocage n'atteint pas l'app. À ne désactiver que pour déboguer.",
        },
        reprendre: {
          type: "booleen",
          libelle: "Reprendre au lancement",
          defaut: true,
          aide: "Les travaux interrompus (fermeture, arrêt brutal) et ceux en attente reprennent au lancement suivant.",
        },
        historique: { type: "nombre", libelle: "Historique gardé", defaut: 500, min: 50, max: 5000, pas: 50, unite: "travaux" },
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
