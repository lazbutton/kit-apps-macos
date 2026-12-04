import { describe, expect, it, vi } from "vitest";
import type { BilanLot, Travail } from "../commun/types";
import { ErreurApp } from "@principal/erreurs";
import { erreurAnnulation } from "@briques/outils-externes/main/processus";
import { FileTravaux, type ContexteTravail, type DonneesFile, type OptionsFile, type ResultatTravail } from "./travaux";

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

const nouveau = (n: number, prereglageId = "p") => ({ entree: `/tmp/f${n}`, taille: 10, prereglageId, prereglageNom: "P", origine: "manuel" as const });

function file(options: Partial<OptionsFile> & Pick<OptionsFile, "executer">): FileTravaux {
  return new FileTravaux({ simultanes: () => 1, ...options });
}

/** Stockage en mémoire, comme travaux.json. */
function stockageMemoire(initial?: DonneesFile) {
  let donnees = initial;
  return { charger: () => donnees && structuredClone(donnees), enregistrer: (d: DonneesFile) => (donnees = structuredClone(d)), lire: () => donnees };
}

describe("file de travaux", () => {
  it("respecte la concurrence et termine le lot avec un bilan", async () => {
    let actifsMax = 0;
    let actifs = 0;
    const bilans: BilanLot[] = [];
    const f = file({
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
    for (let i = 0; i < 5; i++) f.ajouter(nouveau(i));
    await f.attendreFin();
    expect(actifsMax).toBe(2);
    expect(f.lister().every((t) => t.etat === "ok")).toBe(true);
    expect(bilans).toHaveLength(1);
    expect(bilans[0]).toMatchObject({ total: 5, ok: 5, erreur: 0 });
  });

  it("refuse un doublon (même fichier, même préréglage, pas encore terminé)", () => {
    const f = file({ executer: factice(100) });
    expect(f.ajouter(nouveau(1))).not.toBeNull();
    expect(f.ajouter(nouveau(1))).toBeNull();
    expect(f.ajouter(nouveau(1, "autre"))).not.toBeNull();
    f.annulerTout();
  });

  it("annule un travail en attente et un travail en cours", async () => {
    const f = file({ executer: factice(400) });
    const a = f.ajouter(nouveau(1))!;
    const b = f.ajouter(nouveau(2))!;
    await attendre(50);
    expect(f.lire(a.id)?.etat).toBe("traitement");
    f.annuler(b.id);
    f.annuler(a.id);
    await f.attendreFin();
    expect(f.lire(a.id)?.etat).toBe("annule");
    expect(f.lire(b.id)?.etat).toBe("annule");
  });

  it("une exception donne l'état erreur avec un message et un code ; le pire contrôle donne l'état final", async () => {
    const f = file({
      simultanes: () => 3,
      executer: async (ctx) => {
        if (ctx.travail.entree.endsWith("1")) throw new ErreurApp("outil introuvable", "OUTIL");
        if (ctx.travail.entree.endsWith("4")) throw Object.assign(new Error("ENOENT"), { code: "ENOENT", path: "/x/disparu.wav" });
        return factice(10, ctx.travail.entree.endsWith("2") ? "attention" : "ok")(ctx);
      },
    });
    const [a, b, c, d] = [1, 2, 3, 4].map((n) => f.ajouter(nouveau(n))!);
    await f.attendreFin();
    expect(f.lire(a.id)).toMatchObject({ etat: "erreur", erreur: "outil introuvable", codeErreur: "OUTIL" });
    expect(f.lire(b.id)?.etat).toBe("attention");
    expect(f.lire(c.id)?.etat).toBe("ok");
    expect(f.lire(d.id)).toMatchObject({ etat: "erreur", codeErreur: "ENOENT" });
    expect(f.lire(d.id)?.erreur).toMatch(/« disparu\.wav ».*déplacé/);
    expect(f.lire(a.id)?.journal.join("\n")).toMatch(/Erreur \(OUTIL\)/);
  });

  it("retente une erreur passagère, puis abandonne après le nombre réglé", async () => {
    let essais = 0;
    const f = file({
      tentatives: () => 2,
      delaiTentative: 20,
      executer: async () => {
        essais++;
        throw new ErreurApp("volume indisponible", "RESEAU", { transitoire: true });
      },
    });
    const t = f.ajouter(nouveau(1))!;
    await f.attendreFin();
    expect(essais).toBe(3);
    expect(f.lire(t.id)).toMatchObject({ etat: "erreur", tentative: 3, codeErreur: "RESEAU" });
    expect(f.lire(t.id)?.journal.filter((l) => l.includes("nouvelle tentative"))).toHaveLength(2);
  });

  it("une erreur passagère qui disparaît : le travail réussit à la tentative suivante", async () => {
    let essais = 0;
    const f = file({
      tentatives: () => 3,
      delaiTentative: 10,
      executer: async (ctx) => {
        if (++essais === 1) throw Object.assign(new Error("EBUSY"), { code: "EBUSY" });
        return factice(10)(ctx);
      },
    });
    const t = f.ajouter(nouveau(1))!;
    await f.attendreFin();
    expect(f.lire(t.id)).toMatchObject({ etat: "ok", tentative: 2 });
  });

  it("arrête un travail sans activité (chien de garde)", async () => {
    const f = file({
      inactivite: () => 150,
      executer: (ctx) =>
        new Promise((_ok, ko) => {
          ctx.etape("traitement");
          ctx.signal.addEventListener("abort", () => ko(erreurAnnulation()));
        }),
    });
    const t = f.ajouter(nouveau(1))!;
    await f.attendreFin();
    expect(f.lire(t.id)).toMatchObject({ etat: "erreur", codeErreur: "INACTIVITE" });
  });

  it("un travail qui donne des signes de vie n'est pas arrêté", async () => {
    const f = file({
      inactivite: () => 100,
      executer: async (ctx) => {
        for (let i = 0; i < 8; i++) {
          await attendre(40);
          ctx.battement();
        }
        return { sorties: [], controles: [] };
      },
    });
    const t = f.ajouter(nouveau(1))!;
    await f.attendreFin();
    expect(f.lire(t.id)?.etat).toBe("ok");
  });

  it("pause : rien ne démarre ; reprise : la file repart", async () => {
    const f = file({ executer: factice(20) });
    f.mettreEnPause(true);
    const t = f.ajouter(nouveau(1))!;
    await attendre(60);
    expect(f.lire(t.id)?.etat).toBe("attente");
    expect(f.etat().enPause).toBe(true);
    f.mettreEnPause(false);
    await f.attendreFin();
    expect(f.lire(t.id)?.etat).toBe("ok");
  });

  it("traite en premier les travaux priorisés", async () => {
    const ordre: string[] = [];
    const f = file({
      executer: async (ctx) => {
        ordre.push(ctx.travail.entree);
        return { sorties: [], controles: [] };
      },
    });
    f.mettreEnPause(true);
    const ids = [1, 2, 3, 4].map((n) => f.ajouter(nouveau(n))!.id);
    f.prioriser([ids[3], ids[2]]);
    f.mettreEnPause(false);
    await f.attendreFin();
    expect(ordre).toEqual(["/tmp/f4", "/tmp/f3", "/tmp/f1", "/tmp/f2"]);
    expect(f.lister().map((t) => t.entree)).toEqual(["/tmp/f4", "/tmp/f3", "/tmp/f1", "/tmp/f2"]);
  });

  it("relance un travail terminé à sa place, avec un autre préréglage, et les échecs d'un coup", async () => {
    let echouer = true;
    const f = file({
      simultanes: () => 2,
      executer: async (ctx) => {
        if (echouer) throw new ErreurApp("raté", "X");
        return factice(10)(ctx);
      },
    });
    const a = f.ajouter(nouveau(1))!;
    const b = f.ajouter(nouveau(2))!;
    await f.attendreFin();
    expect(f.lister().every((t) => t.etat === "erreur")).toBe(true);
    echouer = false;
    f.relancer(a.id, { id: "q", nom: "Q" });
    expect(f.relancerEchecs()).toBe(1);
    await f.attendreFin();
    expect(f.lister().map((t) => t.id)).toEqual([a.id, b.id]);
    expect(f.lire(a.id)).toMatchObject({ etat: "ok", prereglageId: "q", erreur: null, codeErreur: null });
    expect(f.lire(b.id)?.etat).toBe("ok");
  });

  it("exécute les nettoyages d'un travail qui échoue", async () => {
    const nettoye = vi.fn();
    const f = file({
      executer: async (ctx) => {
        ctx.siEchec(nettoye);
        throw new Error("échec");
      },
    });
    f.ajouter(nouveau(1));
    await f.attendreFin();
    expect(nettoye).toHaveBeenCalledOnce();
  });

  it("regroupe les mises à jour de progression mais publie chaque changement d'état", async () => {
    const etats: Travail["etat"][] = [];
    let majs = 0;
    const f = file({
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
    f.ajouter(nouveau(1));
    await f.attendreFin();
    expect(etats).toEqual(["attente", "analyse", "ok"]);
    expect(majs).toBeLessThan(6);
  });

  it("retire les travaux terminés et ceux annulés en cours de route ; l'historique est borné", async () => {
    const retires: string[] = [];
    const f = file({ executer: factice(200), surRetrait: (ids) => retires.push(...ids) });
    const a = f.ajouter(nouveau(1))!;
    await attendre(30);
    f.retirer([a.id]);
    await f.attendreFin();
    await attendre(10);
    expect(retires).toEqual([a.id]);
    expect(f.lister()).toHaveLength(0);

    const g = file({ historique: () => 2, executer: factice(5) });
    for (let i = 0; i < 5; i++) g.ajouter(nouveau(i));
    await g.attendreFin();
    expect(g.lister().map((t) => t.entree)).toEqual(["/tmp/f3", "/tmp/f4"]);
  });

  it("un lot plus grand que l'historique garde tous ses travaux jusqu'à sa fin : bilan exact, échecs relançables", async () => {
    // 12 fichiers, historique de 5, les 3 premiers en erreur ; le dernier attend qu'on le libère
    let liberer = () => {};
    const bloque = new Promise<void>((r) => (liberer = r));
    let echouer = true;
    let executes = 0;
    const bilans: BilanLot[] = [];
    let erreursAuBilan = -1;
    const stockage = stockageMemoire();
    const f = file({
      historique: () => 5,
      stockage,
      executer: async (ctx) => {
        const n = Number(ctx.travail.entree.slice("/tmp/f".length));
        if (n === 11) await bloque;
        executes++;
        if (echouer && n < 3) throw new ErreurApp("raté", "X");
        return { sorties: [], controles: [] };
      },
      surFinDeLot: (b) => bilans.push(b),
    });
    for (let i = 0; i < 12; i++) f.ajouter(nouveau(i));
    while (executes < 11) await attendre(5);
    await attendre(5);

    // en plein lot : rien n'a été élagué, le compteur compte tout le lot
    expect(f.lister()).toHaveLength(12);
    expect(f.etat().lot).toMatchObject({ total: 12, termines: 11 });
    f.enregistrerMaintenant(); // l'app « plante » ici : le lot est gardé entier sur disque
    expect(stockage.lire()?.travaux.filter((t) => t.etat === "erreur")).toHaveLength(3);
    expect(stockage.lire()?.travaux).toHaveLength(12);

    // au lancement suivant, l'historique réglé s'applique ; le travail interrompu reprend
    const relancee = file({ historique: () => 5, executer: () => new Promise(() => {}), stockage });
    expect(relancee.lister()).toHaveLength(6);
    expect(relancee.lister().filter((t) => t.reprise)).toHaveLength(1);
    relancee.annulerTout();

    // les échecs du début sont retrouvés et relancés dans le lot en cours
    echouer = false;
    expect(f.relancerEchecs()).toBe(3);
    liberer();
    await f.attendreFin();
    expect(bilans).toHaveLength(1);
    expect(bilans[0]).toMatchObject({ total: 12, ok: 12, erreur: 0 });
    // le lot fini rentre dans l'historique
    expect(f.lister()).toHaveLength(5);

    // sans relance : le bilan compte les erreurs du début, encore là quand il est donné
    let echouerG = true;
    const stockageG = stockageMemoire();
    const g = file({
      historique: () => 5,
      stockage: stockageG,
      executer: async (ctx) => {
        if (echouerG && Number(ctx.travail.entree.slice("/tmp/f".length)) < 3) throw new ErreurApp("raté", "X");
        return { sorties: [], controles: [] };
      },
      surFinDeLot: (b) => {
        bilans.push(b);
        erreursAuBilan = g.lister().filter((t) => t.etat === "erreur").length;
      },
    });
    for (let i = 0; i < 12; i++) g.ajouter(nouveau(i));
    await g.attendreFin();
    expect(bilans[1]).toMatchObject({ total: 12, ok: 9, erreur: 3 });
    expect(erreursAuBilan).toBe(3);
    // le lot fini rentre dans l'historique, les erreurs en dernier : toujours là après la fin du lot
    expect(g.lister().map((t) => t.entree)).toEqual(["/tmp/f0", "/tmp/f1", "/tmp/f2", "/tmp/f10", "/tmp/f11"]);
    g.enregistrerMaintenant();
    expect(stockageG.lire()?.travaux.filter((t) => t.etat === "erreur")).toHaveLength(3);
    // et au lancement suivant
    const relanceeG = file({ historique: () => 5, executer: () => new Promise(() => {}), stockage: stockageG });
    expect(relanceeG.lister().filter((t) => t.etat === "erreur")).toHaveLength(3);
    relanceeG.annulerTout();
    echouerG = false;
    expect(g.relancerEchecs()).toBe(3);
    await g.attendreFin();
    expect(bilans[2]).toMatchObject({ total: 3, ok: 3, erreur: 0 });
    expect(g.lister()).toHaveLength(5);
    expect(g.lister().filter((t) => t.etat === "erreur")).toHaveLength(0);
  });

  it("l'historique retire les erreurs en dernier, sans dépasser la limite", async () => {
    // 6 fichiers, historique de 2, les 3 premiers en erreur : les 2 erreurs les plus récentes restent
    const g = file({
      historique: () => 2,
      executer: async (ctx) => {
        if (Number(ctx.travail.entree.slice("/tmp/f".length)) < 3) throw new ErreurApp("raté", "X");
        return { sorties: [], controles: [] };
      },
    });
    for (let i = 0; i < 6; i++) g.ajouter(nouveau(i));
    await g.attendreFin();
    expect(g.lister().map((t) => t.entree)).toEqual(["/tmp/f1", "/tmp/f2"]);
  });

  it("garde la file sur disque : un arrêt brutal pendant un travail le fait reprendre au lancement", async () => {
    const stockage = stockageMemoire();
    const f = file({ executer: () => new Promise(() => {}), stockage });
    const t = f.ajouter(nouveau(1))!;
    f.ajouter(nouveau(2));
    await attendre(30);
    f.enregistrerMaintenant(); // l'app « plante » ici : rien d'autre n'est écrit
    expect(stockage.lire()?.travaux.map((x) => x.etat)).toEqual(["analyse", "attente"]);

    const relancee = file({ simultanes: () => 2, executer: factice(10), stockage });
    await relancee.attendreFin();
    expect(relancee.lire(t.id)).toMatchObject({ etat: "ok", reprise: true });
    expect(relancee.lire(t.id)?.journal.join("\n")).toMatch(/arrêt brutal/);
    expect(relancee.lister().map((x) => x.etat)).toEqual(["ok", "ok"]);
  });

  it("écrit la file sur disque pendant un long travail, même si sa progression change sans cesse", async () => {
    const stockage = stockageMemoire();
    const f = file({
      stockage,
      intervalleEnregistrement: 100,
      executer: async (ctx) => {
        ctx.etape("traitement");
        for (let i = 0; i < 80; i++) {
          ctx.progression(i / 80);
          await attendre(10);
        }
        return { sorties: [], controles: [] };
      },
    });
    f.ajouter(nouveau(1));
    await attendre(400);
    expect(stockage.lire()?.travaux[0]?.etat).toBe("traitement");
    await f.attendreFin();
    await attendre(150);
    expect(stockage.lire()?.travaux[0]?.etat).toBe("ok");
  });

  it("fermeture : les travaux en cours s'arrêtent et sont gardés pour la reprise ; ou annulés si la reprise est désactivée", async () => {
    const stockage = stockageMemoire();
    const f = file({ executer: factice(2000), stockage });
    const t = f.ajouter(nouveau(1))!;
    await attendre(50);
    await f.fermer();
    expect(stockage.lire()?.travaux[0]).toMatchObject({ id: t.id, etat: "attente", reprise: true });

    const sansReprise = file({ reprendre: () => false, executer: factice(10), stockage });
    expect(sansReprise.lire(t.id)?.etat).toBe("annule");
  });
});
