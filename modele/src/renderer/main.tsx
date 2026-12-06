// Le filet en tout premier : les modules importés s'évaluent avant le reste, il doit écouter avant eux.
import "./composants/filet";
// Styles du cœur d'abord : ceux des briques et de l'app, importés par leurs composants, viennent après.
import "./styles/jetons.css";
import "./styles/base.css";
import "./styles/composants.css";
import "./styles/disposition.css";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { signalerErreur } from "./composants/filet";
import { EcranErreurPlein, LimiteErreur } from "./composants/LimiteErreur";

// Un fichier lâché hors d'une zone de dépôt ne doit pas remplacer la page.
for (const evenement of ["dragover", "drop"]) window.addEventListener(evenement, (e) => e.preventDefault());

const racine = createRoot(document.getElementById("racine")!);
const afficher = (contenu: ReactNode) => racine.render(<StrictMode>{contenu}</StrictMode>);

// Racine, et avec elle le code de l'app et des briques, se charge à part : une exception levée au
// chargement de l'un de leurs modules montre l'écran d'erreur au lieu d'une fenêtre vide. Une fois chargée,
// une limite d'erreur l'entoure entière (Racine elle-même, les toasts) : c'est le dernier filet.
import("./Racine").then(
  ({ Racine }) =>
    afficher(
      <LimiteErreur>
        <Racine />
      </LimiteErreur>,
    ),
  (e: unknown) => {
    signalerErreur("chargement", e);
    afficher(<EcranErreurPlein erreur={e instanceof Error ? e : new Error(String(e))} />);
  },
);
