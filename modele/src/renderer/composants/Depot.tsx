import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { api } from "../api";
import { Icone } from "./Icone";

const contientFichiers = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

/**
 * Zone qui accepte les fichiers et dossiers glissés depuis le Finder : un voile bleu s'affiche pendant le
 * survol, puis onFichiers reçoit les chemins (webUtils.getPathForFile, via le pont).
 */
export function Depot(props: { onFichiers: (chemins: string[]) => void; message: string; children: ReactNode }) {
  const [survol, setSurvol] = useState(false);
  const profondeur = useRef(0);
  return (
    <div
      className="depot"
      onDragEnter={(e) => {
        if (!contientFichiers(e)) return;
        e.preventDefault();
        profondeur.current++;
        setSurvol(true);
      }}
      onDragOver={(e) => {
        if (!contientFichiers(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        profondeur.current = Math.max(0, profondeur.current - 1);
        if (!profondeur.current) setSurvol(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        profondeur.current = 0;
        setSurvol(false);
        const chemins = Array.from(e.dataTransfer.files)
          .map((f) => api.cheminDe(f))
          .filter(Boolean);
        if (chemins.length) props.onFichiers(chemins);
      }}
    >
      {props.children}
      {survol && (
        <div className="recouvrement-depot">
          <div>
            <Icone nom="deposer" />
            {props.message}
          </div>
        </div>
      )}
    </div>
  );
}

/** Cadre en pointillés qui invite à déposer, autour de l'accueil d'une zone de dépôt vide. */
export const CadreDepot = ({ children }: { children: ReactNode }) => <div className="zone-depot">{children}</div>;
