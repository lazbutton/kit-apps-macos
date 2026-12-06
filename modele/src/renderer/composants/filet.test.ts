import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LIMITES_ERREUR_INTERFACE } from "@commun/contrat";

// Une fenêtre réduite à ce que le filet utilise : le pont et les écouteurs.
const pont = { appeler: vi.fn(async () => ({ ok: true })), ecouter: vi.fn(), cheminDe: vi.fn() };
const ecouteurs = new Map<string, (e: unknown) => void>();
let filet: typeof import("./filet");

beforeAll(async () => {
  vi.stubGlobal("window", { api: pont, addEventListener: (type: string, fn: (e: unknown) => void) => ecouteurs.set(type, fn) });
  filet = await import("./filet");
});
afterAll(() => vi.unstubAllGlobals());

const journalises = () => pont.appeler.mock.calls.filter((c: unknown[]) => c[0] === "journal:erreur-interface").map((c: unknown[]) => c[1]);

describe("filet de l'interface", () => {
  it("écoute dès son chargement les erreurs et les promesses non rattrapées, et les envoie au journal", () => {
    const e = new TypeError("Cannot read properties of undefined (reading 'duree')");
    ecouteurs.get("error")!({ error: e, message: `Uncaught ${e.message}` });
    ecouteurs.get("error")!({ error: null, message: "Script error." });
    ecouteurs.get("unhandledrejection")!({ reason: "refus" });
    expect(journalises()).toEqual([
      { origine: "exception", message: e.message, pile: e.stack },
      { origine: "exception", message: "Script error." },
      { origine: "promesse", message: "refus" },
    ]);
  });

  it("garde les bornes du contrat (sans le charger : il charge celui de l'app)", () => {
    expect(filet.LIMITES).toEqual(LIMITES_ERREUR_INTERFACE);
  });

  it("ne lève jamais, même pour une valeur levée impossible à convertir en texte", () => {
    expect(() => filet.signalerErreur("promesse", Object.create(null))).not.toThrow();
  });
});
