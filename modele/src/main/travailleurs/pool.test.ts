/**
 * Processus de traitement isolés, simulés en mémoire : le protocole est réel (messages clonés, comme
 * entre deux processus), le « processus » peut être arrêté brutalement à tout moment.
 */
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { SCHEMA_REGLAGES } from "@commun/reglages";
import { valeurParDefaut } from "@commun/schema";
import type { FonctionTraitement } from "../environnement";
import { Sorties } from "../fichiers";
import { prereglagesIntegres } from "../prereglages";
import { erreurAnnulation } from "../processus";
import { FileTravaux } from "../travaux";
import { demarrerTravailleur } from "./coeur";
import { PoolTravailleurs, type Lanceur, type OptionsPool } from "./pool";
import type { DepuisTravailleur, VersTravailleur } from "./protocole";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-pool-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const prereglage = prereglagesIntegres().prereglages[0];
const reglages = valeurParDefaut(SCHEMA_REGLAGES);

function lanceurMemoire(traiter: FonctionTraitement) {
  const procs: Array<{ arreter: (code: number | null) => void; vivant: () => boolean }> = [];
  const lanceur: Lanceur = () => {
    const versT = new EventEmitter();
    const depuisT = new EventEmitter();
    let vivant = true;
    const livrer = (cible: EventEmitter, m: unknown) => setImmediate(() => vivant && cible.emit("m", structuredClone(m)));
    demarrerTravailleur({ envoyer: (m: DepuisTravailleur) => livrer(depuisT, m), recevoir: (fn) => versT.on("m", fn) }, traiter);
    const arreter = (code: number | null) => {
      if (!vivant) return;
      vivant = false;
      setImmediate(() => depuisT.emit("sortie", code));
    };
    procs.push({ arreter, vivant: () => vivant });
    return {
      envoyer: (m: VersTravailleur) => livrer(versT, m),
      surMessage: (fn) => depuisT.on("m", fn),
      surSortie: (fn) => depuisT.once("sortie", fn),
      tuer: () => arreter(null),
    };
  };
  return { lanceur, procs };
}

function monter(traiter: FonctionTraitement, options: OptionsPool = {}) {
  const sorties = new Sorties(path.join(fs.mkdtempSync(path.join(racine, "donnees-")), "temporaires.json"));
  const { lanceur, procs } = lanceurMemoire(traiter);
  const pool = new PoolTravailleurs(lanceur, sorties, { delaiArret: 150, ...options });
  const file = new FileTravaux({ simultanes: () => 2, executer: (ctx) => pool.executer(ctx, prereglage, reglages) });
  const ajouter = (nom: string) => file.ajouter({ entree: path.join(racine, nom), taille: 1, prereglageId: "p", prereglageNom: "P", origine: "manuel" })!;
  return { sorties, pool, file, procs, ajouter };
}

/** Traitement qui écrit une vraie sortie par le protocole (réservation, temporaire, renommage). */
const ecrireSortie: FonctionTraitement = async (ctx, _p, env) => {
  ctx.etape("traitement", "Écriture");
  ctx.info("Durée", "0:46", { ligne: true });
  ctx.journal("début de l'écriture");
  const chemin = await env.sorties.reserver(path.join(racine, "sorties"), path.basename(ctx.travail.entree), ".txt", "suffixe");
  const e = await env.sorties.preparer(chemin, { tailleEstimee: 10 });
  fs.writeFileSync(e.temporaire, "contenu");
  ctx.progression(0.5);
  return { sorties: [await e.finaliser()], controles: [{ id: "ok", libelle: "OK", niveau: "ok" }], resume: "écrit" };
};

describe("processus de traitement isolés", () => {
  it("exécutent le travail et relaient étapes, infos, journal et sorties", async () => {
    const { file, ajouter } = monter(ecrireSortie);
    const t = ajouter("un");
    await file.attendreFin();
    const fini = file.lire(t.id)!;
    expect(fini).toMatchObject({ etat: "ok", resume: "écrit", infos: [{ libelle: "Durée", valeur: "0:46", ligne: true }] });
    expect(fs.readFileSync(fini.sorties[0], "utf8")).toBe("contenu");
    expect(fini.journal.join("\n")).toMatch(/début de l'écriture/);
  });

  it("deux travaux parallèles ne prennent jamais le même nom de sortie", async () => {
    const { file, ajouter } = monter(ecrireSortie);
    const a = ajouter("meme");
    const b = ajouter(path.join("autre", "meme"));
    await file.attendreFin();
    const noms = [file.lire(a.id)!, file.lire(b.id)!].map((t) => path.basename(t.sorties[0])).sort();
    expect(noms).toEqual(["meme-2.txt", "meme.txt"]);
  });

  it("arrêt brutal pendant un travail : erreur claire, temporaire supprimé, nom libéré, nouveau processus", async () => {
    let temporaire = "";
    const { file, procs, sorties, ajouter } = monter(async (ctx, _p, env) => {
      if (ctx.travail.entree.endsWith("second")) return ecrireSortie(ctx, _p, env);
      const chemin = await env.sorties.reserver(path.join(racine, "plantage"), "x", ".wav", "suffixe");
      const e = await env.sorties.preparer(chemin);
      temporaire = e.temporaire;
      fs.writeFileSync(temporaire, "partiel");
      return new Promise(() => {}); // il « plante » avant de finir
    });
    const t = ajouter("premier");
    await attendre(100);
    expect(fs.existsSync(temporaire)).toBe(true);
    procs[0].arreter(134);
    await attendre(100);
    expect(file.lire(t.id)).toMatchObject({ etat: "erreur", codeErreur: "ARRET_BRUTAL" });
    expect(fs.existsSync(temporaire)).toBe(false);
    expect(await sorties.reserver(path.join(racine, "plantage"), "x", ".wav", "suffixe")).toBe(path.join(racine, "plantage", "x.wav"));
    const second = ajouter("second");
    await file.attendreFin();
    expect(file.lire(second.id)?.etat).toBe("ok");
    expect(procs.length).toBe(2);
  });

  it("annulation : un traitement qui coopère s'arrête vite et son processus resert", async () => {
    const { file, procs, ajouter } = monter(
      (ctx) =>
        new Promise((_ok, ko) => {
          ctx.etape("traitement");
          ctx.signal.addEventListener("abort", () => ko(erreurAnnulation()));
        }),
    );
    const t = ajouter("long");
    await attendre(60);
    file.annuler(t.id);
    await file.attendreFin();
    expect(file.lire(t.id)?.etat).toBe("annule");
    expect(procs[0].vivant()).toBe(true);
  });

  it("annulation : un traitement bloqué est arrêté de force après le délai", async () => {
    const { file, procs, ajouter } = monter(() => new Promise(() => {}));
    const t = ajouter("bloque");
    await attendre(60);
    const debut = Date.now();
    file.annuler(t.id);
    await file.attendreFin();
    expect(file.lire(t.id)?.etat).toBe("annule");
    expect(Date.now() - debut).toBeLessThan(1000);
    expect(procs[0].vivant()).toBe(false);
  });

  it("renouvelle un processus après le nombre de travaux réglé", async () => {
    const { file, procs, ajouter } = monter(ecrireSortie, { recyclerApres: 2 });
    for (const n of ["r1", "r2", "r3"]) {
      ajouter(n);
      await file.attendreFin();
    }
    expect(procs.length).toBe(2);
    expect(procs[0].vivant()).toBe(false);
  });
});
