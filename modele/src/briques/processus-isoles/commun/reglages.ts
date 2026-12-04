/** Réglage des processus isolés, à placer dans une section de l'app (par exemple « Avancé »). */
import type { SchemaObjet } from "@commun/schema";

export const CHAMP_ISOLER = {
  isoler: {
    type: "booleen",
    libelle: "Processus séparé",
    defaut: true,
    aide: "Chaque traitement tourne dans un processus à part : un plantage ou un blocage n'atteint pas l'app. À ne désactiver que pour déboguer.",
  },
} as const satisfies SchemaObjet["champs"];
