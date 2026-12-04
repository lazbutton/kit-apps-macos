/** Les sections de réglages fournies par les briques sont cohérentes (défauts valides), branchées ou non. */
import { describe, expect, it } from "vitest";
import { valeurParDefaut, valider, verifierSchema, type SchemaObjet } from "@commun/schema";
import { SECTION_SORTIE } from "./fichiers/commun/reglages";
import { CHAMPS_FILE_AVANCES, SECTION_TRAITEMENT } from "./file-de-travaux/commun/reglages";
import { sectionOutils } from "./outils-externes/commun/reglages";
import { CHAMP_ISOLER } from "./processus-isoles/commun/reglages";
import { SECTION_SURVEILLANCE } from "./surveillance/commun/reglages";

const SECTIONS: Record<string, SchemaObjet> = {
  fichiers: SECTION_SORTIE,
  "file de travaux": SECTION_TRAITEMENT,
  "file de travaux (avancés)": { type: "objet", libelle: "Avancé", champs: CHAMPS_FILE_AVANCES },
  "processus isolés": { type: "objet", libelle: "Avancé", champs: CHAMP_ISOLER },
  surveillance: SECTION_SURVEILLANCE,
  "outils externes": sectionOutils({ ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] } }),
};

describe("sections de réglages des briques", () => {
  for (const [nom, schema] of Object.entries(SECTIONS)) {
    it(nom, () => {
      expect(verifierSchema(schema)).toEqual([]);
      expect(valider(schema, valeurParDefaut(schema)).erreurs).toEqual([]);
    });
  }
});
