/**
 * Gardien des outils externes : un petit processus sh, détaché de l'app, qui attend qu'elle s'arrête puis
 * arrête les outils (ffmpeg…) encore en cours. Sans lui, un outil lancé par un traitement survivrait à un
 * arrêt brutal de l'app (plantage, « Forcer à quitter ») : les processus de traitement disparaissent alors
 * sans rien pouvoir faire, et leurs outils, chacun dans son groupe de processus, continueraient seuls.
 *
 * Le gardien lit son entrée standard, dont l'app tient l'autre bout : quelle que soit la façon dont l'app
 * s'arrête, le système ferme ce tube et le gardien se réveille (sans scruter). Il arrête alors les groupes
 * notés dans son fichier, que l'app tient à jour à chaque outil lancé ou terminé.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import type { Socket } from "node:net";
import os from "node:os";
import path from "node:path";
import { tuerGroupe } from "./processus";

const SCRIPT = `read -r _
[ -f "$1" ] || exit 0
while read -r pid; do
  case "$pid" in ''|*[!0-9]*) ;; *) kill -9 -"$pid" 2>/dev/null ;; esac
done < "$1"
rm -f "$1"`;

export class GardienOutils {
  private groupes = new Set<number>();
  private processus: ChildProcess | null = null;
  /** Un fichier par session, dans le dossier temporaire (l'app et l'outil en ligne de commande peuvent tourner ensemble). */
  readonly fichier = path.join(os.tmpdir(), `kit-gardien-${process.pid}-${randomBytes(4).toString("hex")}.txt`);

  demarrer(): void {
    if (this.processus) return;
    const p = spawn("/bin/sh", ["-c", SCRIPT, "gardien", this.fichier], { detached: true, stdio: ["pipe", "ignore", "ignore"] });
    p.on("error", () => {}); // sans /bin/sh (improbable) : pas de gardien, rien d'autre ne change
    p.stdin?.on("error", () => {});
    // ni le gardien ni son tube ne retiennent l'app (ou l'outil en ligne de commande) à la sortie
    p.unref();
    (p.stdin as Socket | null)?.unref();
    this.processus = p;
  }

  /** Numéro du processus gardien (diagnostic, tests). */
  pid(): number | undefined {
    return this.processus?.pid;
  }

  /** Un outil a démarré : `pid` est aussi son groupe (executer() lance chaque outil dans le sien). */
  ajouter(pid: number): void {
    this.groupes.add(pid);
    this.ecrire();
  }

  retirer(pid: number): void {
    if (this.groupes.delete(pid)) this.ecrire();
  }

  /** Sortie normale de l'app : les outils encore notés sont arrêtés ici, le gardien s'arrête sans rien faire. */
  arreter(): void {
    for (const pid of this.groupes) tuerGroupe(pid, "SIGKILL");
    this.groupes.clear();
    fs.rmSync(this.fichier, { force: true });
    this.lacher();
  }

  /** Ferme le tube sans toucher à la liste : le gardien agit comme après un arrêt brutal de l'app (essais). */
  lacher(): void {
    this.processus?.stdin?.end();
    this.processus = null;
  }

  private ecrire(): void {
    try {
      fs.writeFileSync(this.fichier, [...this.groupes].map((pid) => `${pid}\n`).join(""));
    } catch {
      // au mieux : sans liste, le gardien n'arrête rien
    }
  }
}
