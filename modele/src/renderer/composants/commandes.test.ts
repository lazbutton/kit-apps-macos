import { describe, expect, it } from "vitest";
import { ajouterRecente, chercher, evaluer, grouper, nettoyerRecentes, normaliser, sansDoublons, TITRE_RECENTES } from "./commandes";

const c = (id: string, libelle: string, groupe: string, motsCles?: string[]) => ({ id, libelle, groupe, motsCles });
const COMMANDES = [
  c("reglages", "Réglages…", "Essai"),
  c("ajouter", "Ajouter des fichiers…", "Fichier"),
  c("surveiller", "Surveiller un dossier…", "Fichier"),
  c("pause", "Mettre en pause ou reprendre", "Traitement"),
  c("tout-afficher", "Tout afficher", "Présentation"),
  c("inspecteur", "Inspecteur", "Présentation"),
  c("catalogue", "Catalogue des composants et des briques", "Présentation"),
  c("journal", "Afficher le journal", "Aide", ["logs"]),
  c("diagnostic", "Copier le diagnostic", "Aide"),
];
const libelles = (requete: string, recentes: string[] = []) => chercher(COMMANDES, requete, recentes).map((t) => t.commande.libelle);

describe("palette de commandes : recherche", () => {
  it("normalise sans accents ni casse, en gardant la position des caractères", () => {
    expect(normaliser("Réglages…").texte).toBe("reglages…");
    expect(normaliser("ÉTÉ").texte).toBe("ete");
    // « é » décomposé (e + accent) : un caractère normalisé, sa position dans l'original
    expect(normaliser("Café noir")).toEqual({ texte: "cafe noir", positions: [0, 1, 2, 3, 5, 6, 7, 8, 9] });
  });

  it("trouve sans accents ni casse", () => {
    expect(libelles("reglages")).toEqual(["Réglages…"]);
    expect(libelles("RÉGLAGES")).toEqual(["Réglages…"]);
    expect(libelles("dossier")).toEqual(["Surveiller un dossier…"]);
  });

  it("classe par pertinence : début du libellé, puis début d'un mot, puis ailleurs", () => {
    expect(libelles("aff")).toEqual(["Afficher le journal", "Tout afficher"]);
    expect(libelles("insp")[0]).toBe("Inspecteur");
    // « use » en entier dans « pause » passe devant ses lettres éparses (« un dossier »)
    expect(libelles("use")).toEqual(["Mettre en pause ou reprendre", "Surveiller un dossier…"]);
  });

  it("recherche approximative : les lettres dans l'ordre, la première au début d'un mot", () => {
    expect(libelles("afj")).toContain("Afficher le journal");
    expect(libelles("cdiag")).toEqual(["Copier le diagnostic"]);
    // la première lettre au milieu d'un mot ne suffit pas
    expect(libelles("ffj")).toEqual([]);
    expect(libelles("zzz")).toEqual([]);
  });

  it("plusieurs mots : chacun doit se trouver, dans le libellé ou, en entier, dans le groupe et les mots-clés", () => {
    expect(libelles("cat comp")).toEqual(["Catalogue des composants et des briques"]);
    expect(libelles("aide journal")).toEqual(["Afficher le journal"]);
    expect(libelles("logs")).toEqual(["Afficher le journal"]);
    expect(libelles("fichier ajout")).toEqual(["Ajouter des fichiers…"]);
    expect(libelles("fichier zz")).toEqual([]);
  });

  it("souligne les caractères trouvés (positions dans le libellé d'origine)", () => {
    expect(evaluer("regl", COMMANDES[0])?.indices).toEqual([0, 1, 2, 3]);
    expect(evaluer("afj", COMMANDES[7])?.indices).toEqual([0, 1, 12]);
    expect(evaluer("", COMMANDES[0])).toEqual({ score: 0, indices: [] });
  });

  it("à pertinence voisine, les récentes passent devant", () => {
    // deux libellés qui commencent par « a » : le plus court d'abord, sauf si l'autre est récent
    expect(libelles("a").slice(0, 2)).toEqual(["Afficher le journal", "Ajouter des fichiers…"]);
    expect(libelles("a", ["ajouter"]).slice(0, 2)).toEqual(["Ajouter des fichiers…", "Afficher le journal"]);
  });
});

describe("palette de commandes : groupes et récentes", () => {
  it("sans recherche : récentes en tête, puis les groupes dans leur ordre, sans répéter les récentes", () => {
    const groupes = grouper(COMMANDES, ["diagnostic", "inconnue", "ajouter"]);
    expect(groupes.map((g) => g.titre)).toEqual([TITRE_RECENTES, "Essai", "Fichier", "Traitement", "Présentation", "Aide"]);
    expect(groupes[0].commandes.map((x) => x.id)).toEqual(["diagnostic", "ajouter"]);
    expect(groupes[2].commandes.map((x) => x.id)).toEqual(["surveiller"]);
    expect(groupes[5].commandes.map((x) => x.id)).toEqual(["journal"]);
    expect(grouper(COMMANDES, [])[0].titre).toBe("Essai");
  });

  it("une commande exécutée passe en tête des récentes, cinq au plus", () => {
    expect(ajouterRecente(["a", "b"], "b")).toEqual(["b", "a"]);
    expect(ajouterRecente(["a", "b", "c", "d", "e"], "f")).toEqual(["f", "a", "b", "c", "d"]);
  });

  it("relit les récentes avec prudence", () => {
    expect(nettoyerRecentes(undefined)).toEqual([]);
    expect(nettoyerRecentes("menu:ajouter")).toEqual([]);
    expect(nettoyerRecentes(["a", 3, "", null, "a", "b"])).toEqual(["a", "b"]);
    expect(nettoyerRecentes(["1", "2", "3", "4", "5", "6"])).toHaveLength(5);
  });

  it("une seule commande par identifiant", () => {
    expect(sansDoublons([{ id: "a", n: 1 }, { id: "b", n: 2 }, { id: "a", n: 3 }])).toEqual([
      { id: "a", n: 1 },
      { id: "b", n: 2 },
    ]);
  });
});
