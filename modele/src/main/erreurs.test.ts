import { describe, expect, it } from "vitest";
import { deserialiser, ErreurTravail, expliquer, serialiser } from "./erreurs";

const errno = (code: string, chemin?: string) => Object.assign(new Error(code), { code, path: chemin });

describe("erreurs", () => {
  it("explique les erreurs système en français, avec le nom du fichier et un conseil", () => {
    expect(expliquer(errno("ENOENT", "/a/l'émission.wav"))).toMatchObject({ code: "ENOENT", transitoire: false });
    expect(expliquer(errno("ENOENT", "/a/l'émission.wav")).message).toMatch(/« l'émission\.wav ».*déplacé/);
    expect(expliquer(errno("EACCES")).message).toMatch(/Confidentialité et sécurité/);
    expect(expliquer(errno("ENOSPC")).message).toMatch(/Disque plein/);
    expect(expliquer(errno("ENAMETOOLONG")).message).toMatch(/modèle de nom/);
  });

  it("repère les erreurs passagères (volume réseau, fichier occupé)", () => {
    for (const code of ["EBUSY", "ETIMEDOUT", "ECONNRESET", "ESTALE", "EIO"]) expect(expliquer(errno(code)).transitoire).toBe(true);
    for (const code of ["ENOENT", "EACCES", "ENOSPC"]) expect(expliquer(errno(code)).transitoire).toBe(false);
    expect(expliquer(new ErreurTravail("x", "RESEAU", { transitoire: true }))).toEqual({ message: "x", code: "RESEAU", transitoire: true });
    expect(expliquer(new Error("tout autre chose"))).toEqual({ message: "tout autre chose", code: "ERREUR", transitoire: false });
  });

  it("une erreur traverse la frontière entre processus sans perdre son code", () => {
    const e = deserialiser(structuredClone(serialiser(new ErreurTravail("Espace insuffisant", "ESPACE"))));
    expect(e).toBeInstanceOf(ErreurTravail);
    expect(expliquer(e)).toMatchObject({ message: "Espace insuffisant", code: "ESPACE" });
    const sys = deserialiser(structuredClone(serialiser(errno("EBUSY"))));
    expect(expliquer(sys)).toMatchObject({ code: "EBUSY", transitoire: true });
    const absent = deserialiser(structuredClone(serialiser(errno("ENOENT", "/Volumes/NAS/ITW.wav"))));
    expect(expliquer(absent).message).toMatch(/« ITW\.wav »/);
    expect(deserialiser(serialiser(Object.assign(new Error("x"), { name: "AbortError" }))).name).toBe("AbortError");
  });
});
