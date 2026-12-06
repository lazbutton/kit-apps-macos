import { Component, useState, type ErrorInfo, type ReactNode } from "react";
import { appeler, signalerErreur } from "../api";
import { Accueil } from "./Accueil";
import { Bouton } from "./Boutons";

/**
 * Limite d'erreur : une exception levée pendant le rendu de ses enfants affiche l'écran d'erreur à leur
 * place, au lieu de vider la fenêtre, et part au journal du principal. Racine en entoure l'app (ou le
 * catalogue) et le dialogue des réglages ; main.tsx, la racine entière. Changer sa `key` la remet à zéro.
 *
 * Ce fichier ne charge rien qui touche à @app (api.ts n'importe du contrat que des types) : main.tsx
 * l'affiche aussi quand le code de l'app lève une exception à son chargement.
 */
export class LimiteErreur extends Component<{ children: ReactNode }, { erreur: Error | null }> {
  state = { erreur: null as Error | null };

  static getDerivedStateFromError(erreur: unknown) {
    return { erreur: erreur instanceof Error ? erreur : new Error(String(erreur)) };
  }

  componentDidCatch(erreur: unknown, info: ErrorInfo) {
    signalerErreur("rendu", erreur, info.componentStack ?? undefined);
  }

  render() {
    return this.state.erreur ? <EcranErreurPlein erreur={this.state.erreur} /> : this.props.children;
  }
}

/**
 * L'écran d'erreur à la place de tout ce qu'il remplace : la limite d'erreur, et main.tsx quand le code de
 * l'interface (Racine, l'app, une brique) n'a pas pu se charger. La fenêtre se déplace par ce fond comme
 * par une barre de titre (boutons exceptés).
 */
export function EcranErreurPlein(props: { erreur: Error }) {
  return (
    <div className="ecran-erreur glisser">
      <EcranErreur erreur={props.erreur} />
    </div>
  );
}

/**
 * Écran d'erreur : ce qui s'est passé, ce qui n'est pas touché, Recharger l'interface, Copier le
 * diagnostic, puis le message de l'erreur en mono discret, sélectionnable ; un message long (pile
 * d'appels) défile dans son cadre, et l'écran entier défile si la fenêtre est trop basse. Volontairement
 * simple (Accueil, Bouton) : il doit s'afficher même quand le reste a échoué.
 */
export function EcranErreur(props: { erreur: Error; onRecharger?: () => void }) {
  const [copie, setCopie] = useState(false);

  const copier = async () => {
    const r = await appeler("app:diagnostic");
    if (r && (await appeler("systeme:copier", r.texte))) setCopie(true);
  };

  return (
    <Accueil
      icone="erreur"
      titre="L'interface a rencontré une erreur"
      points={[
        { icone: "relancer", texte: "Recharger l'interface la remet en route ; une saisie pas encore enregistrée peut être perdue." },
        {
          icone: "journal",
          texte: "L'erreur est consignée dans le journal (Aide › Afficher le journal). Le diagnostic, à joindre à un signalement, ne contient ni secret ni contenu de fichier.",
        },
      ]}
      actions={
        <>
          <Bouton variante="primaire" icone="relancer" onClick={props.onRecharger ?? (() => void appeler("app:recharger"))}>
            Recharger l'interface
          </Bouton>
          <Bouton icone={copie ? "ok" : "copier"} onClick={() => void copier()}>
            {copie ? "Diagnostic copié" : "Copier le diagnostic"}
          </Bouton>
        </>
      }
      note={props.erreur.message && <span className="mono selectionnable ecran-erreur-detail">{props.erreur.message}</span>}
    >
      Une partie de la fenêtre a cessé de fonctionner et a été remplacée par cet écran. Le reste de l'app continue&nbsp;: travaux en cours et données enregistrées ne sont pas
      touchés.
    </Accueil>
  );
}
