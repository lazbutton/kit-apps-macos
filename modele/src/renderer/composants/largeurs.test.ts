import { describe, expect, it } from "vitest";
import { bornesPanneau, borner, largeurAMemoriser, largeurAuClavier, largeurGlissee, largeurValide } from "./largeurs";

describe("largeur des panneaux", () => {
  it("bornes : celles du design system, sans écraser la zone principale", () => {
    // beaucoup de place : les bornes du design system
    expect(bornesPanneau({ min: 180, max: 360, courante: 232, placeCentre: 400 })).toEqual({ min: 180, max: 360 });
    // un peu de place : le panneau peut grandir d'autant
    expect(bornesPanneau({ min: 180, max: 360, courante: 232, placeCentre: 20 })).toEqual({ min: 180, max: 252 });
    // plus de place du tout (zone principale sous son minimum) : il peut rétrécir, pas grandir
    expect(bornesPanneau({ min: 180, max: 360, courante: 232, placeCentre: -50 })).toEqual({ min: 180, max: 232 });
    // jamais un maximum sous le minimum
    expect(bornesPanneau({ min: 280, max: 300, courante: 250, placeCentre: 0 })).toEqual({ min: 280, max: 280 });
  });

  it("glissé : le sens dépend du bord tiré, la largeur reste dans les bornes", () => {
    const b = { min: 180, max: 360 };
    expect(largeurGlissee(232, 40, 1, b)).toBe(272); // barre : vers la droite, plus large
    expect(largeurGlissee(232, 40, -1, b)).toBe(192); // inspecteur : vers la droite, plus étroit
    expect(largeurGlissee(232, -40, -1, b)).toBe(272);
    expect(largeurGlissee(232, 500, 1, b)).toBe(360);
    expect(largeurGlissee(232, -500, 1, b)).toBe(180);
    expect(largeurGlissee(232, 10.4, 1, b)).toBe(242);
    expect(borner(1000, b)).toBe(360);
  });

  it("clavier : ← → par 8 px (32 avec Maj), Début et Fin aux bornes, Entrée : largeur par défaut", () => {
    const b = { min: 280, max: 560 };
    expect(largeurAuClavier("ArrowRight", false, 360, 1, b)).toBe(368);
    expect(largeurAuClavier("ArrowLeft", false, 360, 1, b)).toBe(352);
    expect(largeurAuClavier("ArrowLeft", true, 360, -1, b)).toBe(392); // inspecteur : ← l'élargit
    expect(largeurAuClavier("ArrowRight", true, 290, -1, b)).toBe(280);
    expect(largeurAuClavier("Home", false, 360, 1, b)).toBe(280);
    expect(largeurAuClavier("End", false, 360, 1, b)).toBe(560);
    expect(largeurAuClavier("Enter", false, 360, 1, b)).toBe("defaut");
    expect(largeurAuClavier("a", false, 360, 1, b)).toBeNull();
  });

  it("mémoire : un geste sans effet visible n'écrase pas la largeur choisie", () => {
    // fenêtre étroite : inspecteur affiché à 300 (mémoire : 500), bornes 280 à 300
    const etroite = { min: 280, max: 300 };
    expect(largeurAMemoriser(largeurAuClavier("ArrowLeft", false, 300, -1, etroite)!, 300)).toBeUndefined(); // ← : déjà au maximum
    expect(largeurAMemoriser(largeurAuClavier("End", false, 300, -1, etroite)!, 300)).toBeUndefined();
    expect(largeurAMemoriser(largeurAuClavier("ArrowRight", false, 300, -1, etroite)!, 300)).toBe(292); // → : plus étroit, demandé
    // Entrée : la largeur par défaut (null), toujours
    expect(largeurAMemoriser("defaut", 300)).toBeNull();
    // glissé revenu à son point de départ
    expect(largeurAMemoriser(largeurGlissee(232, 0.4, 1, { min: 180, max: 360 }), 232)).toBeUndefined();
    expect(largeurAMemoriser(264, 232)).toBe(264);
  });

  it("valeur relue de la mémoire : seulement un nombre plausible", () => {
    expect(largeurValide(260)).toBe(260);
    expect(largeurValide(260.6)).toBe(261);
    expect(largeurValide(null)).toBeNull();
    expect(largeurValide("260")).toBeNull();
    expect(largeurValide(Number.NaN)).toBeNull();
    expect(largeurValide(-4)).toBeNull();
    expect(largeurValide(1e9)).toBeNull();
    expect(largeurValide({})).toBeNull();
  });
});
