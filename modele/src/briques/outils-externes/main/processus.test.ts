import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough, Readable, Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { dernierJson, ErreurExecution, executer, executerOuEchouer, lireCleValeur, observerProcessus, progressionParCle } from "./processus";

const node = process.execPath;
const script = (code: string) => ["-e", code];
const erreurSysteme = (code: string) => Object.assign(new Error(`${code}: échec simulé`), { code });

/** Sortie qui échoue (disque plein, volume coupé…) après `octets` reçus. */
const sortieQuiEchoue = (code: string, octets = 2_000_000) => {
  let recus = 0;
  return new Writable({
    write(morceau: Buffer, _codage, fin) {
      recus += morceau.length;
      fin(recus > octets ? erreurSysteme(code) : undefined);
    },
  });
};

/** Entrée sans fin, incompressible (un bloc aléatoire plus grand que la fenêtre de gzip) : gzip ne finit jamais seul. */
const entreeSansFin = () => {
  const bloc = randomBytes(64 * 1024);
  return new Readable({
    read() {
      this.push(bloc);
    },
  });
};

/** Exécute fn en suivant l'outil lancé : son pid, et s'il était bien mort quand « fini » a été annoncé. */
async function suivre<T>(fn: () => Promise<T>) {
  const suivi = { pid: 0, mortAuFini: false };
  const arret = observerProcessus((evenement, pid) => {
    if (evenement === "lance") suivi.pid = pid;
    if (evenement === "fini") suivi.mortAuFini = !vivant(pid);
  });
  try {
    return { suivi, resultat: await fn().then((valeur) => ({ valeur }), (erreur: unknown) => ({ erreur })) };
  } finally {
    arret();
  }
}

