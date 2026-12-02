import { useEffect } from "react";
import { BoutonIcone } from "../composants/Boutons";
import { selection, travaux } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { FichePrereglage } from "./FichePrereglage";
import { Rapport } from "./Rapport";

/**
 * Panneau de droite, jamais vide : le rapport du fichier choisi dans la file ; sinon, la fiche du
 * préréglage qui sera appliqué aux prochains fichiers. Échap (ou ×) referme le rapport.
 */
export function Inspecteur({ onReglages }: { onReglages: () => void }) {
  const id = useMagasin(selection);
  const travail = useMagasin(travaux).find((t) => t.id === id);
  const ouvert = !!travail;

  // Échap referme le rapport, sauf pendant une saisie ou dans un dialogue
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".voile")) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      selection.ecrire(null);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);

  return (
    <aside className="inspecteur">
      <header className="entete glisser">
        <span className="entete-titre">{travail ? "Rapport" : "Préréglage des prochains fichiers"}</span>
        {travail && <BoutonIcone icone="fermer" titre="Fermer le rapport (Échap)" onClick={() => selection.ecrire(null)} />}
      </header>
      <div className="panneau">{travail ? <Rapport travail={travail} /> : <FichePrereglage onReglages={onReglages} />}</div>
    </aside>
  );
}
