/**
 * Conversions pour l'écoute, avec un afconvert simulé (temps et tailles maîtrisés) : arrêt quand plus personne
 * n'attend, une seule écoute à la fois, place bornée. Le vrai afconvert est essayé dans ecoute.test.ts.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Ecoute } from "./ecoute";

interface Lancement {
  entree: string;
  sortie: string;
  signal?: AbortSignal;
  finir: () => void;
}

// afconvert simulé : la sortie se remplit à moitié, puis attend finir() (ou part tout de suite si !bloquer)
const simule = vi.hoisted(() => ({ bloquer: true, taille: 100, lancements: [] as Lancement[] }));

vi.mock("@briques/outils-externes/main/processus", () => ({
  executer: (_commande: string, o: { args: string[]; signal?: AbortSignal }) =>
    new Promise((ok, echec) => {
      const annulation = () => echec(Object.assign(new Error("Opération annulée"), { name: "AbortError" }));
      if (o.signal?.aborted) return annulation();
      const [entree, sortie] = o.args.slice(-2);
      fs.writeFileSync(sortie, Buffer.alloc(simule.taille / 2));
      const finir = () => {
        fs.writeFileSync(sortie, Buffer.alloc(simule.taille));
        ok({ code: 0, signal: null, sortie: "", erreurs: "", dureeMs: 0 });
      };
      o.signal?.addEventListener("abort", annulation, { once: true });
      simule.lancements.push({ entree, sortie, signal: o.signal, finir });
      if (!simule.bloquer) finir();
    }),
}));

describe("Ecoute : conversions pour l'écoute (afconvert simulé)", () => {
  const ecoutes: Ecoute[] = [];
  const dossiers: string[] = [];
  afterEach(async () => {
    for (const e of ecoutes.splice(0)) await e.nettoyer();
    for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
    simule.lancements.length = 0;
    simule.bloquer = true;
  });

  const preparer = (placeConversions?: number) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-test-"));
    dossiers.push(d);
    const e = new Ecoute({ cache: null, prefixe: "kit-test-conversions-", placeConversions });
    ecoutes.push(e);
    const son = (nom: string) => {
      const f = path.join(d, nom);
      fs.writeFileSync(f, nom);
      return f;
    };
    return { e, son };
  };
  const lancees = (n: number) => vi.waitFor(() => expect(simule.lancements).toHaveLength(n));
  const adresse = new URL("apercu://f/x");

  it("arrête une conversion dont plus personne n'attend le résultat, et efface son fichier partiel", async () => {
    const { e, son } = preparer();
    const a = son("a.aif");
    const premier = new AbortController();
    const second = new AbortController();
    const p1 = e.lisible(a, false, premier.signal);
    const p2 = e.lisible(a, false, second.signal);
    // une seule conversion pour les deux demandes
    await lancees(1);
    const { sortie, signal } = simule.lancements[0];
    expect(fs.statSync(sortie).size).toBe(50);
    premier.abort();
    await expect(p1).rejects.toMatchObject({ name: "AbortError" });
    // l'autre demande l'attend encore
    expect(signal?.aborted).toBe(false);
    second.abort();
    await expect(p2).rejects.toMatchObject({ name: "AbortError" });
    expect(signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(fs.existsSync(sortie)).toBe(false));
    // redemandée : convertie à nouveau, sous un autre nom
    const p3 = e.lisible(a);
    await lancees(2);
    simule.lancements[1].finir();
    const s3 = await p3;
    expect(s3).not.toBe(sortie);
    expect(fs.statSync(s3).size).toBe(100);
  });

  it("une seule écoute à la fois : le lecteur qui demande un autre fichier abandonne la conversion du précédent", async () => {
    const { e, son } = preparer();
    const a = son("a.aif");
    const b = son("b.caf");
    const w = son("c.wav");
    const pa = e.source(a, adresse);
    await lancees(1);
    const conversionA = simule.lancements[0];
    const pb = e.source(b, adresse);
    await expect(pa).rejects.toMatchObject({ name: "AbortError" });
    expect(conversionA.signal?.aborted).toBe(true);
    await vi.waitFor(() => expect(fs.existsSync(conversionA.sortie)).toBe(false));
    await lancees(2);
    // une demande directe (lisible) n'est pas celle du lecteur : elle garde sa conversion
    const direct = e.lisible(a);
    await lancees(3);
    // un WAV est servi tel quel ; la conversion de B, que le lecteur ne veut plus, s'arrête
    expect(e.source(w, adresse)).toBe(w);
    await expect(pb).rejects.toMatchObject({ name: "AbortError" });
    expect(simule.lancements[1].signal?.aborted).toBe(true);
    expect(simule.lancements[2].signal?.aborted).toBe(false);
    simule.lancements[2].finir();
    expect(fs.statSync(await direct).size).toBe(100);
    // ?convertir : même un format lu par Chromium
    simule.bloquer = false;
    expect(await e.source(w, new URL("apercu://f/x?convertir"))).not.toBe(w);
  });

  it("borne la place des conversions gardées : les moins récemment demandées sont effacées", async () => {
    simule.bloquer = false;
    const { e, son } = preparer(250);
    const [a, b, c] = ["a.aif", "b.aif", "c.aif"].map(son);
    const sa = await e.lisible(a);
    const sb = await e.lisible(b);
    // déjà convertie : rien n'est relancé, et elle devient la plus récente
    expect(await e.lisible(a)).toBe(sa);
    expect(simule.lancements).toHaveLength(2);
    // 300 octets > 250 : B, la moins récemment demandée, est effacée
    const sc = await e.lisible(c);
    expect([sa, sb, sc].map((f) => fs.existsSync(f))).toEqual([true, false, true]);
    // B redemandée : reconvertie ; A est maintenant la plus ancienne
    const sb2 = await e.lisible(b);
    expect(simule.lancements).toHaveLength(4);
    expect([sa, sc, sb2].map((f) => fs.existsSync(f))).toEqual([false, true, true]);
  });

  it("garde la dernière conversion même plus grande que la place permise", async () => {
    simule.bloquer = false;
    const { e, son } = preparer(50);
    const sa = await e.lisible(son("a.aif"));
    expect(fs.existsSync(sa)).toBe(true);
    const sb = await e.lisible(son("b.aif"));
    expect([fs.existsSync(sa), fs.existsSync(sb)]).toEqual([false, true]);
  });

  it("nettoyer() arrête les conversions en cours et efface tout", async () => {
    const { e, son } = preparer();
    const p = e.lisible(son("a.aif"));
    await lancees(1);
    const { sortie, signal } = simule.lancements[0];
    const rejet = expect(p).rejects.toMatchObject({ name: "AbortError" });
    await e.nettoyer();
    await rejet;
    expect(signal?.aborted).toBe(true);
    expect(fs.existsSync(path.dirname(sortie))).toBe(false);
  });
});
