/**
 * Tests des services, sans Electron : ce que l'app prend pour ses sorties quand elles vont « Dans un
 * dossier choisi », dans un dossier déposé et dans le dossier surveillé. Ils regardent ce qui entre dans
 * la file, pas ce que le traitement en fait : ils restent valables quand on le remplace.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { EXTENSIONS } from "@app/commun/traitement";
import type { EtatSurveillance } from "@briques/surveillance/commun/types";
import { creerServices, type Rappels, type Services } from "./services";

const racine = fs.mkdtempSync(path.join(os.tmpdir(), "kit-services-"));
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Un format que l'app accepte (EXTENSIONS null : tous). */
const ext = EXTENSIONS?.[0] ?? "txt";

/** Crée `base` et ses fichiers (chemins relatifs) ; rend `base`. */
function arbre(base: string, fichiers: string[] = []): string {
  fs.mkdirSync(base, { recursive: true });
  for (const f of fichiers) {
    fs.mkdirSync(path.dirname(path.join(base, f)), { recursive: true });
    fs.writeFileSync(path.join(base, f), `contenu de ${f}`);
  }
  return base;
}

/**
 * Services dont les sorties vont dans `sortie`, sous le nom de leur source (modèle « {nom} ») : seul leur
 * dossier les distingue. Rien n'est gardé sur disque d'un lancement à l'autre.
 */
function services(sortie: string, rappels: Rappels = {}): Services {
  const s = creerServices(fs.mkdtempSync(path.join(racine, "donnees-")), rappels, { persister: false });
  s.reglages.surcharger({ sortie: { emplacement: "dossier", dossier: sortie, modele: "{nom}" }, surveillance: { stabiliteS: 1 } });
  return s;
}

const prereglage = (s: Services) => s.prereglages.lireOuPremier("copie").id;
const entrees = (s: Services) => s.file.lister().map((t) => t.entree);

async function attendreQue(condition: () => boolean, delai = 10_000): Promise<void> {
  const limite = Date.now() + delai;
  while (!condition() && Date.now() < limite) await attendre(50);
}

describe("sorties « Dans un dossier choisi »", () => {
  it("le dossier de sortie n'est pris pour des sorties que s'il est la racine parcourue ou dans celle-ci", () => {
    const s = services("/Users/moi/Bureau");
    // dossier de sortie parent de la racine (Bureau, dossier personnel) : rien n'est ignoré pour autant
    expect(s.estSortie(`/Users/moi/Bureau/Photos/a.${ext}`, "/Users/moi/Bureau/Photos")).toBe(false);
    expect(s.estSortie(`/Users/moi/Bureau/Photos/vacances/a.${ext}`, "/Users/moi/Bureau/Photos")).toBe(false);
    // dossier de sortie = racine, ou dans la racine : son contenu est fait de sorties
    expect(s.estSortie(`/Users/moi/Bureau/a.${ext}`, "/Users/moi/Bureau")).toBe(true);
    expect(s.estSortie(`/Users/moi/Bureau/a.${ext}`, "/Users/moi")).toBe(true);
    expect(s.estSortie(`/Users/moi/bureau/A.${ext}`, "/Users/moi")).toBe(true); // APFS ignore la casse
    expect(s.estSortie(`/Users/moi/Documents/a.${ext}`, "/Users/moi")).toBe(false);
    expect(s.estSortie(`/Users/moi/Bureau 2/a.${ext}`, "/Users/moi")).toBe(false); // un voisin au nom proche
  });

  it("dossier de sortie parent du dossier déposé : ses fichiers sont ajoutés", async () => {
    const bureau = arbre(path.join(racine, "Bureau-1"), [`Photos de vacances/a.${ext}`, `Photos de vacances/plage/b.${ext}`]);
    const s = services(bureau);
    const { ajoutes, refus } = await s.ajouterFichiers([path.join(bureau, "Photos de vacances")], prereglage(s), "manuel");
    expect(refus).toEqual([]);
    expect(ajoutes).toHaveLength(2);
    expect(entrees(s)).toEqual([path.join(bureau, "Photos de vacances", `a.${ext}`), path.join(bureau, "Photos de vacances", "plage", `b.${ext}`)]);
    await s.file.attendreFin();
    await s.fermer();
  });

  it("dossier de sortie déposé lui-même, ou dans le dossier déposé : ses sorties ne sont pas retraitées", async () => {
    const projet = arbre(path.join(racine, "projet-2"), [`a.${ext}`, `Sorties/a.${ext}`, `Sorties/anciens/b.${ext}`]);
    const sortie = path.join(projet, "Sorties");
    const s = services(sortie);
    const duDossier = await s.ajouterFichiers([sortie], prereglage(s), "manuel");
    expect(duDossier.ajoutes).toEqual([]);
    // un refus qui dit pourquoi (pas « aucun fichier accepté dans ce dossier »)
    expect(duDossier.refus).toEqual([{ chemin: sortie, raison: expect.stringContaining("fichiers produits") }]);
    const duParent = await s.ajouterFichiers([projet], prereglage(s), "manuel");
    expect(duParent.refus).toEqual([]);
    expect(entrees(s)).toEqual([path.join(projet, `a.${ext}`)]);
    await s.file.attendreFin();
    await s.fermer();
  });
});

