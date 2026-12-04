/**
 * ⚠ PARTIE PROPRE À L'APP : règles du contrôle qualité de l'exemple (fonctions pures, testées).
 * Chaque règle rend un Controle : ok, info, attention (exporté mais à vérifier) ou erreur (rien exporté).
 */
import { pourcentage, taille } from "@commun/format";
import type { Controle } from "@briques/file-de-travaux/commun/types";

const MO = 1_000_000;

export function controleVide(octets: number): Controle | null {
  if (octets > 0) return null;
  return { id: "vide", libelle: "Fichier vide", niveau: "attention", mesure: "0 o", detail: "La source ne contient aucun octet." };
}

export function controleTaille(octets: number, alerteMo: number): Controle {
  const trop = octets > alerteMo * MO;
  return {
    id: "taille",
    libelle: "Taille de la source",
    niveau: trop ? "attention" : "ok",
    mesure: taille(octets),
    attendu: `≤ ${taille(alerteMo * MO)}`,
    detail: trop ? "Gros fichier : vérifiez que c'est le bon." : undefined,
  };
}

export function controleCopie(empreinteSource: string, empreinteSortie: string): Controle {
  const identique = empreinteSource === empreinteSortie;
  return {
    id: "copie",
    libelle: "Copie identique à la source",
    niveau: identique ? "ok" : "erreur",
    mesure: empreinteSortie.slice(0, 12),
    attendu: empreinteSource.slice(0, 12),
    detail: identique ? undefined : "La copie diffère de la source : elle a été supprimée.",
  };
}

export function controleArchive(integre: boolean, contenuIdentique: boolean | null): Controle {
  const ok = integre && contenuIdentique !== false;
  return {
    id: "archive",
    libelle: "Archive intègre",
    niveau: ok ? "ok" : "erreur",
    mesure: !integre ? "illisible" : contenuIdentique === null ? "lisible" : contenuIdentique ? "contenu identique" : "contenu différent",
    detail: ok ? undefined : "L'archive est défectueuse : elle a été supprimée.",
  };
}

export function controleGain(octetsSource: number, octetsArchive: number, gainMinimalPct: number): Controle {
  const gain = octetsSource > 0 ? 1 - octetsArchive / octetsSource : 0;
  const faible = gain * 100 < gainMinimalPct;
  return {
    id: "gain",
    libelle: "Gain de place de l'archive",
    niveau: faible ? "attention" : "info",
    mesure: pourcentage(-gain),
    attendu: `≤ ${pourcentage(-gainMinimalPct / 100)}`,
    detail: faible ? "Le fichier est sans doute déjà compressé : l'archive n'apporte rien." : undefined,
  };
}

export function controleSourceIntacte(avant: { size: number; mtimeMs: number }, apres: { size: number; mtimeMs: number }, empreintes?: [string, string]): Controle {
  const intacte = avant.size === apres.size && avant.mtimeMs === apres.mtimeMs && (!empreintes || empreintes[0] === empreintes[1]);
  return {
    id: "source",
    libelle: "Source intacte",
    niveau: intacte ? "ok" : "erreur",
    mesure: intacte ? (empreintes ? "même empreinte" : "même taille et même date") : "modifiée pendant le traitement",
    detail: intacte ? undefined : "La source a changé pendant le traitement : relancez-le.",
  };
}

export function controleNom(demande: string, obtenu: string): Controle | null {
  if (demande === obtenu) return null;
  return {
    id: "nom",
    libelle: "Nom déjà pris",
    niveau: "info",
    detail: `Écrit sous le nom « ${obtenu.split("/").pop()} » : aucun fichier n'a été écrasé.`,
  };
}
