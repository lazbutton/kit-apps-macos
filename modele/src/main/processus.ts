/**
 * Lancement des outils externes (ffmpeg, gzip…). Toujours sans shell, avec un tableau d'arguments :
 * les noms de fichiers contiennent des espaces, des accents et des apostrophes.
 *
 *   const res = await executer(chemin, { args: ["-i", entree, …], signal, surLigne: (l, flux) => … });
 *   await executerOuEchouer(…)   // lève ErreurExecution (dernières lignes d'erreur) si le code n'est pas 0
 */
import { spawn } from "node:child_process";
import type { Readable } from "node:stream";
import { ErreurTravail } from "./erreurs";

export interface OptionsExecution {
  args?: readonly string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  /** Annulation : le processus reçoit SIGTERM, puis SIGKILL après 2 s ; la promesse est rejetée (AbortError). */
  signal?: AbortSignal;
  /** Entrée standard : texte, octets ou flux (ex. fs.createReadStream). */
  entree?: string | Buffer | Readable;
  /** Appelée pour chaque ligne de la sortie (stdout) ou des erreurs (stderr), y compris les lignes terminées par \r. */
  surLigne?: (ligne: string, flux: "sortie" | "erreur") => void;
  /** Flux de sortie brut à rediriger (ex. vers un fichier) ; la sortie n'est alors pas conservée en texte. */
  versFlux?: NodeJS.WritableStream;
  /** Délai maximal en millisecondes. */
  delaiMs?: number;
  /** Nombre de caractères gardés par flux (la fin est conservée). Défaut : 1 000 000. */
  limite?: number;
}

export interface ResultatExecution {
  code: number | null;
  signal: NodeJS.Signals | null;
  sortie: string;
  erreurs: string;
  dureeMs: number;
}

/**
 * Échec d'un outil externe, avec un code stable : OUTIL (code de sortie non nul), DELAI_OUTIL,
 * OUTIL_ABSENT, LANCEMENT, LECTURE (entrée illisible), ECRITURE (sortie impossible à écrire).
 */
export class ErreurExecution extends ErreurTravail {
  constructor(
    message: string,
    code: string,
    readonly resultat?: ResultatExecution,
  ) {
    super(message, code);
    this.name = "ErreurExecution";
  }
}

type Observateur = (evenement: "lance" | "fini" | "activite", pid: number) => void;
const observateurs = new Set<Observateur>();

/**
 * Suit les outils lancés par executer() : le processus de traitement les signale au principal, qui peut
 * ainsi les arrêter si ce processus s'arrête brutalement.
 */
export function observerProcessus(fn: Observateur): () => void {
  observateurs.add(fn);
  return () => observateurs.delete(fn);
}

/** Envoie un signal à un groupe de processus (l'outil et ses sous-processus). Faux si le groupe n'existe plus. */
export function tuerGroupe(pid: number, sig: NodeJS.Signals = "SIGKILL"): boolean {
  try {
    process.kill(-pid, sig);
    return true;
  } catch {
    return false;
  }
}

export function erreurAnnulation(): Error {
  const e = new Error("Opération annulée");
  e.name = "AbortError";
  return e;
}

export const estAnnulation = (e: unknown): boolean => e instanceof Error && e.name === "AbortError";

/** Découpe un flux de texte en lignes (\n, \r\n ou \r seul, comme les barres de progression). */
function decoupeur(fn: (ligne: string) => void) {
  let reste = "";
  return {
    ajouter(morceau: string) {
      let texte = reste + morceau;
      let garde = "";
      if (texte.endsWith("\r")) {
        garde = "\r";
        texte = texte.slice(0, -1);
      }
      const lignes = texte.split(/\r\n|\r|\n/);
      reste = (lignes.pop() ?? "") + garde;
      for (const l of lignes) if (l.trim()) fn(l);
    },
    finir() {
      const l = reste.replace(/\r$/, "");
      reste = "";
      if (l.trim()) fn(l);
    },
  };
}

