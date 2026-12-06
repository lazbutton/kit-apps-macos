/**
 * Protocole apercu:// : sert à l'interface les fichiers du disque qu'elle doit montrer (images) ou faire
 * entendre et voir (son, vidéo), et seulement ceux que l'app déclare connus — jamais un autre fichier. Il
 * gère les plages d'octets (déplacement dans un son ou une vidéo sans tout charger). La CSP de
 * src/renderer/index.html l'autorise pour les images et les médias (img-src, media-src).
 *
 * Le schéma doit être déclaré avant que l'app soit prête : ce module le déclare au cœur dès son chargement
 * (declarerSchema), et src/app/main/index.ts (qui l'importe) est chargé par le cœur avant app.whenReady() ;
 * le cœur inscrit ensuite tous les schémas en un seul appel.
 */
import path from "node:path";
import { protocol } from "electron";
import { journal, messageErreur } from "@principal/journal";
import { declarerSchema } from "@principal/protocoles";
import { cheminDeUrl, SCHEMA_APERCU } from "./adresse";
import { servirFichier } from "./servir";
import { typeMime } from "./types-mime";

declarerSchema({ scheme: SCHEMA_APERCU, privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } });

export interface OptionsApercus {
  /** Ce fichier peut-il être montré ? Seulement ceux que l'app a trouvés ou que l'utilisateur a choisis. */
  connu: (chemin: string) => boolean;
  /**
   * Le fichier à servir à sa place (une conversion dans un format que Chromium lit…) ; par défaut, lui-même.
   * `adresse` porte la requête éventuelle (?convertir) ; `signal` est celui de la requête. Electron 45 ne
   * l'abandonne pas quand une balise <audio> lâche la requête (essai réel) : ne pas compter sur lui seul
   * pour arrêter une conversion devenue inutile.
   */
  source?: (chemin: string, adresse: URL, signal?: AbortSignal) => string | Promise<string>;
}

/** Inscrit le gestionnaire du protocole (dans creerApp : après le chargement, avant la fenêtre). */
export function brancherApercus(o: OptionsApercus): void {
  protocol.handle(SCHEMA_APERCU, async (requete) => {
    const chemin = cheminDeUrl(requete.url);
    if (!chemin || !o.connu(chemin)) return new Response("Fichier inconnu de l'app.", { status: 403 });
    try {
      const source = o.source ? await o.source(chemin, new URL(requete.url), requete.signal) : chemin;
      return await servirFichier(source, requete, typeMime(source));
    } catch (e) {
      // une requête abandonnée par l'interface n'est pas une anomalie
      if (!requete.signal?.aborted) journal.attention(`apercu:// ${path.basename(chemin)}`, messageErreur(e));
      return new Response(messageErreur(e), { status: 500 });
    }
  });
}
