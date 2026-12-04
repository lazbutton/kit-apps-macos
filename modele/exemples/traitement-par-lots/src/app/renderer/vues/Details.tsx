import { useEffect } from "react";
import { SCHEMA_PREREGLAGE } from "@app/commun/traitement";
import { BlocDestination } from "@briques/fichiers/renderer/Destination";
import { selection, travaux } from "@briques/file-de-travaux/renderer/etat";
import { Rapport } from "@briques/file-de-travaux/renderer/Rapport";
import { usePrereglageActif } from "@briques/prereglages/renderer/etat";
import { FichePrereglage } from "@briques/prereglages/renderer/FichePrereglage";
import { Inspecteur } from "@interface/composants/Disposition";
import { ouvrirReglages, reglages } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";

const fermerRapport = () => selection.ecrire(null);

/**
 * Inspecteur, jamais vide : le rapport du fichier choisi dans la file ; sinon, la fiche du préréglage qui
 * sera appliqué aux prochains fichiers (avec où vont les fichiers produits). Échap (ou ×) referme le rapport.
 */
export function Details() {
  const id = useMagasin(selection);
  const travail = useMagasin(travaux).find((t) => t.id === id);
  const p = usePrereglageActif();
  const r = useMagasin(reglages);
  const ouvert = !!travail;

  // Échap referme le rapport, sauf pendant une saisie ou dans un dialogue
  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".voile")) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select")) return;
      fermerRapport();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouvert]);

  return (
    <Inspecteur
      titre={travail ? "Rapport" : "Préréglage des prochains fichiers"}
      fermer={travail ? { titre: "Fermer le rapport (Échap)", onClick: fermerRapport } : undefined}
    >
      {travail ? (
        <Rapport travail={travail} />
      ) : (
        <FichePrereglage
          prereglage={p}
          schema={SCHEMA_PREREGLAGE}
          avant={(b) => r && <BlocDestination sortie={r.sortie} etiquette={b.etiquette} prereglage={b.nom} onReglages={ouvrirReglages} />}
        />
      )}
    </Inspecteur>
  );
}
