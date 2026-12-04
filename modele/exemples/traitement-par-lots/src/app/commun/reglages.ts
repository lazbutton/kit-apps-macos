/**
 * ⚠ PROPRE À L'APP — réglages : userData/reglages.json, validé par ce schéma ; le dialogue des réglages
 * (⌘,) se construit à partir de lui. L'app réunit ici les sections des briques qu'elle branche et les
 * siennes. Ajouter un réglage = ajouter un champ, puis le lire dans le principal (ctx.reglages.lire()).
 */
import type { SchemaObjet, Valeur } from "@commun/schema";
import { SECTION_SORTIE } from "@briques/fichiers/commun/reglages";
import { CHAMPS_FILE_AVANCES, SECTION_TRAITEMENT } from "@briques/file-de-travaux/commun/reglages";
import { sectionOutils } from "@briques/outils-externes/commun/reglages";
import { CHAMP_ISOLER } from "@briques/processus-isoles/commun/reglages";
import { SECTION_SURVEILLANCE } from "@briques/surveillance/commun/reglages";
import { BINAIRES } from "./traitement";

export const SCHEMA_REGLAGES = {
  type: "objet",
  libelle: "Réglages",
  champs: {
    sortie: SECTION_SORTIE,
    traitement: SECTION_TRAITEMENT,
    surveillance: SECTION_SURVEILLANCE,
    avance: {
      type: "objet",
      libelle: "Avancé",
      replie: true,
      champs: { ...CHAMP_ISOLER, ...CHAMPS_FILE_AVANCES },
    },
    binaires: sectionOutils(BINAIRES),
  },
} as const satisfies SchemaObjet;

export type Reglages = Valeur<typeof SCHEMA_REGLAGES>;
