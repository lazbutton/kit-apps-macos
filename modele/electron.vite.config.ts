import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";

const alias = { "@commun": resolve("src/commun") };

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
      rollupOptions: {
        // index : l'app ; cli : le traitement sans interface (npm run cli -- fichier)
        input: { index: resolve("src/main/index.ts"), cli: resolve("src/main/cli.ts") },
      },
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