describe("dossier surveillé et dossier de sortie", () => {
  it("refuse de surveiller le dossier de sortie, avec un message clair", async () => {
    const sortie = arbre(path.join(racine, "Sorties-3"), [`a.${ext}`]);
    const s = services(sortie);
    const refus = s.surveillance.demarrer(sortie, prereglage(s), { existants: "traiter" });
    await expect(refus).rejects.toMatchObject({ code: "SURVEILLANCE_SORTIE", message: expect.stringContaining("dossier des fichiers produits") });
    expect(s.surveillance.etat().active).toBe(false);
    await s.fermer();
  });

  it("reprise au lancement d'un dossier devenu le dossier de sortie : signalée, rien traité, puis reprise visible une fois le réglage changé", async () => {
    const depot = arbre(path.join(racine, "Dépôt-7"));
    const ailleurs = arbre(path.join(racine, "ailleurs-7"));
    const donnees = fs.mkdtempSync(path.join(racine, "donnees-"));
    /** Un lancement de l'app : mêmes données, réglages, mémoire et file gardés sur disque. */
    const lancer = (rappels: Rappels = {}) => {
      const s = creerServices(donnees, rappels, {});
      s.reglages.surcharger({ surveillance: { stabiliteS: 1 } });
      return s;
    };

    // 1er lancement : on surveille le dépôt, puis on y envoie les sorties (la bannière le signale), on quitte
    const s1 = lancer();
    s1.reglages.ecrire({ sortie: { emplacement: "dossier", dossier: ailleurs, modele: "{nom}" } });
    await s1.surveillance.demarrer(depot, prereglage(s1));
    s1.reglages.ecrire({ sortie: { dossier: depot } });
    expect(s1.surveillance.etat().erreur).toMatch(/dossier des fichiers produits/);
    await s1.fermer();

    // 2e lancement : la surveillance reprend, active, et le dit (barre latérale, dialogue, diagnostic)
    fs.writeFileSync(path.join(depot, `fermee.${ext}`), "arrivé pendant que l'app était fermée");
    const etats: EtatSurveillance[] = [];
    const s2 = lancer({ surSurveillance: (e) => etats.push(e) });
    await s2.reprendreSurveillance();
    await attendreQue(() => etats.some((e) => e.mode !== null));
    expect(s2.surveillance.etat()).toMatchObject({ active: true, dossier: depot, erreur: expect.stringContaining("dossier des fichiers produits") });
    expect(etats.at(-1)?.erreur).toMatch(/dossier des fichiers produits/);
    expect(s2.etat.lire("surveillance")).toMatchObject({ dossier: depot });
    // tant que le conflit dure, rien de ce qui est dans le dépôt ou y arrive n'est traité
    fs.writeFileSync(path.join(depot, `pendant.${ext}`), "arrivé pendant le conflit");
    await attendre(1500);
    expect(entrees(s2)).toEqual([]);
    // l'utilisateur envoie les sorties ailleurs : l'alerte disparaît, les fichiers en attente sont traités tout de suite
    s2.reglages.ecrire({ sortie: { dossier: ailleurs } });
    expect(etats.at(-1)?.erreur).toBeNull();
    await attendreQue(() => s2.file.lister().length === 2);
    expect(entrees(s2).sort()).toEqual([path.join(depot, `fermee.${ext}`), path.join(depot, `pendant.${ext}`)]);
    await s2.file.attendreFin();
    await attendreQue(() => s2.surveillance.etat().traites === 2);
    expect(s2.surveillance.etat()).toMatchObject({ active: true, erreur: null, traites: 2 });
    await s2.fermer();

    // 3e lancement : la surveillance reprend sans rien retraiter
    const s3 = lancer();
    const avant = entrees(s3).length;
    await s3.reprendreSurveillance();
    await attendre(1500);
    expect(s3.surveillance.etat()).toMatchObject({ active: true, dossier: depot, erreur: null });
    expect(entrees(s3)).toHaveLength(avant);
    await s3.fermer();
  });

  it("surveille un sous-dossier du dossier de sortie (Bureau/Dépôt) : les fichiers sont confiés", async () => {
    const bureau = arbre(path.join(racine, "Bureau-4"), [`Dépôt/a.${ext}`]);
    const s = services(bureau);
    await s.surveillance.demarrer(path.join(bureau, "Dépôt"), prereglage(s), { existants: "traiter" });
    await attendreQue(() => s.file.lister().length > 0);
    expect(entrees(s)).toEqual([path.join(bureau, "Dépôt", `a.${ext}`)]);
    await s.file.attendreFin();
    expect(s.surveillance.etat()).toMatchObject({ active: true, traites: 1, erreur: null });
    await s.fermer();
  });

  it("dossier de sortie dans le dossier surveillé : ses sorties, anciennes ou nouvelles, ne reviennent pas dans la file", async () => {
    // « vieux » : la sortie d'un lancement précédent, que seul son dossier désigne (le registre ne la connaît pas)
    const depot = arbre(path.join(racine, "Dépôt-5"), [`a.${ext}`, `Traités/vieux.${ext}`]);
    const s = services(path.join(depot, "Traités"));
    await s.surveillance.demarrer(depot, prereglage(s), { existants: "traiter" });
    await attendreQue(() => s.file.lister().length > 0);
    await s.file.attendreFin();
    await attendre(1500); // de quoi voir arriver une sortie qui serait reprise
    expect(entrees(s)).toEqual([path.join(depot, `a.${ext}`)]);
    await s.fermer();
  });

  it("signale un dossier surveillé devenu le dossier de sortie (réglages changés en cours de route)", async () => {
    const surveille = arbre(path.join(racine, "surveillé-6"));
    const ailleurs = arbre(path.join(racine, "ailleurs-6"));
    const etats: EtatSurveillance[] = [];
    const s = services(ailleurs, { surSurveillance: (e) => etats.push(e) });
    await s.surveillance.demarrer(surveille, prereglage(s));
    expect(s.surveillance.etat().erreur).toBeNull();
    s.reglages.ecrire({ sortie: { dossier: surveille } });
    expect(s.surveillance.etat().erreur).toMatch(/dossier des fichiers produits/);
    expect(etats.at(-1)?.erreur).toMatch(/dossier des fichiers produits/);
    s.reglages.ecrire({ sortie: { dossier: ailleurs } });
    expect(etats.at(-1)?.erreur).toBeNull();
    await s.fermer();
  });
});
