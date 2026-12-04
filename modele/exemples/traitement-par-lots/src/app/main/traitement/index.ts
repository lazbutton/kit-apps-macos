/**
 * ⚠ PROPRE À L'APP : le traitement d'un fichier, à remplacer par le vôtre (voir le LISEZMOI de l'exemple).
 *
 * Tout traitement suit les mêmes trois étapes :
 *  1. analyse : mesurer la source (sans la modifier) ;
 *  2. traitement : produire chaque sortie dans un fichier temporaire, puis la renommer (atomique) ;
 *  3. vérification : re-mesurer ce qui a été produit et le comparer à l'attendu (contrôles).
 * Exemple : copie vérifiée et archive gzip, avec comparaison des empreintes SHA-256.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Transform, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import type { Reglages } from "@app/commun/reglages";
import type { BINAIRES, ParametresPrereglage } from "@app/commun/traitement";
import { pourcentage, taille } from "@commun/format";
import { dossierDeSortie, nomDeSortie, type SortiesTraitement } from "@briques/fichiers/main/fichiers";
import type { Controle } from "@briques/file-de-travaux/commun/types";
import type { ContexteTravail, ResultatTravail } from "@briques/file-de-travaux/main/travaux";
import { estAnnulation, executer, executerOuEchouer } from "@briques/outils-externes/main/processus";
import type { Prereglage } from "@briques/prereglages/commun/prereglage";
import { controleArchive, controleCopie, controleGain, controleNom, controleSourceIntacte, controleTaille, controleVide } from "./controles";

/** Ce qui accompagne chaque travail : le préréglage et les réglages du moment (clonables, envoyés au processus isolé). */
export interface DonneesTravail {
  prereglage: Prereglage<ParametresPrereglage>;
  reglages: Reglages;
}

/** Ce que reçoit traiter(), qu'il tourne dans le principal ou dans un processus isolé. */
export interface Environnement {
  reglages: Reglages;
  /** Réservation des noms de sortie et écriture atomique (brique fichiers). */
  sorties: SortiesTraitement;
  /** Chemin d'un outil externe (ErreurApp « OUTIL_ABSENT » explicite s'il est introuvable). */
  binaire: (nom: keyof typeof BINAIRES) => string;
}

export type FonctionTraitement = (ctx: ContexteTravail, prereglage: Prereglage<ParametresPrereglage>, env: Environnement) => Promise<ResultatTravail>;

/** Compte les octets qui passent (progression) et peut limiter le débit (démonstration). */
function compteur(avancer: (octets: number) => void, debitMaxMo: number | null): Transform {
  let total = 0;
  const debut = Date.now();
  return new Transform({
    transform(morceau: Buffer, _encodage, suite) {
      total += morceau.length;
      avancer(total);
      const attente = debitMaxMo ? (total / (debitMaxMo * 1_000_000)) * 1000 - (Date.now() - debut) : 0;
      if (attente > 0) setTimeout(() => suite(null, morceau), attente);
      else suite(null, morceau);
    },
  });
}

async function empreinte(flux: Readable, signal: AbortSignal): Promise<string> {
  const hache = createHash("sha256");
  await pipeline(flux, hache, { signal });
  return hache.digest("hex");
}

const empreinteFichier = (chemin: string, signal: AbortSignal) => empreinte(fs.createReadStream(chemin), signal);

