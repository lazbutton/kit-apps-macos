/**
 * Secrets (clés d'API…) déclarés dans SECRETS (src/commun/traitement.ts) : chiffrés par le trousseau
 * macOS (safeStorage) dans userData/secrets.json (droits 600). Ils ne repartent jamais vers l'interface,
 * seulement masqués (« sk-ant-…a1b2 »), et ne doivent jamais être écrits dans le journal.
 */
import { safeStorage } from "electron";
import { SECRETS } from "@commun/traitement";
import type { EtatSecret } from "@commun/types";
import { ecrireJson, lireJson } from "./reglages";

const masquer = (s: string) => (s.length > 12 ? `${s.slice(0, 7)}…${s.slice(-4)}` : "…");

export class Secrets {
  constructor(private fichier: string) {}

  private chiffres(): Record<string, string> {
    const brut = lireJson(this.fichier);
    return typeof brut === "object" && brut !== null ? (brut as Record<string, string>) : {};
  }

  private verifierNom(nom: string): void {
    if (!SECRETS.some((s) => s.nom === nom)) throw new Error(`Secret inconnu : ${nom}`);
  }

  /** Valeur en clair : pour le processus principal seulement (appel d'API…). */
  async lire(nom: string): Promise<string | null> {
    const chiffre = this.chiffres()[nom];
    if (!chiffre) return null;
    try {
      return (await safeStorage.decryptStringAsync(Buffer.from(chiffre, "base64"))).result;
    } catch {
      return null;
    }
  }

  async etats(): Promise<Record<string, EtatSecret>> {
    const sortie: Record<string, EtatSecret> = {};
    for (const { nom } of SECRETS) {
      const valeur = await this.lire(nom);
      sortie[nom] = { present: !!valeur, masque: valeur ? masquer(valeur) : "" };
    }
    return sortie;
  }

  async enregistrer(nom: string, valeur: string): Promise<void> {
    this.verifierNom(nom);
    const propre = valeur.trim();
    if (!propre) throw new Error("Valeur vide.");
    if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error("Le trousseau macOS est indisponible.");
    const chiffres = this.chiffres();
    chiffres[nom] = (await safeStorage.encryptStringAsync(propre)).toString("base64");
    ecrireJson(this.fichier, chiffres);
  }

  effacer(nom: string): void {
    this.verifierNom(nom);
    const chiffres = this.chiffres();
    delete chiffres[nom];
    ecrireJson(this.fichier, chiffres);
  }
}
