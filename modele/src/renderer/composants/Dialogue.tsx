import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BoutonIcone } from "./Boutons";

/**
 * Dialogue modal : titre, corps défilant, pied (Annuler + un bouton primaire). Échap ou un clic sur le
 * voile le ferme ; le premier champ reçoit le focus.
 */
export function Dialogue(props: { titre: string; onFermer: () => void; pied?: ReactNode; children: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null);
  const fermer = useRef(props.onFermer);
  fermer.current = props.onFermer;

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        fermer.current();
      }
    };
    window.addEventListener("keydown", touche, true);
    const premier = boite.current?.querySelector<HTMLElement>(".dialogue-corps :is(input, select, textarea, button):not(:disabled)");
    (premier ?? boite.current)?.focus();
    return () => window.removeEventListener("keydown", touche, true);
  }, []);

  return createPortal(
    <div className="voile" onMouseDown={(e) => e.target === e.currentTarget && props.onFermer()}>
      <div className="dialogue" role="dialog" aria-modal="true" aria-label={props.titre} ref={boite} tabIndex={-1}>
        <header>
          <h2>{props.titre}</h2>
          <BoutonIcone icone="fermer" titre="Fermer (Échap)" onClick={props.onFermer} />
        </header>
        <div className="dialogue-corps">{props.children}</div>
        {props.pied && <footer>{props.pied}</footer>}
      </div>
    </div>,
    document.body,
  );
}
