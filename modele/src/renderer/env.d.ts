/// <reference types="vite/client" />
import type { Api } from "@commun/contrat";

declare global {
  interface Window {
    /** Exposé par le pont (src/preload) : la seule porte vers le processus principal. */
    api: Api;
  }
}

declare module "react" {
  interface CSSProperties {
    /** Propriétés personnalisées (--p…) : seul style en ligne autorisé. */
    [propriete: `--${string}`]: string | number | undefined;
  }
}
