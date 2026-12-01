import { describe, expect, it, vi } from "vitest";
import type { BilanLot, Travail } from "@commun/types";
import { erreurAnnulation } from "./processus";
import { FileTravaux, type ContexteTravail, type ResultatTravail } from "./travaux";

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Travail factice : dure `ms`, s'arrête sur annulation, finit dans l'état demandé. */
function factice(ms: number, niveau: "ok" | "attention" | "erreur" = "ok") {
  return async (ctx: ContexteTravail): Promise<ResultatTravail> => {
    ctx.etape("traitement");
    for (let i = 0; i < 10; i++) {
      if (ctx.signal.aborted) throw erreurAnnulation();
      ctx.progression(i / 10);
      await attendre(ms / 10);
    }
    return { sorties: [`${ctx.travail.entree}.sortie`], controles: [{ id: "c", libelle: "C", niveau }] };
  };
}

const nouveau = (n: number) => ({ entree: `/tmp/f${n}`, taille: 10, prereglageId: "p", prereglageNom: "P", origine: "manuel" as const });

describe("file de travaux", () => {
  it("respecte la concurrence et termine le lot avec un bilan", async () => {
    let actifsMax = 0;
    let actifs = 0;
    const bilans: BilanLot[] = [];
    const file = new FileTravaux({
      simultanes: () => 2,
      executer: async (ctx) => {
        actifs++;
        actifsMax = Math.max(actifsMax, actifs);
        try {
          return await factice(60)(ctx);
        } finally {
          actifs--;
        }
      },
      surFinDeLot: (b) => bilans.push(b),
    });
    for (let i = 0; i < 5; i++) file.ajouter(nouveau(i));
    await file.attendreFin();
    expect(actifsMax).toBe(2);
    expect(file.lister().every((t) => t.etat === "ok")).toBe(true);
    expect(bilans).toHaveLength(1);
    expect(bilans[0]).toMatchObject({ total: 5, ok: 5, erreur: 0 });
  });

  it("annule un travail en attente et un travail en cours", async () => {
    const file = new FileTravaux({ simultanes: () => 1, executer: factice(400) });
    const a = file.ajouter(nouveau(1));
    const b = file.ajouter(nouveau(2));
    await attendre(50);
    expect(file.lire(a.id)?.etat).toBe("traitement");
    file.annuler(b.id);
    file.annuler(a.id);
    await file.attendreFin();
    expect(file.lire(a.id)?.etat).toBe("annule");
    expect(file.lire(b.id)?.etat).toBe("annule");
  });

  it("une exception donne l'état erreur avec son message ; le pire contrôle donne l'état final", async () => {
    const file = new FileTravaux({
      simultanes: () => 3,
      executer: async (ctx) => {
        if (ctx.travail.entree.endsWith("1")) throw new Error("outil introuvable");
        return factice(10, ctx.travail.entree.endsWith("2") ? "attention" : "ok")(ctx);
      },
    });
    const [a, b, c] = [1, 2, 3].map((n) => file.ajouter(nouveau(n)));
    await file.attendreFin();
    expect(file.lire(a.id)).toMatchObject({ etat: "erreur", erreur: "outil introuvable" });
    expect(file.lire(b.id)?.etat).toBe("attention");
    expect(file.lire(c.id)?.etat).toBe("ok");
  });

  it("exécute les nettoyages d'un travail qui échoue", async () => {
    const nettoye = vi.fn();
    const file = new FileTravaux({
      simultanes: () => 1,
      executer: async (ctx) => {
        ctx.siEchec(nettoye);
        throw new Error("échec");
      },
    });
    file.ajouter(nouveau(1));
    await file.attendreFin();
    expect(nettoye).toHaveBeenCalledOnce();
  });

  it("regroupe les mises à jour de progression mais publie chaque changement d'état", async () => {
    const etats: Travail["etat"][] = [];
    let majs = 0;
    const file = new FileTravaux({
      simultanes: () => 1,
      intervalleMaj: 1000,
      executer: async (ctx) => {
        for (let i = 0; i < 100; i++) ctx.progression(i / 100);
        return { sorties: [], controles: [] };
      },
      surMaj: (t) => {
        majs++;
        if (etats.at(-1) !== t.etat) etats.push(t.etat);
      },
    });
    file.ajouter(nouveau(1));
    await file.attendreFin();
    expect(etats).toEqual(["attente", "analyse", "ok"]);
    expect(majs).toBeLessThan(6);
  });

  it("retire les travaux terminés et ceux annulés en cours de route", async () => {
    const retires: string[] = [];
    const file = new FileTravaux({ simultanes: () => 1, executer: factice(300), surRetrait: (ids) => retires.push(...ids) });
    const a = file.ajouter(nouveau(1));
    await attendre(30);
    file.retirer([a.id]);
    await file.attendreFin();
    await attendre(10);
    expect(retires).toEqual([a.id]);
    expect(file.lister()).toHaveLength(0);
  });
});
