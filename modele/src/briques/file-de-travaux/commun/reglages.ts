/**
 * Réglages de la file de travaux. L'app les place dans son schéma (src/app/commun/reglages.ts) :
 * `traitement: SECTION_TRAITEMENT`, et les champs avancés dans une section de son choix.
 */
import type { SchemaObjet, Valeur } from "@commun/schema";

export const SECTION_TRAITEMENT = {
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
} as const satisfies SchemaObjet;

/** Champs avancés (reprise au lancement, historique), à placer par exemple dans une section « Avancé ». */
export const CHAMPS_FILE_AVANCES = {
  reprendre: {
    type: "booleen",
    libelle: "Reprendre au lancement",
    defaut: true,
    aide: "Les travaux interrompus (fermeture, arrêt brutal) et ceux en attente reprennent au lancement suivant.",
  },
  historique: { type: "nombre", libelle: "Historique gardé", defaut: 500, min: 50, max: 5000, pas: 50, unite: "travaux" },
} as const satisfies SchemaObjet["champs"];

export type ReglagesTraitement = Valeur<typeof SECTION_TRAITEMENT>;
