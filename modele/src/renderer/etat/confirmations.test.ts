import { describe, expect, it } from "vitest";
import { confirmations, confirmer, demanderConfirmation, repondre } from "./confirmations";

const enAttente = () => confirmations.lire().map((d) => d.titre);

describe("confirmer", () => {
  it("une demande à la fois, dans l'ordre ; la promesse rend la réponse", async () => {
    const a = confirmer({ titre: "A ?", message: "a", action: "Faire" });
    const b = confirmer({ titre: "B ?", message: "b", action: "Supprimer", danger: true, annuler: "Garder", detail: "d" });
    expect(enAttente()).toEqual(["A ?", "B ?"]);
    const [premiere, seconde] = confirmations.lire();
    expect(seconde).toEqual({ id: seconde.id, titre: "B ?", message: "b", action: "Supprimer", danger: true, annuler: "Garder", detail: "d" });

    repondre(premiere.id, true);
    expect(await a).toBe(true);
    expect(enAttente()).toEqual(["B ?"]);

    repondre(seconde.id, false);
    expect(await b).toBe(false);
    expect(enAttente()).toEqual([]);
  });

  it("une seconde réponse à la même demande est sans effet", async () => {
    const p = confirmer({ titre: "C ?", message: "c", action: "Faire" });
    const { id } = confirmations.lire()[0];
    repondre(id, false);
    repondre(id, true);
    expect(await p).toBe(false);
  });

  it("signal : la demande est retirée (false) ; déjà interrompu, elle n'est jamais montrée", async () => {
    const controle = new AbortController();
    const p = confirmer({ titre: "D ?", message: "d", action: "Tout annuler", signal: controle.signal });
    expect(enAttente()).toEqual(["D ?"]);
    expect(confirmations.lire()[0]).not.toHaveProperty("signal");
    controle.abort();
    expect(await p).toBe(false);
    expect(enAttente()).toEqual([]);

    expect(await confirmer({ titre: "E ?", message: "e", action: "Faire", signal: controle.signal })).toBe(false);
    expect(enAttente()).toEqual([]);
  });

  it("poignée : modifier réécrit la demande en attente, retirer répond false ; rien après la réponse", async () => {
    const a = demanderConfirmation({ titre: "Annuler ?", message: "7 travaux", action: "Tout annuler", danger: true });
    const b = demanderConfirmation({ titre: "Autre ?", message: "b", action: "Faire" });
    a.modifier({ message: "5 travaux" });
    b.modifier({ detail: "en attente aussi" });
    expect(confirmations.lire()).toEqual([
      { id: a.id, titre: "Annuler ?", message: "5 travaux", action: "Tout annuler", danger: true },
      { id: b.id, titre: "Autre ?", message: "b", action: "Faire", detail: "en attente aussi" },
    ]);
    const avant = confirmations.lire();
    a.retirer();
    expect(await a.reponse).toBe(false);
    a.modifier({ message: "trop tard" });
    expect(confirmations.lire()).toEqual([avant[1]]);
    repondre(b.id, true);
    b.retirer();
    expect(await b.reponse).toBe(true);
    expect(enAttente()).toEqual([]);
  });

  it("poignée d'une demande déjà interrompue : jamais montrée, réponse false", async () => {
    const controle = new AbortController();
    controle.abort();
    const d = demanderConfirmation({ titre: "F ?", message: "f", action: "Faire", signal: controle.signal });
    d.modifier({ message: "g" });
    expect(enAttente()).toEqual([]);
    expect(await d.reponse).toBe(false);
  });
});
