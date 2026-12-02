import { cx } from "./cx";

/**
 * Nom de fichier tronqué au milieu quand la place manque : le début et la fin (l'extension, le suffixe
 * « _COPIE ») restent lisibles, ce qui distingue « émission_RADIO.wav » de « émission_RADIO.mp3 ».
 */
export function NomFichier({ nom, className }: { nom: string; className?: string }) {
  const coupe = Math.max(0, nom.length - 12);
  return (
    <span className={cx("nom-fichier", className)} title={nom}>
      <span className="nom-debut">{nom.slice(0, coupe)}</span>
      <span className="nom-fin">{nom.slice(coupe)}</span>
    </span>
  );
}
