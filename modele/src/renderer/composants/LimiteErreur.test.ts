import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Le code de l'app lève à son chargement (code au niveau supérieur d'un module) : l'écran d'erreur et le
// filet doivent se charger quand même, sinon main.tsx ne peut rien afficher et la fenêtre reste vide.
vi.mock("@app/commun/contrat", () => {
  throw new Error("un module de l'app lève à son chargement");
});
vi.mock("@app/renderer", () => {
  throw new Error("un module de l'app lève à son chargement");
});

beforeAll(() => {
  vi.stubGlobal("window", { api: { appeler: vi.fn(async () => ({ ok: true })), ecouter: vi.fn(), cheminDe: vi.fn() }, addEventListener: vi.fn() });
});
afterAll(() => vi.unstubAllGlobals());

describe("chargement de l'interface quand le code de l'app lève", () => {
  it("Racine ne se charge pas : c'est le cas que main.tsx rattrape", async () => {
    // vitest enveloppe l'erreur de la fabrique de vi.mock : la nôtre est sa cause
    const erreur = await import("../Racine").then(
      () => null,
      (e: Error) => e,
    );
    expect((erreur?.cause as Error | undefined)?.message).toBe("un module de l'app lève à son chargement");
  });

  it("l'écran d'erreur, appeler() et le filet se chargent quand même", async () => {
    const { EcranErreurPlein, LimiteErreur } = await import("./LimiteErreur");
    const { appeler, signalerErreur } = await import("../api");
    expect(EcranErreurPlein).toBeTypeOf("function");
    expect(LimiteErreur).toBeTypeOf("function");
    expect(appeler).toBeTypeOf("function");
    expect(signalerErreur).toBe((await import("./filet")).signalerErreur);
  });
});
