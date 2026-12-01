import { useCallback, useEffect, type KeyboardEvent } from "react";
import { estFini } from "@commun/types";
import { selection, travaux } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { annuler, apercu, montrer, retirer } from "./actionsTravail";
import { LigneTravail } from "./LigneTravail";

/**
 * File de travaux, au clavier : ↑ ↓ pour choisir, Espace pour un coup d'œil, Entrée pour afficher dans
 * le Finder, ⌫ pour retirer (ou annuler un travail en cours).
 */
export function ListeTravaux() {
  const liste = useMagasin(travaux);
  const choisi = useMagasin(selection);
  const choisir = useCallback((id: string) => selection.ecrire(id), []);

  useEffect(() => {
    if (choisi) document.getElementById(`travail-${choisi}`)?.scrollIntoView({ block: "nearest" });
  }, [choisi]);

  const touche = (e: KeyboardEvent) => {
    const i = liste.findIndex((t) => t.id === choisi);
    const t = liste[i];
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const suivant = liste[Math.min(liste.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))];
      if (suivant) selection.ecrire(suivant.id);
    } else if (!t) return;
    else if (e.key === " ") {
      e.preventDefault();
      void apercu(t);
    } else if (e.key === "Enter") void montrer(t);
    else if (e.key === "Backspace" || e.key === "Delete") void (estFini(t.etat) ? retirer(t) : annuler(t));
  };

  return (
    <ul className="travaux" role="listbox" aria-label="File de travaux" tabIndex={0} onKeyDown={touche}>
      {liste.map((t) => (
        <LigneTravail key={t.id} travail={t} choisi={t.id === choisi} onChoisir={choisir} />
      ))}
    </ul>
  );
}