export function executer(commande: string, options: OptionsExecution = {}): Promise<ResultatExecution> {
  const { args = [], signal, entree, surLigne, versFlux, delaiMs, limite = 1_000_000 } = options;
  return new Promise((resoudre, rejeter) => {
    if (signal?.aborted) {
      rejeter(erreurAnnulation());
      return;
    }
    const debut = Date.now();
    let sortie = "";
    let erreurs = "";
    let fini = false;
    let raisonArret: "annulation" | "delai" | null = null;
    let minuterieKill: NodeJS.Timeout | undefined;
    let minuterieDelai: NodeJS.Timeout | undefined;

    // Groupe de processus à part (detached) : l'arrêt touche aussi les sous-processus de l'outil.
    const enfant = spawn(commande, [...args], {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: false,
      detached: true,
      stdio: [entree === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    const pid = enfant.pid;
    if (pid) for (const fn of observateurs) fn("lance", pid);

    const signaler = (sig: NodeJS.Signals) => {
      if (!pid || !tuerGroupe(pid, sig)) enfant.kill(sig);
    };
    const arreter = (raison: "annulation" | "delai") => {
      if (fini || raisonArret) return;
      raisonArret = raison;
      signaler("SIGTERM");
      minuterieKill = setTimeout(() => signaler("SIGKILL"), 2000);
    };
    const surAbandon = () => arreter("annulation");
    signal?.addEventListener("abort", surAbandon, { once: true });
    if (delaiMs) minuterieDelai = setTimeout(() => arreter("delai"), delaiMs);

    const terminer = (fn: () => void) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuterieKill);
      clearTimeout(minuterieDelai);
      signal?.removeEventListener("abort", surAbandon);
      if (pid) for (const obs of observateurs) obs("fini", pid);
      fn();
    };

    const lignesSortie = decoupeur((l) => surLigne?.(l, "sortie"));
    const lignesErreurs = decoupeur((l) => surLigne?.(l, "erreur"));
    // signe de vie (au plus une fois par seconde) : un outil qui écrit n'est pas bloqué
    let derniereActivite = 0;
    const actif = () => {
      const maintenant = Date.now();
      if (!pid || maintenant - derniereActivite < 1000) return;
      derniereActivite = maintenant;
      for (const fn of observateurs) fn("activite", pid);
    };

    // Avec versFlux, on attend aussi que le flux de destination ait tout écrit.
    const finFlux = new Promise<void>((ok, echec) => {
      if (!versFlux) return ok();
      versFlux.on("finish", () => ok());
      versFlux.on("error", echec);
    });
    finFlux.catch(() => {
      // traité à la fermeture du processus
    });

    if (versFlux) {
      enfant.stdout!.on("data", actif);
      enfant.stdout!.pipe(versFlux);
    } else {
      enfant.stdout!.setEncoding("utf8");
      enfant.stdout!.on("data", (morceau: string) => {
        actif();
        sortie = (sortie + morceau).slice(-limite);
        if (surLigne) lignesSortie.ajouter(morceau);
      });
    }
    enfant.stderr!.setEncoding("utf8");
    enfant.stderr!.on("data", (morceau: string) => {
      actif();
      erreurs = (erreurs + morceau).slice(-limite);
      if (surLigne) lignesErreurs.ajouter(morceau);
    });

    if (entree !== undefined && enfant.stdin) {
      enfant.stdin.on("error", () => {
        // le processus a fermé son entrée (EPIPE) : son code de sortie dira ce qui s'est passé
      });
      if (typeof entree === "string" || Buffer.isBuffer(entree)) enfant.stdin.end(entree);
      else {
        entree.on("error", (e) => {
          arreter("annulation");
          terminer(() => rejeter(new ErreurExecution(`lecture de l'entrée impossible : ${e.message}`, "LECTURE")));
        });
        entree.pipe(enfant.stdin);
      }
    }

    enfant.on("error", (e) => {
      const absent = (e as NodeJS.ErrnoException).code === "ENOENT";
      terminer(() => rejeter(new ErreurExecution(`impossible de lancer ${commande} : ${e.message}`, absent ? "OUTIL_ABSENT" : "LANCEMENT")));
    });

    enfant.on("close", (code, sig) => {
      lignesSortie.finir();
      lignesErreurs.finir();
      const resultat: ResultatExecution = { code, signal: sig, sortie, erreurs, dureeMs: Date.now() - debut };
      const conclure = (erreurFlux?: unknown) =>
        terminer(() => {
          if (raisonArret === "annulation") rejeter(erreurAnnulation());
          else if (raisonArret === "delai") rejeter(new ErreurExecution(`${commande} : délai dépassé (${delaiMs} ms)`, "DELAI_OUTIL", resultat));
          else if (erreurFlux) rejeter(new ErreurExecution(`écriture impossible : ${String((erreurFlux as Error).message ?? erreurFlux)}`, "ECRITURE", resultat));
          else resoudre(resultat);
        });
      if (raisonArret) conclure();
      else finFlux.then(() => conclure(), conclure);
    });
  });
}

/** Dernières lignes utiles des erreurs (ou de la sortie), pour un message lisible. */
export function resumeErreur(res: ResultatExecution, lignes = 6): string {
  const texte = res.erreurs.trim() || res.sortie.trim();
  return texte.split(/\r?\n/).filter((l) => l.trim()).slice(-lignes).join("\n");
}

/** Comme executer(), mais lève une ErreurExecution si le code de sortie n'est pas 0. */
export async function executerOuEchouer(commande: string, options: OptionsExecution = {}): Promise<ResultatExecution> {
  const res = await executer(commande, options);
  if (res.code !== 0) {
    const nom = commande.split("/").pop();
    const detail = resumeErreur(res);
    throw new ErreurExecution(`${nom} a échoué (code ${res.code ?? res.signal})${detail ? ` :\n${detail}` : ""}`, "OUTIL", res);
  }
  return res;
}

/** Ligne « cle=valeur » (ex. ffmpeg -progress pipe:1 → out_time_us=1234). */
export function lireCleValeur(ligne: string): [string, string] | null {
  const m = /^\s*([\w.-]+)=(.*)$/.exec(ligne);
  return m ? [m[1], m[2].trim()] : null;
}

/**
 * Suivi de progression d'un outil qui écrit des lignes « cle=valeur » (ffmpeg -progress pipe:1) :
 *   surLigne: progressionParCle("out_time_us", dureeSecondes * 1e6, ctx.progression)
 */
export function progressionParCle(cle: string, total: number, rappel: (fraction: number) => void) {
  return (ligne: string): void => {
    const kv = lireCleValeur(ligne);
    if (!kv || total <= 0) return;
    if (kv[0] === cle) {
      const v = Number(kv[1]);
      if (Number.isFinite(v)) rappel(Math.min(1, Math.max(0, v / total)));
    } else if (kv[0] === "progress" && kv[1] === "end") rappel(1);
  };
}

/** Dernier bloc JSON { … } d'un texte (ex. le rapport de loudnorm dans stderr), ou null. */
export function dernierJson(texte: string): unknown {
  for (let fin = texte.lastIndexOf("}"); fin >= 0; fin = texte.lastIndexOf("}", fin - 1)) {
    let profondeur = 0;
    for (let i = fin; i >= 0; i--) {
      if (texte[i] === "}") profondeur++;
      else if (texte[i] === "{") profondeur--;
      if (profondeur === 0) {
        try {
          return JSON.parse(texte.slice(i, fin + 1));
        } catch {
          break;
        }
      }
    }
  }
  return null;
}
