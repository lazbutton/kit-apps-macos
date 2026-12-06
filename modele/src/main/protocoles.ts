/**
 * Protocoles du principal.
 *
 * Schémas privilégiés : Chromium n'en accepte qu'UNE déclaration (un second appel à
 * protocol.registerSchemesAsPrivileged remplace le premier), avant que l'app soit prête. Le cœur et les
 * briques déclarent donc les leurs avec declarerSchema() au chargement de leur module, et le cœur les
 * inscrit tous d'un coup (inscrireSchemas, dans src/main/index.ts, après le chargement de l'app).
 *
 * app://interface/ : sert l'interface construite (out/renderer), et rien d'autre (adresse-interface.ts).
 */
import fs from "node:fs";
import path from "node:path";
import { type CustomScheme, protocol } from "electron";
import { fichierInterface, SCHEMA_INTERFACE, typeInterface } from "./adresse-interface";
import { ErreurApp } from "./erreurs";

const schemas: CustomScheme[] = [{ scheme: SCHEMA_INTERFACE, privileges: { standard: true, secure: true, supportFetchAPI: true } }];
let inscrits = false;

/** Déclare un schéma privilégié (apercu://…) : au chargement du module, jamais plus tard. */
export function declarerSchema(schema: CustomScheme): void {
  if (inscrits) {
    throw new ErreurApp(
      `Le protocole ${schema.scheme}:// est déclaré trop tard : importer son module depuis src/app/main/index.ts (chargé avant que l'app soit prête), sans import dynamique.`,
      "PROTOCOLE_TARDIF",
    );
  }
  if (schemas.some((s) => s.scheme === schema.scheme)) throw new ErreurApp(`Le protocole ${schema.scheme}:// est déclaré deux fois.`, "PROTOCOLE_EN_DOUBLE");
  schemas.push(schema);
}

/** Inscrit tous les schémas déclarés, en un seul appel (le cœur, avant app.whenReady()). */
export function inscrireSchemas(): void {
  if (inscrits) return;
  inscrits = true;
  protocol.registerSchemesAsPrivileged(schemas);
}

/** Sert l'interface construite par app://interface/ (une fois l'app prête, avant d'ouvrir la fenêtre). */
export function servirInterface(racine = path.join(__dirname, "../renderer")): void {
  protocol.handle(SCHEMA_INTERFACE, async (requete) => {
    const chemin = fichierInterface(racine, requete.url);
    if (!chemin) return new Response("Adresse refusée.", { status: 403 });
    try {
      const contenu = await fs.promises.readFile(chemin);
      return new Response(contenu, {
        headers: { "Content-Type": typeInterface(chemin), "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" },
      });
    } catch {
      return new Response("Fichier introuvable.", { status: 404 });
    }
  });
}
