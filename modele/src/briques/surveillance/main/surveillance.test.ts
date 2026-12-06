import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { EtatSurveillance } from "../commun/types";
import { copieFinderEnCours, MemoireTraites, Surveillance, typeDeVolume, type OptionsSurveillance } from "./surveillance";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-surveillance-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Attend qu'une condition soit vraie (au plus `delaiMs`). */
async function attendreQue(condition: () => boolean, delaiMs = 10_000): Promise<void> {
  const fin = Date.now() + delaiMs;
  while (!condition() && Date.now() < fin) await attendre(50);
}
const dossier = (nom: string) => {
  const d = path.join(racine, nom);
  fs.mkdirSync(d, { recursive: true });
  return d;
};

function surveillance(recus: string[], options: Partial<OptionsSurveillance> = {}, etats: EtatSurveillance[] = []) {
  return new Surveillance({
    accepte: (c) => c.endsWith(".wav"),
    ignore: (c, d) => path.relative(d, c).split(path.sep).includes("Traités") || c.includes("_RADIO"),
    surFichier: (c) => void recus.push(path.basename(c)),
    surEtat: (e) => etats.push(e),
    memoire: new MemoireTraites(null),
    stabiliteMs: () => 300,
    ...options,
  });
}

describe("dossier surveillé", () => {
  it("traite un fichier une fois stable, une seule fois, et ignore les sorties et les fichiers déjà là", async () => {
    const d = dossier("base");
    fs.writeFileSync(path.join(d, "déjà là.wav"), "x");
    const recus: string[] = [];
    const s = surveillance(recus);
    await s.demarrer(d, "p");
    await attendre(300);

    // Un export qui s'écrit en plusieurs fois n'est lu qu'à la fin.
    const export_ = path.join(d, "export en cours.wav");
    fs.writeFileSync(export_, "a");
    for (let i = 0; i < 4; i++) {
      await attendre(100);
      fs.appendFileSync(export_, "b");
    }
    expect(recus).toEqual([]);

    fs.mkdirSync(path.join(d, "Traités"));
    fs.writeFileSync(path.join(d, "Traités", "sortie.wav"), "x");
    fs.writeFileSync(path.join(d, "export_RADIO.wav"), "x");
    fs.writeFileSync(path.join(d, "notes.txt"), "x");
    await attendre(1500);
    expect(recus).toEqual(["export en cours.wav"]);

    // Même fichier (chemin, taille, date) : pas de second traitement, même si le système signale un changement.
    fs.utimesSync(export_, fs.statSync(export_).atime, fs.statSync(export_).mtime);
    await attendre(800);
    expect(recus).toHaveLength(1);
    // Une sortie qui change (écrite en plusieurs fois) reste ignorée : pas de boucle.
    fs.appendFileSync(path.join(d, "export_RADIO.wav"), "y");
    fs.appendFileSync(path.join(d, "Traités", "sortie.wav"), "y");
    await attendre(800);
    expect(recus).toHaveLength(1);
    expect(s.etat()).toMatchObject({ active: true, dossier: d, traites: 1, mode: "natif", erreur: null });
    await s.arreter();
    expect(s.etat().active).toBe(false);
  });

  it("traite les fichiers déjà présents si on le demande (reprise au lancement), sans doublon", async () => {
    const d = dossier("existants");
    fs.writeFileSync(path.join(d, "arrivé pendant la fermeture.wav"), "x");
    const memoire = new MemoireTraites(null);
    const recus: string[] = [];
    const s = surveillance(recus, { memoire });
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(1200);
    expect(recus).toEqual(["arrivé pendant la fermeture.wav"]);
    await s.arreter();
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(1000);
    expect(recus).toHaveLength(1);
    await s.arreter();
  });

  it("dossier disparu (volume déconnecté) : signalé, puis reprise automatique à son retour", async () => {
    const d = dossier("volume");
    const ailleurs = path.join(racine, "volume-debranche");
    const recus: string[] = [];
    const etats: EtatSurveillance[] = [];
    const s = surveillance(recus, { intervalleSante: 100 }, etats);
    await s.demarrer(d, "p");
    await attendre(200);
    fs.renameSync(d, ailleurs);
    await attendre(400);
    expect(s.etat().erreur).toMatch(/introuvable/);
    fs.writeFileSync(path.join(ailleurs, "copié pendant l'absence.wav"), "x");
    fs.renameSync(ailleurs, d);
    await attendre(1500);
    expect(s.etat()).toMatchObject({ active: true, erreur: null });
    expect(recus).toEqual(["copié pendant l'absence.wav"]);
    await s.arreter();
  });

  it("reprise au lancement sur un volume pas encore monté : attend le dossier, puis traite ce qu'il contient", async () => {
    const d = path.join(racine, "nas-pas-encore-monte");
    const recus: string[] = [];
    const s = surveillance(recus, { intervalleSante: 100 });
    await expect(s.demarrer(d, "p")).rejects.toThrow(/introuvable/);
    await s.demarrer(d, "p", { existants: "traiter", attendre: true });
    expect(s.etat()).toMatchObject({ active: true, dossier: d, mode: null });
    expect(s.etat().erreur).toMatch(/introuvable/);
    fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, "déjà sur le NAS.wav"), "x");
    await attendre(1500);
    expect(s.etat()).toMatchObject({ active: true, erreur: null, mode: "natif" });
    expect(recus).toEqual(["déjà sur le NAS.wav"]);
    await s.arreter();
  });

  it("scrutation (volumes réseau) : les fichiers sont trouvés sans événement du système", async () => {
    const d = dossier("reseau");
    const recus: string[] = [];
    const s = surveillance(recus, { scrutation: () => "toujours" });
    await s.demarrer(d, "p");
    expect(s.etat().mode).toBe("scrutation");
    await attendre(300);
    fs.writeFileSync(path.join(d, "sur le NAS.wav"), "x");
    await attendre(3500);
    expect(recus).toEqual(["sur le NAS.wav"]);
    await s.arreter();
  });

  it("copie qui marque une pause (SMB) : la version complète est traitée, une seule fois", async () => {
    const d = dossier("pause");
    const tailles: number[] = [];
    const s = surveillance([], { surFichier: (_c, taille) => void tailles.push(taille) });
    await s.demarrer(d, "p");
    await attendre(300);
    const f = path.join(d, "copie réseau.wav");
    fs.writeFileSync(f, Buffer.alloc(1000));
    await attendre(800); // pause plus longue que la stabilité : la version partielle est lue
    expect(tailles).toEqual([1000]);
    fs.appendFileSync(f, Buffer.alloc(5000));
    await attendre(1000);
    expect(tailles).toEqual([1000, 6000]);
    // un changement sans modification (même taille, même date) ne redéclenche rien
    fs.utimesSync(f, fs.statSync(f).atime, fs.statSync(f).mtime);
    await attendre(800);
    expect(tailles).toEqual([1000, 6000]);
    expect(s.etat().traites).toBe(2);
    await s.arreter();
  });

  it("nouvelle version de même taille (ré-export, copie qui préalloue le fichier) : confiée avec sa date", async () => {
    const d = dossier("meme-taille");
    const versions: [number, number][] = [];
    const s = surveillance([], { surFichier: (_c, taille, _p, modifieLe) => void versions.push([taille, modifieLe]) });
    await s.demarrer(d, "p");
    await attendre(300);
    const f = path.join(d, "préalloué.wav");
    // la copie réserve d'abord la taille finale, puis remplit le fichier après une pause
    fs.writeFileSync(f, Buffer.alloc(4000));
    await attendre(800);
    expect(versions).toEqual([[4000, fs.statSync(f).mtimeMs]]);
    fs.writeFileSync(f, Buffer.alloc(4000, 1));
    await attendre(1000);
    expect(versions).toHaveLength(2);
    expect(versions[1]).toEqual([4000, fs.statSync(f).mtimeMs]);
    // même taille, mais pas la même version : la date suffit à les distinguer
    expect(versions[1][1]).not.toBe(versions[0][1]);
    await s.arreter();
  });

  it("copie du Finder en cours (création au 24/01/1984) : ignorée et non notée, traitée une fois finie", async () => {
    const debut = new Date("1984-01-24T08:00:00Z");
    expect(copieFinderEnCours({ birthtime: debut })).toBe(true);
    expect(copieFinderEnCours({ birthtime: new Date("1984-01-24T23:30:00-08:00") })).toBe(true);
    expect(copieFinderEnCours({ birthtime: new Date("1984-01-26T08:00:00Z") })).toBe(false);
    expect(copieFinderEnCours({ birthtime: new Date() })).toBe(false);

    const d = dossier("finder");
    const memoire = new MemoireTraites(null);
    const recus: string[] = [];
    const s = surveillance(recus, { memoire });
    await s.demarrer(d, "p");
    await attendre(300);
    const f = path.join(d, "glissé depuis le Finder.wav");
    fs.writeFileSync(f, "début");
    // Sur APFS, une date de modification antérieure à la création ramène aussi la création : 1984 simulé.
    fs.utimesSync(f, new Date(), debut);
    if (!copieFinderEnCours(fs.statSync(f))) return void (await s.arreter()); // volume qui ne le permet pas
    await attendre(800);
    expect(recus).toEqual([]);
    expect(memoire.connait(MemoireTraites.cle(f, fs.statSync(f)))).toBe(false);
    // Fin de la copie : le fichier complet, avec sa vraie date de création.
    const fini = path.join(d, ".fini.tmp");
    fs.writeFileSync(fini, "début et fin");
    fs.renameSync(fini, f);
    await attendre(1000);
    expect(recus).toEqual(["glissé depuis le Finder.wav"]);
    await s.arreter();
  });

  it("le fichier est confié à l'app avant d'être noté ; la mémoire s'écrit après l'enregistrement de l'app", async () => {
    const d = dossier("ordre");
    const fichierMemoire = path.join(racine, "memoire-ordre.json");
    const ordre: string[] = [];
    const memoire = new MemoireTraites(fichierMemoire, {
      avantEnregistrement: () => {
        ordre.push("travaux.json");
        expect(fs.existsSync(fichierMemoire)).toBe(false);
      },
    });
    const recus: string[] = [];
    const s = surveillance(recus, {
      memoire,
      surFichier: (c) => {
        // pas encore « déjà vu », ni en mémoire ni sur disque
        expect(memoire.connait(MemoireTraites.cle(c, fs.statSync(c)))).toBe(false);
        ordre.push("rappel");
        recus.push(path.basename(c));
      },
    });
    await s.demarrer(d, "p");
    await attendre(300);
    const f = path.join(d, "arrivé.wav");
    fs.writeFileSync(f, "x");
    await attendre(1800);
    expect(recus).toEqual(["arrivé.wav"]);
    expect(ordre).toEqual(["rappel", "travaux.json"]);
    expect(JSON.parse(fs.readFileSync(fichierMemoire, "utf8"))).toEqual([MemoireTraites.cle(f, fs.statSync(f))]);
    await s.arreter();
  });

  it("plus de 20 000 fichiers présents : rien n'est retraité au relancement ni au retour du volume", async () => {
    const d = dossier("nombreux");
    for (let i = 0; i < 50; i++) fs.mkdirSync(path.join(d, `lot ${i}`));
    for (let i = 0; i < 25_000; i++) fs.writeFileSync(path.join(d, `lot ${i % 50}`, `son ${i}.wav`), "x");
    const fichierMemoire = path.join(racine, "memoire-nombreux.json");
    let recus = 0;
    const lancer = async () => {
      const memoire = new MemoireTraites(fichierMemoire);
      const s = surveillance([], { memoire, surFichier: () => void recus++, intervalleSante: 100 });
      await s.demarrer(d, "p", { existants: "traiter", attendre: true });
      return { s, memoire };
    };
    // premier lancement : les 25 000 fichiers sont confiés, une fois chacun
    let { s, memoire } = await lancer();
    await attendreQue(() => recus >= 25_000);
    await attendre(300);
    expect(recus).toBe(25_000);
    await s.liberer();
    memoire.enregistrer();

    // relancement : tout est reconnu (avant, les 5 000 plus anciens étaient oubliés, donc retraités)
    recus = 0;
    ({ s, memoire } = await lancer());
    expect(memoire.taille).toBe(25_000);
    await attendre(1500);
    expect(recus).toBe(0);

    // volume déconnecté puis revenu : la reprise repasse tout en revue, sans rien retraiter ni oublier
    const ailleurs = path.join(racine, "nombreux-debranche");
    fs.renameSync(d, ailleurs);
    await attendreQue(() => s.etat().erreur !== null);
    fs.renameSync(ailleurs, d);
    await attendreQue(() => s.etat().erreur === null);
    await attendre(1500);
    expect(recus).toBe(0);
    expect(memoire.taille).toBe(25_000);
    await s.arreter();
  });

  it("reprise : un fichier disparu est oublié, ceux qui restent (ou sont ailleurs) sont gardés", async () => {
    const d = dossier("elagage");
    const garde = path.join(d, "gardé.wav");
    const supprime = path.join(d, "sous-dossier", "supprimé.wav");
    fs.writeFileSync(garde, "x");
    fs.mkdirSync(path.dirname(supprime));
    fs.writeFileSync(supprime, "x");
    const fichierMemoire = path.join(racine, "memoire-elagage.json");
    const recus: string[] = [];
    let memoire = new MemoireTraites(fichierMemoire);
    // un fichier d'un autre dossier (ancienne surveillance) et un fichier présent mais devenu ignoré
    memoire.noter(MemoireTraites.cle(path.join(racine, "autre dossier", "ailleurs.wav"), { size: 1, mtimeMs: 1 }));
    const ignore = path.join(d, "Traités", "sortie.wav");
    fs.mkdirSync(path.dirname(ignore));
    fs.writeFileSync(ignore, "x");
    memoire.noter(MemoireTraites.cle(ignore, fs.statSync(ignore)));
    let s = surveillance(recus, { memoire });
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(800);
    expect(recus.sort()).toEqual(["gardé.wav", "supprimé.wav"]);
    await s.liberer();
    memoire.enregistrer();
    const cleSupprime = MemoireTraites.cle(supprime, fs.statSync(supprime));

    fs.rmSync(supprime);
    memoire = new MemoireTraites(fichierMemoire);
    expect(memoire.connait(cleSupprime)).toBe(true);
    s = surveillance(recus, { memoire });
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(800);
    expect(memoire.connait(cleSupprime)).toBe(false);
    expect(memoire.connait(MemoireTraites.cle(garde, fs.statSync(garde)))).toBe(true);
    expect(memoire.connait(MemoireTraites.cle(ignore, fs.statSync(ignore)))).toBe(true);
    expect(memoire.retenusDans(racine).map(([c]) => path.basename(c)).sort()).toEqual(["ailleurs.wav", "gardé.wav", "sortie.wav"]);
    // l'oubli est écrit sur disque
    await attendre(1200);
    expect(new MemoireTraites(fichierMemoire).retenusDans(d)).toHaveLength(2);
    // le même nom qui revient est un nouveau fichier : confié
    fs.writeFileSync(supprime, "de retour");
    await attendre(1000);
    expect(recus.filter((r) => r === "supprimé.wav")).toHaveLength(2);
    expect(recus).toHaveLength(3);
    await s.arreter();
  });

  it("dossier vide ou contenu injoignable (point de montage sans son volume) : rien n'est oublié, rien n'est retraité au retour", async () => {
    const d = dossier("montage");
    for (let i = 0; i < 20; i++) fs.writeFileSync(path.join(d, `son ${i}.wav`), "x");
    const fichierMemoire = path.join(racine, "memoire-montage.json");
    const lancer = async (recus: string[]) => {
      const memoire = new MemoireTraites(fichierMemoire);
      const s = surveillance(recus, { memoire });
      await s.demarrer(d, "p", { existants: "traiter", attendre: true });
      await attendre(1000);
      await s.liberer();
      memoire.enregistrer();
      return memoire;
    };
    const recus: string[] = [];
    await lancer(recus);
    expect(recus).toHaveLength(20);

    // volume démonté : le point de montage reste, vide
    const volume = path.join(racine, "montage-volume");
    fs.renameSync(d, volume);
    fs.mkdirSync(d);
    recus.length = 0;
    expect((await lancer(recus)).retenusDans(d)).toHaveLength(20);
    // une app y a écrit pendant l'absence du volume : ces fichiers sont neufs, les 20 restent retenus
    fs.writeFileSync(path.join(d, "exporté sans le volume.wav"), "x");
    expect((await lancer(recus)).retenusDans(d)).toHaveLength(21);
    expect(recus).toEqual(["exporté sans le volume.wav"]);

    // volume remonté : rien n'est retraité
    fs.rmSync(d, { recursive: true });
    fs.renameSync(volume, d);
    recus.length = 0;
    await lancer(recus);
    expect(recus).toEqual([]);
  });

  it("rappel lent d'une version plus ancienne qui revient après la nouvelle : seule la dernière reçue est notée", async () => {
    const d = dossier("desordre");
    const fichierMemoire = path.join(racine, "memoire-desordre.json");
    const memoire = new MemoireTraites(fichierMemoire);
    const recus: string[] = [];
    const lents: (() => void)[] = [];
    const s = surveillance(recus, {
      memoire,
      surFichier: async (c, taille) => {
        recus.push(`${path.basename(c)}:${taille}`);
        // la première version attend (l'exemple attend l'arrêt d'un travail) ; la seconde de b.wav est refusée
        if (taille === 1) await new Promise<void>((r) => lents.push(r));
        else if (path.basename(c) === "b.wav") throw new Error("file indisponible");
      },
    });
    await s.demarrer(d, "p");
    await attendre(300);
    const a = path.join(d, "a.wav");
    const b = path.join(d, "b.wav");
    fs.writeFileSync(a, "x");
    fs.writeFileSync(b, "x");
    await attendreQue(() => lents.length === 2);
    const [a1, b1] = [MemoireTraites.cle(a, fs.statSync(a)), MemoireTraites.cle(b, fs.statSync(b))];
    fs.writeFileSync(a, "xy");
    fs.writeFileSync(b, "xy");
    await attendreQue(() => recus.length === 4);
    await attendre(50);
    const [a2, b2] = [MemoireTraites.cle(a, fs.statSync(a)), MemoireTraites.cle(b, fs.statSync(b))];
    expect(memoire.connait(a2)).toBe(true);
    // les rappels des premières versions reviennent maintenant
    for (const fin of lents) fin();
    await attendre(50);
    expect(memoire.connait(a2)).toBe(true);
    expect(memoire.connait(a1)).toBe(false);
    // b.wav : sa dernière version n'a pas été prise en charge ; l'ancienne ne la remplace pas en mémoire
    expect(memoire.connait(b1) || memoire.connait(b2)).toBe(false);
    expect(s.etat().traites).toBe(3);
    await s.liberer();
    memoire.enregistrer();

    // relancement : seule la version de b.wav refusée est reprise
    const recus2: string[] = [];
    const s2 = surveillance(recus2, { memoire: new MemoireTraites(fichierMemoire) });
    await s2.demarrer(d, "p", { existants: "traiter" });
    await attendre(1000);
    expect(recus2).toEqual(["b.wav"]);
    await s2.arreter();
  });

  it("rappel qui lève : fichier non noté, repris au démarrage suivant ; enregistrement de l'app qui lève : mémoire non écrite", async () => {
    const d = dossier("echec");
    fs.writeFileSync(path.join(d, "refusé.wav"), "x");
    const memoire = new MemoireTraites(null);
    let echec = true;
    const recus: string[] = [];
    const s = surveillance(recus, {
      memoire,
      surFichier: async (c) => {
        await attendre(10);
        if (echec) throw new Error("file indisponible");
        recus.push(path.basename(c));
      },
    });
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(800);
    expect(recus).toEqual([]);
    expect(s.etat().traites).toBe(0);
    expect(memoire.connait(MemoireTraites.cle(path.join(d, "refusé.wav"), fs.statSync(path.join(d, "refusé.wav"))))).toBe(false);
    echec = false;
    await s.arreter();
    await s.demarrer(d, "p", { existants: "traiter" });
    await attendre(800);
    expect(recus).toEqual(["refusé.wav"]);
    await s.arreter();

    const fichierMemoire = path.join(racine, "memoire-echec.json");
    const m = new MemoireTraites(fichierMemoire, {
      avantEnregistrement: () => {
        throw new Error("disque plein");
      },
    });
    m.noter("a|1|1");
    expect(() => m.enregistrer()).toThrow(/disque plein/);
    expect(fs.existsSync(fichierMemoire)).toBe(false);
  });

  it("refuse un dossier inexistant ; lit le type du volume", async () => {
    const s = surveillance([]);
    await expect(s.demarrer(path.join(racine, "absent"), "p")).rejects.toThrow(/introuvable/);
    expect(await typeDeVolume(racine)).toMatch(/^(apfs|hfs)$/);
  });
});

