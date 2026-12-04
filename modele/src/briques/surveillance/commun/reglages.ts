/**
 * Réglages du dossier surveillé. L'app place cette section dans son schéma (src/app/commun/reglages.ts) :
 * `surveillance: SECTION_SURVEILLANCE`.
 */
import type { SchemaObjet, Valeur } from "@commun/schema";

export const SECTION_SURVEILLANCE = {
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
} as const satisfies SchemaObjet;

export type ReglagesSurveillance = Valeur<typeof SECTION_SURVEILLANCE>;
