import { describe, expect, it } from "vitest";
import { valeurParDefaut, valider, verifierSchema } from "@commun/schema";
import { SCHEMA_PREREGLAGE } from "./traitement";

describe("traitement de l'app", () => {
  it("le schéma des préréglages est cohérent (défauts valides)", () => {
    expect(verifierSchema(SCHEMA_PREREGLAGE)).toEqual([]);
    expect(valider(SCHEMA_PREREGLAGE, valeurParDefaut(SCHEMA_PREREGLAGE)).erreurs).toEqual([]);
  });
});
