import { useCallback, useMemo, type KeyboardEvent, type MouseEvent } from "react";
import { Bouton } from "@interface/composants/Boutons";
import { cx } from "@interface/composants/cx";
import { Vide } from "@interface/composants/Vide";
import { indexApresTouche, indices, useChoisiVisible, useVirtuel } from "@interface/composants/virtuel";
import { useMagasin } from "@interface/etat/magasin";
import { estFini } from "../commun/types";
import { annuler, apercu, montrer, prioriser, retirer } from "./actions";
import { choisirFiltre, selection, travaux, useTravauxFiltres, type Filtre } from "./etat";
import { LigneTravail } from "./LigneTravail";
import "./file-de-travaux.css";

/** Hauteur d'une ligne (56 px) et écart entre deux lignes (2 px) : la liste est virtuelle. */
const HAUTEUR = 56;
const ECART = 2;

const VIDES: Record<Filtre, string> = {
  tous: "La file est vide.",
  actifs: "Rien en cours ni en attente.",
  ok: "Aucun fichier prêt.",
  attention: "Aucun fichier à vérifier.",
  erreur: "Aucune erreur.",
};

/**
 * File de travaux, virtuelle (virtuel.ts du cœur) : seules les lignes visibles sont dessinées, des milliers
 * de fichiers restent fluides ; la progression d'un travail ne redessine que sa ligne. Au clavier (la liste
 * garde le focus, aria-activedescendant désigne le travail choisi) : ↑ ↓, Page↑ Page↓, Début Fin pour
 * choisir, Espace pour un coup d'œil, Entrée pour afficher dans le Finder, ⌫ pour retirer (ou annuler un
 * travail en cours), ⌘↑ pour traiter en premier, Échap pour revenir au préréglage dans le panneau de
 * droite. La ligne choisie est ramenée en vue quand le choix change, pas à chaque mise à jour de la file :
 * on peut faire défiler la liste pendant le traitement sans qu'elle saute.
 */
export function ListeTravaux() {
  const { liste, filtre } = useTravauxFiltres();
  const tous = useMagasin(travaux);
  // le nom du préréglage n'apparaît dans les lignes que s'il distingue les fichiers entre eux
  const avecPrereglage = useMemo(() => new Set(tous.map((t) => t.prereglageId)).size > 1, [tous]);
  const choisi = useMagasin(selection);
  const choisir = useCallback((id: string) => selection.ecrire(id), []);
  const index = useMemo(() => (choisi === null ? -1 : liste.findIndex((t) => t.id === choisi)), [liste, choisi]);

  const v = useVirtuel({ nombre: liste.length, hauteur: HAUTEUR, ecart: ECART, horsTabulation: true });
  useChoisiVisible(v, choisi, index);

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

  const touche = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const t = index >= 0 ? liste[index] : undefined;
    if (e.key === "Escape") {
      selection.ecrire(null);
      return;
    }
    if (e.metaKey && e.key === "ArrowUp") {
      e.preventDefault();
      if (t?.etat === "attente") void prioriser(t);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const suivant = indexApresTouche(e.key, index, liste.length, v.parPage);
    if (suivant !== null) {
      e.preventDefault();
      const s = liste[suivant];
      if (suivant === index) v.montrer(index);
      else if (s) selection.ecrire(s.id);
    } else if (!t) return;
    else if (e.key === " ") {
      e.preventDefault();
      void apercu(t);
    } else if (e.key === "Enter") void montrer(t);
    else if (e.key === "Backspace" || e.key === "Delete") void (estFini(t.etat) ? retirer(t) : annuler(t));
  };

  // un clic sur une action d'une ligne la déclenche sans lui donner le focus : il reste à la liste
  const appui = (e: MouseEvent<HTMLDivElement>) => {
    const bouton = (e.target as Element).closest?.("button");
    if (bouton && e.currentTarget.contains(bouton)) {
      e.preventDefault();
      e.currentTarget.focus({ preventScroll: true });
    }
  };

  return (
    <div
      className={cx("travaux", index < 0 && "sans-choix")}
      ref={v.refZone}
      role="listbox"
      tabIndex={0}
      aria-label="File de travaux"
      aria-activedescendant={choisi && index >= 0 ? `travail-${choisi}` : undefined}
      onKeyDown={touche}
      onMouseDown={appui}
    >
      <ul ref={v.refContenu} className="travaux-liste" role="none" style={{ "--total": `${v.total}px` }}>
        {indices(v.debut, v.fin, index).map((i) => {
          const t = liste[i];
          return (
            <LigneTravail
              key={t.id}
              travail={t}
              choisi={i === index}
              onChoisir={choisir}
              position={i * v.pas}
              index={i}
              nombre={liste.length}
              avecPrereglage={avecPrereglage}
            />
          );
        })}
      </ul>
    </div>
  );
}
