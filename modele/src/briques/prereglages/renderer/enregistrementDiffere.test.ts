import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { creerEnregistrementDiffere } from "./enregistrementDiffere";

describe("enregistrement différé", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("envoie la dernière valeur après une pause sans changement", () => {
    const envoyer = vi.fn();
    const e = creerEnregistrementDiffere<number>(envoyer, 400);
    e.planifier(1);
    vi.advanceTimersByTime(300);
    e.planifier(2);
    vi.advanceTimersByTime(300);
    expect(envoyer).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(envoyer.mock.calls).toEqual([[2]]);
  });

  it("vider envoie tout de suite ce qui attend, une seule fois", () => {
    const envoyer = vi.fn();
    const e = creerEnregistrementDiffere<string>(envoyer, 400);
    e.vider(); // rien n'attend : rien ne part
    e.planifier("brouillon");
    e.vider(); // la fiche disparaît : envoi immédiat, synchrone
    expect(envoyer.mock.calls).toEqual([["brouillon"]]);
    e.vider();
    vi.advanceTimersByTime(1000); // la minuterie ne le renvoie pas
    expect(envoyer).toHaveBeenCalledTimes(1);
  });

  it("annuler oublie ce qui attend", () => {
    const envoyer = vi.fn();
    const e = creerEnregistrementDiffere<string>(envoyer, 400);
    e.planifier("supprimé");
    e.annuler();
    e.vider();
    vi.advanceTimersByTime(1000);
    expect(envoyer).not.toHaveBeenCalled();
    expect(e.enCours()).toBe(false);
  });

  it("reste en cours jusqu'à la réponse de l'envoi, même en échec", async () => {
    let repondre!: () => void;
    let echouer!: (e: Error) => void;
    const envoyer = vi
      .fn<(v: number) => Promise<void>>()
      .mockImplementationOnce(() => new Promise<void>((r) => (repondre = r)))
      .mockImplementationOnce(() => new Promise<void>((_, r) => (echouer = r)));
    const e = creerEnregistrementDiffere(envoyer, 400);
    expect(e.enCours()).toBe(false);
    e.planifier(1);
    expect(e.enCours()).toBe(true);
    vi.advanceTimersByTime(400);
    expect(e.enCours()).toBe(true); // parti, pas encore répondu
    repondre();
    await vi.runAllTimersAsync();
    expect(e.enCours()).toBe(false);

    e.planifier(2);
    e.vider();
    echouer(new Error("refusé"));
    await vi.runAllTimersAsync();
    expect(e.enCours()).toBe(false);
  });
});
