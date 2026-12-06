import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LIMITES_ERREUR_INTERFACE } from "@commun/contrat";

// api.ts lit window.api au chargement : le pont est remplacé par un double avant de l'importer.
const pont = { appeler: vi.fn(), ecouter: vi.fn(), cheminDe: vi.fn() };
let api: typeof import("./api");
let toasts: typeof import("./etat/toasts").toasts;

beforeAll(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { api: pont });
  api = await import("./api");
  toasts = (await import("./etat/toasts")).toasts;
});

afterEach(() => {
  pont.appeler.mockReset();
  toasts.ecrire([]);
});

const journalises = () => pont.appeler.mock.calls.filter((c) => c[0] === "journal:erreur-interface").map((c) => c[1]);

describe("appeler", () => {
  it("rend le résultat d'une requête réussie", async () => {
    pont.appeler.mockResolvedValue({ ok: true, texte: "diag" });
    expect(await api.appeler("app:diagnostic")).toEqual({ ok: true, texte: "diag" });
    expect(toasts.lire()).toEqual([]);
  });

  it("affiche l'erreur du principal en toast et rend null", async () => {
    pont.appeler.mockResolvedValue({ ok: false, erreur: "Ce fichier n'existe plus." });
    expect(await api.appeler("systeme:montrer", "/x")).toBeNull();
    expect(toasts.lire().map((t) => [t.texte, t.type])).toEqual([["Ce fichier n'existe plus.", "erreur"]]);
  });

  it("rattrape un appel rejeté (canal sans gestionnaire) : toast, null, erreur au journal", async () => {
    pont.appeler.mockImplementation(async (canal: string) => {
      if (canal === "journal:erreur-interface") return { ok: true };
      throw new Error(`Error invoking remote method '${canal}': Error: No handler registered for '${canal}'`);
    });
    expect(await api.appeler("journal:montrer")).toBeNull();
    expect(toasts.lire()[0]).toMatchObject({ type: "erreur", texte: "La requête « journal:montrer » n'a pas de gestionnaire dans le principal (canal ou brique non branché)." });
    expect(journalises()).toEqual([expect.objectContaining({ origine: "appel", message: expect.stringContaining("No handler registered") })]);
  });

  it("rattrape un pont qui lève tout de suite (paramètres impossibles à transmettre)", async () => {
    pont.appeler.mockImplementation((canal: string) => {
      if (canal === "journal:erreur-interface") return Promise.resolve({ ok: true });
      throw new Error("An object could not be cloned.");
    });
    expect(await api.appeler("systeme:copier", "x")).toBeNull();
    expect(toasts.lire()[0].texte).toBe("La requête « systeme:copier » n'a pas pu être transmise : An object could not be cloned.");
  });

  it("une réponse vide n'est pas un succès", async () => {
    pont.appeler.mockResolvedValue(undefined);
    expect(await api.appeler("app:pret")).toBeNull();
    expect(toasts.lire()[0].texte).toBe("Erreur inconnue.");
  });
});

describe("signalerErreur", () => {
  it("envoie l'origine, le message et la pile (avec celle des composants)", () => {
    pont.appeler.mockResolvedValue({ ok: true });
    const e = new Error("boum");
    api.signalerErreur("rendu", e, "\n    at Liste\n    at App");
    const [envoi] = journalises();
    expect(envoi).toMatchObject({ origine: "rendu", message: "boum" });
    expect(envoi.pile).toContain(e.stack);
    expect(envoi.pile).toContain("Composants :\n    at Liste\n    at App");
  });

  it("borne les tailles et accepte une valeur levée qui n'est pas une Error", () => {
    pont.appeler.mockResolvedValue({ ok: true });
    api.signalerErreur("promesse", "x".repeat(10_000));
    api.signalerErreur("exception", "");
    const [long, vide] = journalises();
    expect(long.message).toHaveLength(LIMITES_ERREUR_INTERFACE.message);
    expect(long.pile).toBeUndefined();
    expect(vide.message).toBe("(erreur sans message)");
  });

  it("ne lève jamais, même si le pont échoue", async () => {
    pont.appeler.mockRejectedValue(new Error("No handler registered"));
    expect(() => api.signalerErreur("exception", new Error("a"))).not.toThrow();
    pont.appeler.mockImplementation(() => {
      throw new Error("pont absent");
    });
    expect(() => api.signalerErreur("exception", new Error("b"))).not.toThrow();
    await vi.runAllTimersAsync();
    expect(toasts.lire()).toEqual([]);
  });
});
