import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cheminDeUrl, urlApercu } from "./adresse";
import { servirFichier } from "./servir";
import { typeMime } from "./types-mime";

describe("adresses apercu://", () => {
  it("encode le chemin sans ambiguïté (espaces, accents, #, ?), et le retrouve", () => {
    const chemin = "/Users/moi/Musique/chloé/Bounces/titre #2 ? (mix).wav";
    const url = urlApercu(chemin);
    expect(url).toMatch(/^apercu:\/\/f\/[A-Za-z0-9_-]+$/);
    expect(cheminDeUrl(url)).toBe(chemin);
    expect(cheminDeUrl(`${url}?convertir`)).toBe(chemin);
  });

  it("refuse un chemin relatif, un autre protocole, une adresse mal formée", () => {
    expect(cheminDeUrl("apercu://f/Li4vZXRj")).toBeNull(); // « ../etc »
    expect(cheminDeUrl("https://exemple.fr/x")).toBeNull();
    expect(cheminDeUrl("pas une adresse")).toBeNull();
  });

  it("donne le type MIME d'après l'extension", () => {
    expect(typeMime("/a/b.JPG")).toBe("image/jpeg");
    expect(typeMime("/a/b.wav")).toBe("audio/wav");
    expect(typeMime("/a/PreviewMovie.mp4")).toBe("video/mp4");
    expect(typeMime("/a/b.inconnu")).toBe("application/octet-stream");
  });
});

describe("servirFichier", () => {
  const dossiers: string[] = [];
  afterEach(() => {
    for (const d of dossiers.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });
  const fichier = (contenu: string) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "kit-apercus-"));
    dossiers.push(d);
    const f = path.join(d, "son.wav");
    fs.writeFileSync(f, contenu);
    return f;
  };
  const requete = (range?: string) => new Request("apercu://f/x", { headers: range ? { range } : {} });

  it("sert le fichier entier, avec son type et sa taille", async () => {
    const r = await servirFichier(fichier("0123456789"), requete(), "audio/wav");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("audio/wav");
    expect(r.headers.get("content-length")).toBe("10");
    expect(r.headers.get("accept-ranges")).toBe("bytes");
    expect(await r.text()).toBe("0123456789");
  });

  it("sert une plage : bornée, ouverte, ou les derniers octets", async () => {
    const f = fichier("0123456789");
    const bornee = await servirFichier(f, requete("bytes=2-5"), "audio/wav");
    expect(bornee.status).toBe(206);
    expect(bornee.headers.get("content-range")).toBe("bytes 2-5/10");
    expect(await bornee.text()).toBe("2345");
    expect(await (await servirFichier(f, requete("bytes=7-"), "audio/wav")).text()).toBe("789");
    expect(await (await servirFichier(f, requete("bytes=-3"), "audio/wav")).text()).toBe("789");
    // une fin au-delà du fichier est ramenée à sa fin
    expect((await servirFichier(f, requete("bytes=8-99"), "audio/wav")).headers.get("content-range")).toBe("bytes 8-9/10");
  });

  it("refuse une plage hors du fichier, et sert un fichier vide", async () => {
    const hors = await servirFichier(fichier("0123"), requete("bytes=10-"), "audio/wav");
    expect(hors.status).toBe(416);
    expect(hors.headers.get("content-range")).toBe("bytes */4");
    const vide = await servirFichier(fichier(""), requete("bytes=0-"), "audio/wav");
    expect(vide.status).toBe(200);
    expect(await vide.text()).toBe("");
  });
});