const vivant = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe("processus", () => {
  it("passe les arguments tels quels (espaces, accents, apostrophes) et lit les lignes", async () => {
    const lignes: string[] = [];
    const res = await executer(node, {
      args: [...script("console.log(process.argv[1]); process.stderr.write('a\\rb\\r\\nc')"), "l'émission du jour.wav"],
      surLigne: (l, flux) => lignes.push(`${flux}:${l}`),
    });
    expect(res.code).toBe(0);
    expect(res.sortie.trim()).toBe("l'émission du jour.wav");
    expect(lignes).toEqual(["sortie:l'émission du jour.wav", "erreur:a", "erreur:b", "erreur:c"]);
  });

  it("transmet l'entrée standard", async () => {
    const res = await executer(node, { args: script("process.stdin.pipe(process.stdout)"), entree: "bonjour" });
    expect(res.sortie).toBe("bonjour");
  });

  it("lève une erreur lisible si le code n'est pas 0", async () => {
    const promesse = executerOuEchouer(node, { args: script("console.error('fichier illisible'); process.exit(3)") });
    await expect(promesse).rejects.toBeInstanceOf(ErreurExecution);
    await expect(promesse).rejects.toThrow(/code 3.*\n.*fichier illisible/s);
  });

  it("annule un processus en cours (AbortError)", async () => {
    const controleur = new AbortController();
    const debut = Date.now();
    const promesse = executer(node, { args: script("setTimeout(() => {}, 10000)"), signal: controleur.signal });
    setTimeout(() => controleur.abort(), 100);
    await expect(promesse).rejects.toMatchObject({ name: "AbortError" });
    expect(Date.now() - debut).toBeLessThan(3000);
  });

  it("l'annulation arrête aussi les sous-processus de l'outil", async () => {
    let petitEnfant = 0;
    const controleur = new AbortController();
    const promesse = executer(node, {
      args: script(
        "const c = require('child_process').spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); console.log(c.pid); setInterval(() => {}, 1000)",
      ),
      signal: controleur.signal,
      surLigne: (l) => {
        petitEnfant = Number(l);
        controleur.abort();
      },
    });
    await expect(promesse).rejects.toMatchObject({ name: "AbortError" });
    await new Promise((r) => setTimeout(r, 200));
    expect(petitEnfant).toBeGreaterThan(0);
    expect(() => process.kill(petitEnfant, 0)).toThrow();
  });

  it("signale un programme introuvable, avec un code stable", async () => {
    await expect(executer("/nulle/part/outil")).rejects.toMatchObject({ code: "OUTIL_ABSENT", message: expect.stringMatching(/impossible de lancer/) });
    await expect(executerOuEchouer(node, { args: script("process.exit(3)") })).rejects.toMatchObject({ code: "OUTIL" });
  });

  it("suit une progression « cle=valeur » (ffmpeg -progress)", async () => {
    const fractions: number[] = [];
    await executer(node, {
      args: script("for (const t of [0, 500000, 1500000]) console.log('out_time_us=' + t + '\\nspeed=300x'); console.log('progress=end')"),
      surLigne: progressionParCle("out_time_us", 2_000_000, (f) => fractions.push(f)),
    });
    expect(fractions).toEqual([0, 0.25, 0.75, 1]);
  });

  it("lit les lignes cle=valeur et le dernier bloc JSON", () => {
    expect(lireCleValeur("out_time_us=1500000")).toEqual(["out_time_us", "1500000"]);
    expect(lireCleValeur("progress=end")).toEqual(["progress", "end"]);
    expect(lireCleValeur("Stream #0:0")).toBeNull();
    const stderr = '[Parsed_loudnorm_0] {"a": 1}\nbla\n[Parsed_loudnorm_0 @ 0x1]\n{\n "input_i" : "-13.96",\n "x": {"y": 2}\n}\n';
    expect(dernierJson(stderr)).toEqual({ input_i: "-13.96", x: { y: 2 } });
    expect(dernierJson("rien")).toBeNull();
  });

  it("une sortie qui échoue (disque plein) arrête l'outil aussitôt, avec un code stable", async () => {
    const entree = entreeSansFin();
    const debut = Date.now();
    const { suivi, resultat } = await suivre(() => executer("/usr/bin/gzip", { args: ["-c", "-1"], entree, versFlux: sortieQuiEchoue("ENOSPC") }));
    expect(Date.now() - debut).toBeLessThan(1000);
    expect(resultat).toMatchObject({ erreur: { name: "ErreurExecution", code: "ECRITURE", transitoire: false } });
    expect((resultat as { erreur: Error }).erreur.message).toMatch(/^gzip : écriture de la sortie impossible\. Disque plein/);
    // aucun gzip ne reste, l'entrée est fermée, et le gardien n'apprend « fini » qu'une fois l'outil mort
    expect(suivi.pid).toBeGreaterThan(0);
    expect(vivant(suivi.pid)).toBe(false);
    expect(suivi.mortAuFini).toBe(true);
    expect(entree.destroyed).toBe(true);
  });

  it.each([
    ["EIO", true],
    ["ENOTCONN", true],
    ["ESTALE", true],
    ["ETIMEDOUT", true],
    ["ENOSPC", false],
    ["EACCES", false],
    ["EROFS", false],
  ])("une sortie en échec %s est passagère : %s", async (code, transitoire) => {
    const { suivi, resultat } = await suivre(() =>
      executer("/usr/bin/gzip", { args: ["-c", "-1"], entree: entreeSansFin(), versFlux: sortieQuiEchoue(code, 200_000) }),
    );
    expect(resultat).toMatchObject({ erreur: { code: "ECRITURE", transitoire } });
    expect(vivant(suivi.pid)).toBe(false);
  });

  it("une entrée qui échoue arrête l'outil (LECTURE), sans couper le SIGKILL", async () => {
    let envoyes = 0;
    const entree = new Readable({
      read() {
        if (++envoyes > 20) this.destroy(erreurSysteme("EIO"));
        else this.push(randomBytes(64 * 1024));
      },
    });
    const { suivi, resultat } = await suivre(() => executer("/usr/bin/gzip", { args: ["-c"], entree, versFlux: new Writable({ write: (_m, _c, fin) => fin() }) }));
    expect(resultat).toMatchObject({ erreur: { code: "LECTURE", transitoire: true } });
    expect((resultat as { erreur: Error }).erreur.message).toMatch(/^gzip : lecture de l'entrée impossible\. Erreur de lecture/);
    expect(vivant(suivi.pid)).toBe(false);
    expect(suivi.mortAuFini).toBe(true);
  });

  it("vers un flux dont personne ne lit la sortie (empreinte, PassThrough) : seule l'écriture compte", async () => {
    const empreinte = createHash("sha256");
    const res = await executer("/bin/echo", { args: ["bonjour"], versFlux: empreinte });
    expect(res.code).toBe(0);
    expect(empreinte.digest("hex")).toBe(createHash("sha256").update("bonjour\n").digest("hex"));
    const passage = new PassThrough();
    expect((await executer("/bin/echo", { args: ["bonjour"], versFlux: passage })).code).toBe(0);
    expect(String(passage.read())).toBe("bonjour\n");
  });

  it("vers un fichier : la promesse attend qu'il soit écrit et fermé", async () => {
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "processus-"));
    try {
      const fichier = path.join(dossier, "sortie.txt");
      const flux = fs.createWriteStream(fichier);
      await executer("/bin/echo", { args: ["bonjour"], versFlux: flux });
      expect(flux.closed).toBe(true);
      expect(fs.readFileSync(fichier, "utf8")).toBe("bonjour\n");
    } finally {
      fs.rmSync(dossier, { recursive: true, force: true });
    }
  });

  it("outil fini mais écriture qui n'aboutit pas (volume bloqué) : annulation et délai concluent quand même", async () => {
    const sortieBloquee = () => new Writable({ write: (_m, _c, fin) => fin(), final: () => {} });
    const controleur = new AbortController();
    setTimeout(() => controleur.abort(), 200);
    await expect(executer("/bin/echo", { args: ["bonjour"], versFlux: sortieBloquee(), signal: controleur.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    const debut = Date.now();
    await expect(executer("/bin/echo", { args: ["bonjour"], versFlux: sortieBloquee(), delaiMs: 200 })).rejects.toMatchObject({
      code: "DELAI_OUTIL",
      resultat: { code: 0 },
    });
    expect(Date.now() - debut).toBeLessThan(1000);
  });

  it("un outil qui ignore SIGTERM est tué (SIGKILL) avant que la promesse ne soit rejetée", async () => {
    // ignore SIGTERM et les écritures refusées : seul SIGKILL l'arrête
    const code =
      "process.on('SIGTERM', () => {}); process.stdout.on('error', () => {}); const b = Buffer.alloc(65536, 1); setInterval(() => process.stdout.write(b), 1)";
    const debut = Date.now();
    const { suivi, resultat } = await suivre(() => executer(node, { args: script(code), versFlux: sortieQuiEchoue("EIO", 200_000) }));
    expect(Date.now() - debut).toBeGreaterThanOrEqual(1900);
    expect(resultat).toMatchObject({ erreur: { code: "ECRITURE", transitoire: true, resultat: { signal: "SIGKILL" } } });
    expect(vivant(suivi.pid)).toBe(false);
    expect(suivi.mortAuFini).toBe(true);
  });
});
