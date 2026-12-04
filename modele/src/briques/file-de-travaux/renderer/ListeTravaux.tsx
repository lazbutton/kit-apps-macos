import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Bouton } from "@interface/composants/Boutons";
import { Vide } from "@interface/composants/Vide";
import { useMagasin } from "@interface/etat/magasin";
import { estFini } from "../commun/types";
import { annuler, apercu, montrer, prioriser, retirer } from "./actions";
import { choisirFiltre, selection, travaux, useTravauxFiltres, type Filtre } from "./etat";
import { LigneTravail } from "./LigneTravail";
import "./file-de-travaux.css";

/** Hauteur d'une ligne (56 px) et de l'écart entre deux lignes (2 px) : la liste est virtuelle. */
const PAS = 58;
const MARGE = 8;

const VIDES: Record<Filtre, string> = {
  tous: "La file est vide.",
  actifs: "Rien en cours ni en attente.",
  ok: "Aucun fichier prêt.",
  attention: "Aucun fichier à vérifier.",
  erreur: "Aucune erreur.",
};

/**
 * File de travaux, virtuelle : seules les lignes visibles sont dessinées (des milliers de fichiers restent
 * fluides). Au clavier : ↑ ↓ pour choisir, Espace pour un coup d'œil, Entrée pour afficher dans le
 * Finder, ⌫ pour retirer (ou annuler un travail en cours), ⌘↑ pour traiter en premier, Échap pour revenir
 * au préréglage dans le panneau de droite.
 */
export function ListeTravaux() {
  const { liste, filtre } = useTravauxFiltres();
  const tous = useMagasin(travaux);
  // le nom du préréglage n'apparaît dans les lignes que s'il distingue les fichiers entre eux
  const avecPrereglage = useMemo(() => new Set(tous.map((t) => t.prereglageId)).size > 1, [tous]);
  const choisi = useMagasin(selection);
  const conteneur = useRef<HTMLDivElement>(null);
  const [fenetre, setFenetre] = useState({ haut: 0, hauteur: 800 });
  const choisir = useCallback((id: string) => selection.ecrire(id), []);

  useLayoutEffect(() => {
    const el = conteneur.current;
    if (!el) return;
    const mesurer = () => setFenetre({ haut: el.scrollTop, hauteur: el.clientHeight });
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    return () => observateur.disconnect();
  }, []);

  // Garde la ligne choisie visible (clavier, nouvel ajout).
  useEffect(() => {
    const el = conteneur.current;
    const i = liste.findIndex((t) => t.id === choisi);
    if (!el || i < 0) return;
    const haut = i * PAS;
    if (haut < el.scrollTop) el.scrollTop = haut;
    else if (haut + PAS > el.scrollTop + el.clientHeight) el.scrollTop = haut + PAS - el.clientHeight + MARGE;
  }, [choisi, liste]);

  if (!liste.length) {
    return (
      <Vide
        icone="loupe"
        actions={
          <Bouton petit onClick={() => choisirFiltre("tous")}>
            Tout afficher
          </Bouton>
        }
      >
        {VIDES[filtre]}
      </Vide>
    );
  }

  const debut = Math.max(0, Math.floor(fenetre.haut / PAS) - MARGE);
  const fin = Math.min(liste.length, Math.ceil((fenetre.haut + fenetre.hauteur) / PAS) + MARGE);

  const touche = (e: KeyboardEvent) => {
    const i = liste.findIndex((t) => t.id === choisi);
    const t = liste[i];
    if (e.key === "Escape") {
      selection.ecrire(null);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (e.metaKey && e.key === "ArrowUp" && t?.etat === "attente") {
        void prioriser(t);
        return;
      }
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
    <div
      className="travaux"
      ref={conteneur}
      tabIndex={0}
      onKeyDown={touche}
      onScroll={(e) => setFenetre({ haut: e.currentTarget.scrollTop, hauteur: e.currentTarget.clientHeight })}
    >
      <ul
        className="travaux-liste"
        role="listbox"
        aria-label="File de travaux"
        aria-activedescendant={choisi ? `travail-${choisi}` : undefined}
        style={{ "--total": `${liste.length * PAS}px` }}
      >
        {liste.slice(debut, fin).map((t, i) => (
          <LigneTravail key={t.id} travail={t} choisi={t.id === choisi} onChoisir={choisir} position={(debut + i) * PAS} avecPrereglage={avecPrereglage} />
        ))}
      </ul>
    </div>
  );
}