export const traiter: FonctionTraitement = async (ctx, p, env) => {
  const { entree } = ctx.travail;
  const { signal } = ctx;
  const { sortie: reglagesSortie } = env.reglages;

  // 1. Analyse ------------------------------------------------------------------------------
  ctx.etape("analyse", "Lecture de la source");
  const avant = await fsp.stat(entree);
  ctx.info("Taille", taille(avant.size));
  try {
    const res = await executerOuEchouer(env.binaire("file"), { args: ["-b", "--mime-type", entree], signal, delaiMs: 10_000 });
    ctx.info("Type", res.sortie.trim() || "inconnu");
  } catch (e) {
    if (estAnnulation(e)) throw e;
    ctx.info("Type", "inconnu");
  }
  const empreinteSource = await empreinteFichier(entree, signal);
  ctx.info("Empreinte", `${empreinteSource.slice(0, 12)}…`);

  // 2. Traitement ---------------------------------------------------------------------------
  const produits: Array<{ format: "copie" | "gzip"; chemin: string; demande: string }> = [];
  const total = p.sorties.length;
  for (const [i, s] of p.sorties.entries()) {
    const libelle = s.format === "gzip" ? "Archive gzip" : "Copie";
    ctx.etape("traitement", total > 1 ? `${libelle} ${i + 1}/${total}` : libelle);
    const dossier = dossierDeSortie(entree, reglagesSortie);
    const base = nomDeSortie(reglagesSortie.modele, { entree, etiquette: p.etiquette, prereglage: p.nom });
    const extension = path.extname(entree) + (s.format === "gzip" ? ".gz" : "");
    // la source est donnée : jamais rendue comme sortie (« remplacer » → erreur SOURCE plutôt que l'écraser)
    const chemin = await env.sorties.reserver(dossier, base, extension, reglagesSortie.conflit, [entree]);
    // l'archive ne dépasse guère la source : sa taille sert d'estimation pour vérifier l'espace libre
    const ecriture = await env.sorties.preparer(chemin, { tailleEstimee: avant.size });
    ctx.siEchec(ecriture.abandonner);
    const avancer = (octets: number) => ctx.progression((i + octets / Math.max(1, avant.size)) / total);
    const lecture = fs.createReadStream(entree);
    const flux = lecture.pipe(compteur(avancer, p.debitMaxMo));
    lecture.on("error", (e) => flux.destroy(e));
    flux.on("close", () => lecture.destroy());
    signal.addEventListener("abort", () => flux.destroy(), { once: true });

    if (s.format === "copie") {
      await pipeline(flux, fs.createWriteStream(ecriture.temporaire, { flags: "wx" }), { signal });
    } else {
      await executerOuEchouer(env.binaire("gzip"), {
        args: ["-c", `-${s.niveau}`, "-n"],
        entree: flux,
        versFlux: fs.createWriteStream(ecriture.temporaire, { flags: "wx" }),
        signal,
      });
    }
    const final = await ecriture.finaliser(); // peut différer de `chemin` : nom pris entre-temps → suffixe suivant
    ctx.journal(`${libelle} écrite : ${path.basename(final)}`);
    // « Erreur » veut dire « rien exporté » : si la suite échoue, on retire ce qui a été produit.
    if (reglagesSortie.conflit !== "remplacer") ctx.siEchec(() => fsp.rm(final, { force: true }));
    produits.push({ format: s.format, chemin: final, demande: path.join(dossier, `${base}${extension}`) });
  }

  // 3. Vérification -------------------------------------------------------------------------
  ctx.etape("verification", "Relecture des fichiers produits");
  const controles: Controle[] = [];
  const ajouter = (c: Controle | null) => c && controles.push(c);
  ajouter(controleVide(avant.size));
  ajouter(controleTaille(avant.size, p.controles.alerteTailleMo));

  const resumes: string[] = [];
  for (const [i, produit] of produits.entries()) {
    ctx.progression(i / produits.length);
    ajouter(controleNom(produit.demande, produit.chemin));
    if (produit.format === "copie") {
      if (p.verification.empreinte) ajouter(controleCopie(empreinteSource, await empreinteFichier(produit.chemin, signal)));
      resumes.push("copie");
    } else {
      const test = await executer(env.binaire("gzip"), { args: ["-t", produit.chemin], signal });
      if (test.code !== 0) ctx.journal(`gzip -t : ${test.erreurs.trim() || `code ${test.code}`}`);
      let identique: boolean | null = null;
      if (test.code === 0 && p.verification.empreinte) {
        identique = (await empreinte(fs.createReadStream(produit.chemin).pipe(createGunzip()), signal)) === empreinteSource;
      }
      ajouter(controleArchive(test.code === 0, identique));
      const octets = (await fsp.stat(produit.chemin)).size;
      ajouter(controleGain(avant.size, octets, p.controles.gainMinimalPct));
      resumes.push(`gzip ${taille(octets)} (${pourcentage(avant.size ? octets / avant.size - 1 : 0)})`);
    }
  }

  const apres = await fsp.stat(entree);
  const empreinteApres = p.verification.empreinte ? await empreinteFichier(entree, signal) : null;
  ajouter(controleSourceIntacte(avant, apres, empreinteApres ? [empreinteSource, empreinteApres] : undefined));

  // Une sortie défectueuse est supprimée : rien de faux n'est laissé à côté des bons fichiers.
  let sorties = produits.map((x) => x.chemin);
  if (controles.some((c) => c.niveau === "erreur")) {
    if (reglagesSortie.conflit !== "remplacer") await Promise.all(sorties.map((s) => fsp.rm(s, { force: true })));
    sorties = [];
  }
  return { sorties, controles, resume: `${taille(avant.size)} → ${resumes.join(" + ")}` };
};
