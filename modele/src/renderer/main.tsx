import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/jetons.css";
import "./styles/base.css";
import "./styles/composants.css";
import "./styles/disposition.css";

// Un fichier lâché hors d'une zone de dépôt ne doit pas remplacer la page.
for (const evenement of ["dragover", "drop"]) window.addEventListener(evenement, (e) => e.preventDefault());

createRoot(document.getElementById("racine")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
