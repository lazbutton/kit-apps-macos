import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Le cœur (@commun partagé, @principal, @interface), les briques prêtes à brancher (@briques) et ce qui est
// propre à l'app (@app). Voir AGENTS.md, « Trois couches ».
const alias = {
  "@commun": resolve("src/commun"),
  "@principal": resolve("src/main"),
  "@interface": resolve("src/renderer"),
  "@briques": resolve("src/briques"),
  "@app": resolve("src/app"),
};

// L'app peut fournir un outil en ligne de commande (src/app/main/cli.ts, npm run cli).
const entreesPrincipal: Record<string, string> = { index: resolve("src/main/index.ts") };
if (existsSync(resolve("src/app/main/cli.ts"))) entreesPrincipal.cli = resolve("src/app/main/cli.ts");

// En développement, Vite injecte des scripts et des styles en ligne (rechargement à chaud) : la CSP de
// index.html est assouplie pour le serveur de dev seulement. L'app construite garde la CSP stricte.
function cspDeDeveloppement(): Plugin {
  return {
    name: "csp-developpement",
    apply: "serve",
    transformIndexHtml(html) {
      return html.replace(/(http-equiv="Content-Security-Policy"\s+content=")([^"]*)"/, (_m, debut: string, csp: string) => {
        const souple = csp
          .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
          .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
          .replace("connect-src 'self'", "connect-src 'self' ws://localhost:* http://localhost:*");
        return `${debut}${souple}"`;
      });
    },
  };
}

export default defineConfig({
  main: {
    resolve: { alias },
    build: {
      rollupOptions: { input: entreesPrincipal },
    },
  },
  preload: {
    resolve: { alias },
    // Le pont tourne dans le bac à sable d'Electron : tout doit tenir dans un seul fichier.
    build: { externalizeDeps: false },
  },
  renderer: {
    resolve: { alias },
    plugins: [react(), cspDeDeveloppement()],
  },
});
