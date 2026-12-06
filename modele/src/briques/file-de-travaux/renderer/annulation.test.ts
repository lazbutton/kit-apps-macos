import { describe, expect, it } from "vitest";
import type { EtatTravail } from "../commun/types";
import { compterAnnulation, demandeAnnulerTout, messageAnnulerTout } from "./annulation";

const file = (...etats: EtatTravail[]) => etats.map((etat) => ({ etat }));
const sp = (texte: string | null | undefined) => texte?.replace(/ /g, " ");

describe("compterAnnulation", () => {
  it("en cours : analyse, traitement, vérification ; en attente : attente ; les terminés ne comptent pas", () => {
    expect(compterAnnulation(file("analyse", "traitement", "verification", "attente", "attente", "ok", "attention", "erreur", "annule"))).toEqual({ enCours: 3, enAttente: 2 });
    expect(compterAnnulation([])).toEqual({ enCours: 0, enAttente: 0 });
  });
});

describe("messageAnnulerTout", () => {
  const garde = " Les fichiers déjà produits sont gardés.";

  it("rien à annuler : null", () => {
    expect(messageAnnulerTout({ enCours: 0, enAttente: 0 })).toBeNull();
  });

  it("un seul travail, en cours ou en attente", () => {
    expect(messageAnnulerTout({ enCours: 1, enAttente: 0 })).toBe(`Le travail en cours sera annulé.${garde}`);
    expect(messageAnnulerTout({ enCours: 0, enAttente: 1 })).toBe(`Le travail en attente sera annulé.${garde}`);
  });

  it("plusieurs, tous en cours ou tous en attente", () => {
    expect(sp(messageAnnulerTout({ enCours: 2, enAttente: 0 }))).toBe(`Les 2 travaux en cours seront annulés.${garde}`);
    expect(sp(messageAnnulerTout({ enCours: 0, enAttente: 12 }))).toBe(`Les 12 travaux en attente seront annulés.${garde}`);
  });

  it("un mélange : le total, puis le détail", () => {
    expect(sp(messageAnnulerTout({ enCours: 2, enAttente: 5 }))).toBe(`7 travaux seront annulés : 2 en cours et 5 en attente.${garde}`);
    expect(sp(messageAnnulerTout({ enCours: 1, enAttente: 1 }))).toBe(`2 travaux seront annulés : 1 en cours et 1 en attente.${garde}`);
  });
});

describe("demandeAnnulerTout", () => {
  it("une alerte destructrice qui suit la file ; null quand tout est fini", () => {
    expect(demandeAnnulerTout(file("ok", "annule"))).toBeNull();
    const d = demandeAnnulerTout(file("traitement", "attente", "attente", "ok"));
    expect(d).toMatchObject({ titre: "Annuler tous les travaux ?", action: "Tout annuler", annuler: "Continuer", danger: true });
    expect(sp(d?.message)).toBe("3 travaux seront annulés : 1 en cours et 2 en attente. Les fichiers déjà produits sont gardés.");
    expect(sp(demandeAnnulerTout(file("traitement", "ok", "ok"))?.message)).toBe("Le travail en cours sera annulé. Les fichiers déjà produits sont gardés.");
  });
});
