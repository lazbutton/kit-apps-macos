/**
 * Le traitement sans interface, pour tester vite et automatiser :
 *   npm run cli -- <fichiers ou dossiers…> [--prereglage id] [--sortie dossier] [--json]
 *   npm run cli -- --liste            préréglages disponibles
 * Utilise les réglages et préréglages de l'app (~/Library/Application Support/<Nom>), sans les modifier.
 * Ctrl-C annule proprement (outils arrêtés, fichiers partiels supprimés) ; un second Ctrl-C quitte aussitôt.
 * Code de sortie : 0 si tout est OK ou à vérifier, 1 en cas d'erreur, 130 après une interruption.
 */
import os from "node:os";
import path from "node:path";
import { taille } from "@commun/format";
import { texteRapport } from "@briques/file-de-travaux/commun/rapport";
import { LIBELLES_ETATS, type Travail } from "@briques/file-de-travaux/commun/types";
import paquet from "../../../package.json";
import { initialiserJournal } from "@principal/journal";
import { creerServices } from "./services";

interface Options {
  chemins: string[];
  prereglage?: string;
  sortie?: string;
  json: boolean;
  liste: boolean;
  donnees: string;
}

function lireOptions(argv: string[]): Options {
  const o: Options = {
    chemins: [],
    json: false,
    liste: false,
    donnees: path.join(os.homedir(), "Library", "Application Support", paquet.productName),
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--prereglage" || a === "-p") o.prereglage = argv[++i];
    else if (a === "--sortie" || a === "-s") o.sortie = path.resolve(argv[++i] ?? ".");
    else if (a === "--donnees") o.donnees = path.resolve(argv[++i] ?? ".");
    else if (a === "--json") o.json = true;
    else if (a === "--liste") o.liste = true;
    else if (a === "--aide" || a === "-h") {
      console.log("Usage : npm run cli -- <fichiers ou dossiers…> [--prereglage id] [--sortie dossier] [--json] | --liste");
      process.exit(0);
    } else o.chemins.push(path.resolve(a));
  }
  return o;
}

async function principal(): Promise<void> {
  const o = lireOptions(process.argv.slice(2));
  initialiserJournal(path.join(os.tmpdir(), `${paquet.name}-cli`), { console: false });
  const etats = new Map<string, string>();
  const s = creerServices(
    o.donnees,
    {
      surMaj: (t: Travail) => {
        if (o.json || t.etat === "attente" || etats.get(t.id) === t.etat) return;
        etats.set(t.id, t.etat);
        console.log(`${LIBELLES_ETATS[t.etat].padEnd(13)} ${t.nom}${t.etape ? ` · ${t.etape}` : ""}`);
      },
    },
    { persister: false, gardien: true },
  );

  if (o.liste) {
    for (const p of s.prereglages.lister()) console.log(`${p.id.padEnd(24)} ${p.nom}${p.integre ? "" : " (personnel)"}`);
    return;
  }
  if (!o.chemins.length) throw new Error("Indiquez au moins un fichier ou un dossier (--aide).");

  let interrompu = false;
  process.on("SIGINT", () => {
    if (interrompu) process.exit(130);
    interrompu = true;
    console.error("\nInterruption : annulation des travaux en cours (Ctrl-C de nouveau pour quitter aussitôt).");
    s.file.annulerTout();
  });
  // Les réglages de l'utilisateur sont lus mais jamais modifiés : --sortie ne vaut que pour ce lancement.
  if (o.sortie) s.reglages.surcharger({ sortie: { emplacement: "dossier", dossier: o.sortie } });

  const p = s.prereglages.lireOuPremier(o.prereglage);
  if (o.prereglage && p.id !== o.prereglage) throw new Error(`Préréglage inconnu : ${o.prereglage} (--liste)`);
  if (!o.json) console.log(`Préréglage « ${p.nom} »\n`);
  const { refus } = await s.ajouterFichiers(o.chemins, p.id, "manuel");
  for (const r of refus) console.error(`Refusé : ${r.chemin} — ${r.raison}`);
  await s.file.attendreFin();
  s.gardien?.arreter();

  const travaux = s.file.lister();
  if (o.json) console.log(JSON.stringify(travaux, null, 2));
  else {
    for (const t of travaux) console.log(`\n${texteRapport(t)}`);
    const total = travaux.reduce((n, t) => n + t.taille, 0);
    console.log(`\n${travaux.length} fichier(s), ${taille(total)}.`);
  }
  if (travaux.some((t) => t.etat === "erreur") || (!travaux.length && refus.length)) process.exitCode = 1;
  if (interrompu) process.exitCode = 130;
}

principal().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
});
