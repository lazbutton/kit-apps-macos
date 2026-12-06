/**
 * ⚠ PROPRE À L'APP — fenêtre de l'exemple « bibliothèque audio » : barre latérale (tous les sons, dossiers
 * suivis), zone principale (sons et lecteur), inspecteur (fiche du son choisi). Le clavier marche aussi
 * quand rien n'a le focus : Espace écoute, ↑ ↓ changent de son, ← → se déplacent dans l'écoute.
 */
import { useEffect } from "react";
import { basculer, ecouter, lecteur } from "@briques/ecoute/renderer/etat";
import { dialogueOuvert } from "@interface/composants/Dialogue";
import { Disposition } from "@interface/composants/Disposition";
import { toucheEcoute } from "./clavier";
import { choisir, selection, sonDe, useSonsVisibles } from "./etat";
import { Fiche } from "./vues/Fiche";
import { Navigation } from "./vues/Navigation";
import { listeSons, Sons } from "./vues/Sons";

export function App() {
  const visibles = useSonsVisibles();

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      // seulement quand rien n'a le focus (la liste traite elle-même ses touches), ni dialogue ouvert
      if (e.target !== document.body || dialogueOuvert() || e.metaKey || e.ctrlKey || e.altKey) return;
      if (toucheEcoute(e)) return;
      const id = selection.lire().id;
      const i = visibles.findIndex((s) => s.chemin === id);
      if (e.key === " ") {
        e.preventDefault();
        const s = sonDe(id);
        if (s) ecouter(s, s.chemin);
        else if (lecteur.lire().piste) basculer();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const suivant = visibles[Math.max(0, Math.min(visibles.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
        if (suivant) choisir(suivant.chemin);
        listeSons.courant?.focus();
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [visibles]);

  return (
    <Disposition barre={<Navigation />} inspecteur={<Fiche />}>
      <Sons />
    </Disposition>
  );
}
