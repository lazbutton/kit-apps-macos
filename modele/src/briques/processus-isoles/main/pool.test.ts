/**
 * Processus de traitement isolés, simulés en mémoire : le protocole est réel (messages clonés, comme
 * entre deux processus), le « processus » peut être arrêté brutalement à tout moment.
 */
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Sorties } from "@briques/fichiers/main/fichiers";
import { FileTravaux } from "@briques/file-de-travaux/main/travaux";
import { erreurAnnulation } from "@principal/erreurs";
import { demarrerTravailleur } from "./coeur";
import type { TraitementIsole } from "./environnement";
import { PoolTravailleurs, type Lanceur, type OptionsPool } from "./pool";
import type { DepuisTravailleur, VersTravailleur } from "./protocole";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-pool-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Données que l'app joindrait au travail (préréglage, réglages…) : transmises telles quelles. */
const donnees = { prereglage: "copie", niveau: 6 };

function lanceurMemoire(traiter: TraitementIsole) {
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

function monter(traiter: TraitementIsole, options: OptionsPool = {}) {
  const sorties = new Sorties(path.join(fs.mkdtempSync(path.join(racine, "donnees-")), "temporaires.json"));
  const { lanceur, procs } = lanceurMemoire(traiter);
  const pool = new PoolTravailleurs(lanceur, sorties, { delaiArret: 150, ...options });
  const file = new FileTravaux({ simultanes: () => 2, executer: (ctx) => pool.executer(ctx, donnees) });
  const ajouter = (nom: string) => file.ajouter({ entree: path.join(racine, nom), taille: 1, prereglageId: "p", prereglageNom: "P", origine: "manuel" })!;
  return { sorties, pool, file, procs, ajouter };
}

/** Traitement qui écrit une vraie sortie par le protocole (réservation, temporaire, renommage). */
const ecrireSortie: TraitementIsole = async (ctx, _donnees, outils) => {
  ctx.etape("traitement", "Écriture");
  ctx.info("Durée", "0:46", { ligne: true });
  ctx.journal("début de l'écriture");
  const chemin = await outils.sorties.reserver(path.join(racine, "sorties"), path.basename(ctx.travail.entree), ".txt", "suffixe");
  const e = await outils.sorties.preparer(chemin, { tailleEstimee: 10 });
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

  it("la source n'est jamais rendue comme sortie : SOURCE en « remplacer », -2 en « suffixe »", async () => {
    const source = path.join(racine, "sources", "piste.wav");
    fs.mkdirSync(path.dirname(source), { recursive: true });
    fs.writeFileSync(source, "source");
    const { file, ajouter } = monter(async (ctx, _donnees, outils) => {
      const politique = ctx.travail.entree.endsWith("remplacer") ? "remplacer" : "suffixe";
      const chemin = await outils.sorties.reserver(path.dirname(source), "piste", ".wav", politique, [source]);
      const e = await outils.sorties.preparer(chemin);
      fs.writeFileSync(e.temporaire, "sortie");
      return { sorties: [await e.finaliser()], controles: [], resume: "" };
    });
    const remplacer = ajouter("remplacer");
    const suffixe = ajouter("suffixe");
    await file.attendreFin();
    expect(file.lire(remplacer.id)).toMatchObject({ etat: "erreur", codeErreur: "SOURCE" });
    expect(path.basename(file.lire(suffixe.id)!.sorties[0])).toBe("piste-2.wav");
    expect(fs.readFileSync(source, "utf8")).toBe("source");
  });

  it("finaliser() n'écrase pas un fichier apparu depuis la réservation : suffixe suivant ou EXISTE", async () => {
    const dossier = path.join(racine, "apparu");
    const { file, ajouter } = monter(async (ctx, _donnees, outils) => {
      const politique = path.basename(ctx.travail.entree) as "suffixe" | "ignorer";
      const chemin = await outils.sorties.reserver(dossier, politique, ".txt", politique);
      const e = await outils.sorties.preparer(chemin);
      ctx.siEchec(e.abandonner);
      fs.writeFileSync(e.temporaire, "app");
      fs.writeFileSync(chemin, "autre"); // une autre app écrit le même nom entre-temps
      return { sorties: [await e.finaliser()], controles: [], resume: "" };
    });
    const suffixe = ajouter("suffixe");
    const ignorer = ajouter("ignorer");
    await file.attendreFin();
    expect(path.basename(file.lire(suffixe.id)!.sorties[0])).toBe("suffixe-2.txt");
    expect(file.lire(ignorer.id)).toMatchObject({ etat: "erreur", codeErreur: "EXISTE" });
    expect(fs.readdirSync(dossier).sort()).toEqual(["ignorer.txt", "suffixe-2.txt", "suffixe.txt"]);
    expect(fs.readFileSync(path.join(dossier, "suffixe.txt"), "utf8")).toBe("autre");
  });

  it("arrêt brutal pendant un travail : erreur claire, temporaire supprimé, nom libéré, nouveau processus", async () => {
    let temporaire = "";
    const { file, procs, sorties, ajouter } = monter(async (ctx, _donnees, outils) => {
      if (ctx.travail.entree.endsWith("second")) return ecrireSortie(ctx, _donnees, outils);
      const chemin = await outils.sorties.reserver(path.join(racine, "plantage"), "x", ".wav", "suffixe");
      const e = await outils.sorties.preparer(chemin);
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
