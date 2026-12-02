import { describe, expect, it } from "vitest";
import { dernierJson, ErreurExecution, executer, executerOuEchouer, lireCleValeur, progressionParCle } from "./processus";

const node = process.execPath;
const script = (code: string) => ["-e", code];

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
});
