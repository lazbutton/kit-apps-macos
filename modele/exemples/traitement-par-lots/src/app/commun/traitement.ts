/**
 * ⚠ PROPRE À L'APP : à remplacer par votre traitement (voir exemples/traitement-par-lots/LISEZMOI.md,
 * « Changer le traitement »).
 *
 * Ce fichier décrit ce que l'app accepte en entrée, ce qu'un préréglage contient et les outils externes
 * utilisés. Il est partagé : le processus principal s'en sert pour valider, l'interface pour construire
 * l'éditeur de préréglage. Le traitement lui-même est dans src/app/main/traitement/.
 *
 * Exemple fourni : « copie vérifiée » et « archive gzip » de n'importe quel fichier, avec contrôle des
 * empreintes. Il exerce six briques du kit (file de travaux, préréglages, fichiers, outils externes,
 * processus isolés, dossier surveillé) sans rien de spécifique à un métier.
 */
import type { SchemaObjet, Valeur } from "@commun/schema";
import type { DeclarationBinaire } from "@briques/outils-externes/commun/types";
import type { DeclarationSecret } from "@briques/secrets/commun/types";

/** Extensions acceptées (minuscules, sans point) ; null : tous les fichiers. Ex. ["mp3", "wav", "aiff", "m4a", "flac"]. */
export const EXTENSIONS: readonly string[] | null = null;

/** Texte de la zone de dépôt (« Fichiers audio : mp3, wav, aiff, m4a, flac »). */
export const DESCRIPTION_ENTREES = "Tous les fichiers, et les dossiers (parcourus en entier)";

/**
 * Outils externes. Ordre de recherche : chemin des réglages → paquet npm embarqué → Homebrew, /usr/local/bin,
 * /usr/bin, PATH. Exemple pour ffmpeg : { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] }.
 */
export const BINAIRES = {
  gzip: { libelle: "gzip", systeme: ["gzip"] },
  file: { libelle: "file", systeme: ["file"] },
} as const satisfies Record<string, DeclarationBinaire>;

export type NomBinaire = keyof typeof BINAIRES;

/** Secrets (clés d'API…) chiffrés par le trousseau ; aucun pour l'exemple. Ex. [{ nom: "cle_api", libelle: "Clé d'API" }]. */
export const SECRETS: readonly DeclarationSecret[] = [];

/** Paramètres propres à un préréglage (l'enveloppe commune — nom, étiquette… — est dans prereglage.ts). */
export const SCHEMA_PREREGLAGE = {
  type: "objet",
  libelle: "Préréglage",
  champs: {
    sorties: {
      type: "liste",
      libelle: "Sorties",
      min: 1,
      max: 4,
      libelleAjout: "Ajouter une sortie",
      defaut: [{ format: "copie", niveau: 6 }],
      titreElement: (s: { format: string; niveau: number }) =>
        s.format === "gzip" ? `Archive gzip · niveau ${s.niveau}` : "Copie identique",
      element: {
        type: "objet",
        libelle: "Sortie",
        champs: {
          format: {
            type: "choix",
            libelle: "Format",
            defaut: "copie",
            affichage: "segment",
            options: [
              { valeur: "copie", libelle: "Copie" },
              { valeur: "gzip", libelle: "Archive gzip" },
            ],
          },
          niveau: {
            type: "nombre",
            libelle: "Compression",
            defaut: 6,
            min: 1,
            max: 9,
            pas: 1,
            visibleSi: (s: { format: string }) => s.format === "gzip",
          },
        },
      },
    },
    verification: {
      type: "objet",
      libelle: "Vérification",
      champs: {
        empreinte: {
          type: "booleen",
          libelle: "Empreintes",
          defaut: true,
          aide: "Relit chaque fichier produit et compare son empreinte SHA-256 à celle de la source.",
        },
      },
    },
    controles: {
      type: "objet",
      libelle: "Contrôles",
      replie: true,
      champs: {
        alerteTailleMo: { type: "nombre", libelle: "Gros fichier au-delà de", defaut: 500, min: 1, max: 100000, pas: 1, unite: "Mo" },
        gainMinimalPct: { type: "nombre", libelle: "Gain minimal d'une archive", defaut: 5, min: 0, max: 90, pas: 1, unite: "%" },
      },
    },
    debitMaxMo: {
      type: "nombre",
      libelle: "Débit maximal",
      optionnel: true,
      defaut: 8,
      min: 1,
      max: 1000,
      pas: 1,
      unite: "Mo/s",
      aide: "Pour la démonstration : ralentit le traitement afin de voir la progression.",
    },
  },
} as const satisfies SchemaObjet;

export type ParametresPrereglage = Valeur<typeof SCHEMA_PREREGLAGE>;

/** Jetons propres au traitement, utilisables dans le modèle de nom des sorties (en plus de {nom}, {etiquette}…). */
export const JETONS_NOM: readonly { jeton: string; description: string }[] = [];
