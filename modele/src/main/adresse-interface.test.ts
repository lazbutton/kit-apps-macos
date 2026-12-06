import path from "node:path";
import { describe, expect, it } from "vitest";
import { fichierInterface, origineAutorisee, typeInterface, URL_INTERFACE } from "./adresse-interface";

const racine = "/Applications/Essai.app/Contents/Resources/app.asar/out/renderer";

describe("fichierInterface (protocole app://interface)", () => {
  it("donne le fichier du dossier de l'interface, page d'accueil comprise", () => {
    expect(fichierInterface(racine, URL_INTERFACE)).toBe(path.join(racine, "index.html"));
    expect(fichierInterface(racine, "app://interface/")).toBe(path.join(racine, "index.html"));
    expect(fichierInterface(racine, "app://interface/index.html?vue=catalogue")).toBe(path.join(racine, "index.html"));
    expect(fichierInterface(racine, "app://interface/assets/index-Dd_MtFv1.js")).toBe(path.join(racine, "assets/index-Dd_MtFv1.js"));
    expect(fichierInterface(racine, "app://interface/assets/Inter%20Var.ttf")).toBe(path.join(racine, "assets/Inter Var.ttf"));
  });

  it("ne sort jamais du dossier, quel que soit l'encodage", () => {
    const sorties = [
      "app://interface/..%2f..%2f..%2fetc%2fhosts",
      "app://interface/assets/..%2F..%2F..%2Fetc/hosts",
      "app://interface/%2e%2e%2f%2e%2e%2fetc/hosts",
      "app://interface/..%5c..%5cetc%5chosts",
      "app://interface/%2e%2e",
      "app://interface/index.html%00.png",
    ];
    for (const url of sorties) {
      const f = fichierInterface(racine, url);
      expect(f === null || (f.startsWith(`${racine}${path.sep}`) && !f.includes("..")), url).toBe(true);
    }
    // les « .. » littéraux sont résolus par l'analyse de l'adresse : on reste dans le dossier
    expect(fichierInterface(racine, "app://interface/../../etc/hosts")).toBe(path.join(racine, "etc/hosts"));
    expect(fichierInterface(racine, "app://interface/..%2f..%2fetc%2fhosts")).toBeNull();
    expect(fichierInterface(racine, "app://interface/%E0%A4%A")).toBeNull(); // encodage invalide
  });

  it("refuse un autre hôte, un autre protocole, une adresse mal formée", () => {
    expect(fichierInterface(racine, "app://autre/index.html")).toBeNull();
    expect(fichierInterface(racine, "file:///etc/hosts")).toBeNull();
    expect(fichierInterface(racine, "apercu://f/abc")).toBeNull();
    expect(fichierInterface(racine, "pas une adresse")).toBeNull();
  });

  it("donne le type MIME des fichiers construits", () => {
    expect(typeInterface("/r/index.html")).toBe("text/html; charset=utf-8");
    expect(typeInterface("/r/assets/index.js")).toBe("text/javascript; charset=utf-8");
    expect(typeInterface("/r/assets/index.CSS")).toBe("text/css; charset=utf-8");
    expect(typeInterface("/r/assets/Inter.ttf")).toBe("font/ttf");
    expect(typeInterface("/r/assets/logo.svg")).toBe("image/svg+xml");
    expect(typeInterface("/r/assets/icone.png")).toBe("image/png");
    expect(typeInterface("/r/assets/inconnu.xyz")).toBe("application/octet-stream");
  });
});

describe("origineAutorisee (expéditeur des appels IPC)", () => {
  it("accepte l'interface construite", () => {
    expect(origineAutorisee("app://interface/index.html?vue=catalogue")).toBe(true);
    expect(origineAutorisee("app://interface/")).toBe(true);
  });

  it("refuse file://, un autre hôte, une page web, une adresse vide", () => {
    expect(origineAutorisee("file:///Applications/Essai.app/Contents/Resources/app.asar/out/renderer/index.html")).toBe(false);
    expect(origineAutorisee("app://autre/index.html")).toBe(false);
    expect(origineAutorisee("app://moi@interface/index.html")).toBe(false);
    expect(origineAutorisee("https://exemple.fr/")).toBe(false);
    expect(origineAutorisee("about:blank")).toBe(false);
    expect(origineAutorisee("")).toBe(false);
  });

  it("accepte le serveur de développement à l'origine exacte seulement", () => {
    const dev = "http://localhost:5173";
    expect(origineAutorisee("http://localhost:5173/?vue=catalogue", dev)).toBe(true);
    expect(origineAutorisee("http://localhost:5173/src/index.html", `${dev}/`)).toBe(true);
    // un préfixe commun ne suffit plus (startsWith acceptait ces adresses)
    expect(origineAutorisee("http://localhost:51730/", dev)).toBe(false);
    expect(origineAutorisee("http://localhost:5173.exemple.fr/", dev)).toBe(false);
    expect(origineAutorisee("https://localhost:5173/", dev)).toBe(false);
    expect(origineAutorisee("http://localhost:5173/", undefined)).toBe(false);
    expect(origineAutorisee("http://localhost:5173/", "pas une adresse")).toBe(false);
  });
});
