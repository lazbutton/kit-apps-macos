/**
 * ⚠ PROPRE À L'APP — réglages : userData/reglages.json, validé par ce schéma ; le dialogue des réglages
 * (⌘,) se construit à partir de lui. L'app réunit ici ses réglages et les sections des briques qu'elle
 * branche ; le principal les lit avec ctx.reglages.lire().
 *
 *   champs: {
 *     general: {
 *       type: "objet",
 *       libelle: "Général",
 *       champs: { langue: { type: "choix", libelle: "Langue des résumés", defaut: "fr", options: [{ valeur: "fr", libelle: "Français" }] } },
 *     },
 *     sortie: SECTION_SORTIE,          // brique fichiers
 *     traitement: SECTION_TRAITEMENT,  // brique file-de-travaux
 *   }
 */
import type { SchemaObjet, Valeur } from "@commun/schema";

export const SCHEMA_REGLAGES = {
  type: "objet",
  libelle: "Réglages",
  champs: {},
} as const satisfies SchemaObjet;

export type Reglages = Valeur<typeof SCHEMA_REGLAGES>;
