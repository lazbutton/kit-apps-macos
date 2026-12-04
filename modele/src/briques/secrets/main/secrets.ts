/**
 * Secrets (clés d'API…) déclarés par l'app : chiffrés par le trousseau macOS (safeStorage) dans
 * userData/secrets.json (droits 600). Ils ne repartent jamais vers l'interface, seulement masqués
 * (« sk-ant-…a1b2 »), et ne doivent jamais être écrits dans le journal.
 *
 *   const secrets = new Secrets(path.join(ctx.donnees, "secrets.json"), [{ nom: "cle_api", libelle: "Clé d'API" }]);
 *   const cle = await secrets.lire("cle_api");   // dans le principal seulement
 */
import { safeStorage } from "electron";
import { ecrireJson, lireJson } from "@principal/stockage";
import type { DeclarationSecret, EtatSecret } from "../commun/types";

const masquer = (s: string) => (s.length > 12 ? `${s.slice(0, 7)}…${s.slice(-4)}` : "…");

export class Secrets {
  constructor(
    private fichier: string,
    readonly declarations: readonly DeclarationSecret[],
  ) {}

  private chiffres(): Record<string, string> {
    const brut = lireJson(this.fichier);
    return typeof brut === "object" && brut !== null ? (brut as Record<string, string>) : {};
  }

  private verifierNom(nom: string): void {
    if (!this.declarations.some((s) => s.nom === nom)) throw new Error(`Secret inconnu : ${nom}`);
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
    for (const { nom } of this.declarations) {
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
