// Styles du cœur d'abord : ceux des briques et de l'app, importés par leurs composants, viennent après.
import "./styles/jetons.css";
import "./styles/base.css";
import "./styles/composants.css";
import "./styles/disposition.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Racine } from "./Racine";

// Un fichier lâché hors d'une zone de dépôt ne doit pas remplacer la page.
for (const evenement of ["dragover", "drop"]) window.addEventListener(evenement, (e) => e.preventDefault());

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <Racine />
  </StrictMode>,
);
