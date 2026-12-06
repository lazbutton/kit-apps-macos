/**
 * Filet de l'interface : les erreurs que rien n'a rattrapées vont au journal du principal (canal
 * journal:erreur-interface) — window « error » (gestionnaire d'événement, minuterie, exception levée au
 * chargement d'un module) et « unhandledrejection ».
 *
 * main.tsx l'importe en tout premier : les modules importés s'évaluent avant le corps de celui qui les
 * importe, et un écouteur posé plus loin arriverait après une erreur au chargement du code de l'app. Pour
 * la même raison, il ne charge rien qui touche à @app (des types seulement) et parle directement au pont.
 */
import type { ErreurInterface } from "@commun/contrat";

/** Les bornes de LIMITES_ERREUR_INTERFACE (filet.test.ts le vérifie) : importer le contrat chargerait celui de l'app. */
export const LIMITES = { message: 2000, pile: 16_000 } as const;

/**
 * Consigne une erreur de l'interface au journal du principal, tailles bornées. Ne lève jamais et ne passe
 * pas par appeler() : un échec ici ne doit ni boucler ni s'afficher.
 */
export function signalerErreur(origine: ErreurInterface["origine"], e: unknown, pileComposants?: string): void {
  try {
    const message = (e instanceof Error ? e.message : String(e)) || "(erreur sans message)";
    const pile = [e instanceof Error ? e.stack : undefined, pileComposants && `Composants :${pileComposants}`].filter(Boolean).join("\n");
    const erreur: ErreurInterface = { origine, message: message.slice(0, LIMITES.message) };
    if (pile) erreur.pile = pile.slice(0, LIMITES.pile);
    void window.api.appeler("journal:erreur-interface", erreur).catch(() => {});
  } catch {
    // pont absent, valeur levée impossible à convertir en texte : rien à faire de plus
  }
}

// Posé dès le chargement du module, et non par une fonction à appeler : c'est ce qui le met en place avant
// le code de l'app. Sans vraie fenêtre (tests), il n'y a rien à écouter.
const fenetre = globalThis.window as Window | undefined;
if (typeof fenetre?.addEventListener === "function") {
  fenetre.addEventListener("error", (e) => signalerErreur("exception", e.error ?? e.message));
  fenetre.addEventListener("unhandledrejection", (e) => signalerErreur("promesse", e.reason));
}
