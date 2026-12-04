import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { EtatSurveillance } from "../commun/types";
import { copieFinderEnCours, MemoireTraites, Surveillance, typeDeVolume, type OptionsSurveillance } from "./surveillance";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-surveillance-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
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
