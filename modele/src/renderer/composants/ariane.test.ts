import { describe, expect, it } from "vitest";
import { segmentsAffiches, segmentsCaches } from "./ariane";

// Bibliothèque › Musique › Albums › 1969 › Abbey Road
const LARGEURS = [90, 70, 60, 40, 100];
const PLIS = 30;

describe("fil d'Ariane : repli des segments du milieu", () => {
  it("tout tient : rien n'est replié", () => {
    expect(segmentsCaches(LARGEURS, PLIS, 360)).toBeNull();
    expect(segmentsCaches(LARGEURS, PLIS, 400)).toBeNull();
    // une fraction de pixel de trop ne replie rien
    expect(segmentsCaches(LARGEURS, PLIS, 359.6)).toBeNull();
  });

  it("replie à partir de la racine, juste ce qu'il faut", () => {
    // sans « Musique » : 90 + 30 + 60 + 40 + 100 = 320
    expect(segmentsCaches(LARGEURS, PLIS, 340)).toEqual({ debut: 1, fin: 1 });
    // sans « Musique » ni « Albums » : 90 + 30 + 40 + 100 = 260
    expect(segmentsCaches(LARGEURS, PLIS, 300)).toEqual({ debut: 1, fin: 2 });
    expect(segmentsCaches(LARGEURS, PLIS, 220)).toEqual({ debut: 1, fin: 3 });
  });

  it("trop étroit même tout replié : la racine, « … » et le dernier (qui se tronque)", () => {
    expect(segmentsCaches(LARGEURS, PLIS, 100)).toEqual({ debut: 1, fin: 3 });
  });

  it("deux segments ou moins : rien à replier, le dernier se tronque", () => {
    expect(segmentsCaches([90, 100], PLIS, 50)).toBeNull();
    expect(segmentsCaches([300], PLIS, 50)).toBeNull();
    expect(segmentsCaches([], PLIS, 50)).toBeNull();
  });

  it("l'ordre d'affichage : « … » à la place des segments repliés", () => {
    expect(segmentsAffiches(5, null)).toEqual([0, 1, 2, 3, 4]);
    expect(segmentsAffiches(5, { debut: 1, fin: 2 })).toEqual([0, "plis", 3, 4]);
    expect(segmentsAffiches(5, { debut: 1, fin: 3 })).toEqual([0, "plis", 4]);
  });
});
