/** Rapport d'un travail : état global déduit des contrôles et version texte (Copier le rapport). */
import { dateHeure, dureeCalcul, pluriel } from "@commun/format";
import { LIBELLES_ETATS, type BilanLot, type Controle, type Niveau, type Travail } from "./types";

/** « 5 fichiers prêts · 1 à vérifier · 1 erreur ». */
export function texteBilan(b: BilanLot): string {
  const morceaux = [pluriel(b.ok, "fichier prêt", "fichiers prêts")];
  if (b.attention) morceaux.push(`${b.attention} à vérifier`);
  if (b.erreur) morceaux.push(pluriel(b.erreur, "erreur"));
  if (b.annule) morceaux.push(pluriel(b.annule, "annulé", "annulés"));
  return morceaux.join(" · ");
}

const RANG: Record<Niveau, number> = { ok: 0, info: 0, attention: 1, erreur: 2 };

/** Le pire niveau des contrôles : erreur > attention > ok (info compte comme ok). */
export function niveauGlobal(controles: readonly Controle[]): "ok" | "attention" | "erreur" {
  const pire = controles.reduce((max, c) => Math.max(max, RANG[c.niveau]), 0);
  return pire === 2 ? "erreur" : pire === 1 ? "attention" : "ok";
}

export const SYMBOLES_NIVEAUX: Record<Niveau, string> = { ok: "✓", info: "i", attention: "!", erreur: "✕" };

/** Rapport en texte brut, lisible dans un courriel ou une note. */
export function texteRapport(t: Travail): string {
  const lignes = [`${t.nom} — ${LIBELLES_ETATS[t.etat]}`, `Préréglage : ${t.prereglageNom}`, `Source : ${t.entree}`];
  if (t.debuteLe && t.finiLe) lignes.push(`Traité le ${dateHeure(t.finiLe)} en ${dureeCalcul(t.finiLe - t.debuteLe)}`);
  if (t.tentative > 1) lignes.push(`Essais : ${t.tentative}`);
  if (t.reprise) lignes.push("Repris après une interruption (arrêt de l'app).");
  if (t.resume) lignes.push(`Résultat : ${t.resume}`);
  if (t.erreur) lignes.push(`Erreur${t.codeErreur ? ` [${t.codeErreur}]` : ""} : ${t.erreur}`);
  if (t.infos.length) {
    lignes.push("", "Informations");
    for (const i of t.infos) lignes.push(`  ${i.libelle} : ${i.valeur}`);
  }
  if (t.controles.length) {
    lignes.push("", "Contrôles");
    for (const c of t.controles) {
      const valeurs = [c.mesure, c.attendu && `attendu ${c.attendu}`].filter(Boolean).join(", ");
      lignes.push(`  [${SYMBOLES_NIVEAUX[c.niveau]}] ${c.libelle}${valeurs ? ` : ${valeurs}` : ""}${c.detail ? ` — ${c.detail}` : ""}`);
    }
  }
  if (t.sorties.length) {
    lignes.push("", "Fichiers produits");
    for (const s of t.sorties) lignes.push(`  ${s}`);
  }
  if (t.journal.length) {
    lignes.push("", "Journal");
    for (const l of t.journal) lignes.push(`  ${l}`);
  }
  return lignes.join("\n");
}