describe("mémoire des fichiers vus", () => {
  it("une version par chemin : la nouvelle remplace l'ancienne", () => {
    const m = new MemoireTraites(null);
    m.noter("/d/a.wav|10|1000");
    m.noter("/d/a.wav|20|2000");
    expect(m.connait("/d/a.wav|20|2000")).toBe(true);
    expect(m.connait("/d/a.wav|10|1000")).toBe(false);
    expect(m.taille).toBe(1);
  });

  it("relit un fichier d'avant (plusieurs versions par chemin) sans rien perdre, puis une clé par chemin", () => {
    const fichier = path.join(racine, "memoire-ancienne.json");
    const anciennes = ["/d/a.wav|10|1000", "/d/b|c.wav|5|500", "/d/a.wav|20|2000", 42, "abîmée", "/d/c.wav|7|700"];
    fs.writeFileSync(fichier, JSON.stringify(anciennes));
    const m = new MemoireTraites(fichier);
    expect(m.taille).toBe(3);
    expect(m.connait("/d/a.wav|20|2000")).toBe(true);
    expect(m.connait("/d/a.wav|10|1000")).toBe(false);
    expect(m.connait("/d/b|c.wav|5|500")).toBe(true);
    expect(m.connait("/d/c.wav|7|700")).toBe(true);
    m.enregistrer();
    // même format (une version ancienne de l'app le relit) ; du moins récemment vu au plus récent
    expect(JSON.parse(fs.readFileSync(fichier, "utf8"))).toEqual(["/d/b|c.wav|5|500", "/d/a.wav|20|2000", "/d/c.wav|7|700"]);
    const relue = new MemoireTraites(fichier);
    expect(relue.connait("/d/a.wav|20|2000") && relue.connait("/d/b|c.wav|5|500") && relue.connait("/d/c.wav|7|700")).toBe(true);
  });

  it("borne de sécurité : oublie d'abord les disparus, puis les moins récemment vus", () => {
    const m = new MemoireTraites(null, { max: 3 });
    m.noter("/d/a|1|1");
    m.noter("/d/b|1|1");
    m.noter("/d/c|1|1");
    m.confirmer(["/d/a"]); // a vu présent à une reprise : passe après b et c
    m.disparu("/d/c");
    m.noter("/d/e|1|1");
    expect(m.connait("/d/c|1|1")).toBe(false);
    expect(m.connait("/d/b|1|1")).toBe(true);
    m.noter("/d/f|1|1");
    expect(m.connait("/d/b|1|1")).toBe(false);
    expect(["/d/a|1|1", "/d/e|1|1", "/d/f|1|1"].every((c) => m.connait(c))).toBe(true);
    // oublier n'efface pas une version plus récente que celle vérifiée
    expect(m.oublier([["/d/a", "9|9"], ["/d/e", "1|1"]])).toBe(1);
    expect(m.connait("/d/a|1|1")).toBe(true);
  });
});
