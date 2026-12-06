import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { creerEnregistrementDiffere } from "./enregistrementDiffere";
import { appelerPrereglages, dupliquerPrereglage, surAvantCopie } from "./etat";

// L'interface sans Electron : les requêtes sont notées dans l'ordre où elles partent (comme ipcRenderer.invoke,
// au moment de l'appel), et le principal les traite dans cet ordre.
const { requetes } = vi.hoisted(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
  return { requetes: [] as unknown[][] };
});
vi.mock("@interface/api", () => ({
  appelerDe: () => async (canal: string, ...args: unknown[]) => {
    requetes.push([canal, ...args]);
    return canal === "prereglages:dupliquer" ? { prereglage: { id: "copie", nom: "Mon mode (copie)" } } : {};
  },
  ecouterDe: () => () => () => undefined,
}));
vi.mock("@interface/etat/coeur", () => ({ basculerInspecteur: vi.fn() }));
vi.mock("@interface/etat/toasts", () => ({ toast: vi.fn() }));

describe("dupliquer un préréglage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    requetes.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  /** Une fiche ouverte, comme FichePrereglage : enregistrement différé, inscrit avant chaque copie. */
  const ouvrirFiche = (saisieEnCours?: () => void) => {
    const attente = creerEnregistrementDiffere((v: object) => appelerPrereglages("prereglages:enregistrer", v as never), 400);
    const fermer = surAvantCopie(() => {
      saisieEnCours?.(); // un champ nombre encore focalisé : sa sortie valide la saisie
      attente.vider();
    });
    return { attente, fermer };
  };

  it("la copie part de la dernière version, quel que soit le chemin (+, ⌘N, menu)", async () => {
    const { attente, fermer } = ouvrirFiche();
    attente.planifier({ id: "mon-mode", nom: "Mon mode" }); // renommé il y a moins de 400 ms
    await dupliquerPrereglage("mon-mode");
    expect(requetes).toEqual([
      ["prereglages:enregistrer", { id: "mon-mode", nom: "Mon mode" }],
      ["prereglages:dupliquer", "mon-mode"],
    ]);
    vi.advanceTimersByTime(1000);
    expect(requetes).toHaveLength(2); // pas enregistré deux fois
    fermer();
  });

  it("la saisie d'un champ pas encore validée part sur l'original, avant la copie", async () => {
    const fiche = ouvrirFiche(() => fiche.attente.planifier({ id: "mon-mode", alerte: 1234 }));
    await dupliquerPrereglage("mon-mode");
    expect(requetes.map((r) => r[0])).toEqual(["prereglages:enregistrer", "prereglages:dupliquer"]);
    expect(requetes[0][1]).toEqual({ id: "mon-mode", alerte: 1234 });
    fiche.fermer();
  });

  it("rien en attente, ou fiche fermée : la copie part seule", async () => {
    const { attente, fermer } = ouvrirFiche();
    await dupliquerPrereglage("a");
    attente.planifier({ id: "a", nom: "A" });
    fermer(); // la fiche démontée ne s'en mêle plus
    await dupliquerPrereglage("a");
    expect(requetes).toEqual([
      ["prereglages:dupliquer", "a"],
      ["prereglages:dupliquer", "a"],
    ]);
    attente.annuler();
  });
});
