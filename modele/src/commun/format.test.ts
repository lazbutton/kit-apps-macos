import { describe, expect, it } from "vitest";
import { cheminCourt, depuis, dureeCalcul, dureeEstimee, dureeMedia, mesure, nombre, pluriel, pourcentage, signe, taille } from "./format";

const ns = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");

describe("format", () => {
  it("nombres à la française, signe moins typographique", () => {
    expect(nombre(-13.94)).toBe("−13,9");
    expect(nombre(-23, 1)).toBe("−23,0");
    expect(signe(2.5)).toBe("+2,5");
    expect(ns(mesure(-23, "LUFS"))).toBe("−23,0 LUFS");
    expect(ns(pourcentage(0.42))).toBe("42 %");
  });

  it("tailles et durées", () => {
    expect(ns(taille(0))).toBe("0 o");
    expect(ns(taille(12_345_678))).toBe("12 Mo");
    expect(ns(taille(4_500_000))).toBe("4,5 Mo");
    expect(dureeMedia(46)).toBe("0:46");
    expect(dureeMedia(32 * 60 + 7)).toBe("32:07");
    expect(dureeMedia(3723)).toBe("1:02:03");
    expect(ns(dureeCalcul(850))).toBe("850 ms");
    expect(ns(dureeCalcul(2400))).toBe("2,4 s");
    expect(ns(dureeCalcul(65_000))).toBe("1 min 05 s");
    expect(ns(dureeEstimee(5300))).toBe("10 s");
    expect(ns(dureeEstimee(800))).toBe("5 s");
    expect(ns(dureeEstimee(58_000))).toBe("1 min");
    expect(ns(dureeEstimee(130_000))).toBe("3 min");
    expect(ns(dureeEstimee(3_900_000))).toBe("1 h 05");
  });

  it("pluriels et chemins", () => {
    expect(ns(pluriel(1, "fichier"))).toBe("1 fichier");
    expect(ns(pluriel(3, "fichier"))).toBe("3 fichiers");
    expect(cheminCourt("/Users/moi/Desktop/x", "/Users/moi")).toBe("~/Desktop/x");
    expect(cheminCourt("/Volumes/x", "/Users/moi")).toBe("/Volumes/x");
  });
});

describe("depuis", () => {
  const maintenant = new Date(2026, 11, 4, 15, 0).getTime();
  const avant = (ms: number) => maintenant - ms;
  it("dit un moment passé en bref, puis la date", () => {
    expect(depuis(avant(20_000), maintenant)).toBe("à l'instant");
    expect(depuis(avant(5 * 60_000), maintenant)).toBe("il y a 5\u00a0min");
    expect(depuis(avant(3 * 3_600_000), maintenant)).toBe("il y a 3\u00a0h");
    expect(depuis(new Date(2026, 11, 3, 23, 0).getTime(), maintenant)).toBe("hier");
    expect(depuis(new Date(2026, 10, 30, 12, 0).getTime(), maintenant)).toBe("il y a 4\u00a0j");
    expect(depuis(new Date(2026, 10, 12).getTime(), maintenant)).toBe("12 nov.");
    expect(depuis(new Date(2024, 10, 12).getTime(), maintenant)).toBe("12 nov. 2024");
    expect(depuis(0, maintenant)).toBe("—");
  });
});
