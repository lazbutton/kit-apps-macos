/**
 * Squelette : des lignes de chargement qui ont déjà la forme de ce qui va venir, à montrer au lieu d'un
 * spinner pendant un premier chargement (jamais pour une mise à jour : on garde alors ce qu'on a). Forme
 * `ligne` (celle d'une Ligne de ListeLignes : rond du badge, titre et détail) ou `tableau` (une barre par
 * colonne, aux largeurs et à l'alignement du Tableau : passez-lui les mêmes `colonnes`, les barres des
 * nombres se calent à droite et rien ne bouge quand les rangées arrivent). Barres `--couche-2`, pulsation
 * lente (`--d-boucle-lente`), immobile si le système demande moins d'animations.
 *
 * VoiceOver annonce « Chargement… » (ou `etiquette`) une fois : la région `status` est posée vide, puis
 * remplie un instant plus tard (une région vivante qui apparaît déjà remplie n'est en général pas lue) ;
 * les barres sont muettes.
 *
 *   <ListeLignes … vide={analyse ? <Squelette /> : <Vide …/>} />
 *   <Tableau colonnes={colonnes} … vide={<Squelette forme="tableau" colonnes={colonnes} />} />
 */
import { useEffect, useState } from "react";
import { cx } from "./cx";
import { classesColonne, type Colonne, type LargeurColonne } from "./Tableau";

// longueurs des barres, d'une ligne à l'autre : la forme d'un vrai texte, sans hasard (rendu stable)
const TITRES = ["62%", "48%", "71%", "55%", "40%", "66%"];
const DETAILS = ["34%", "42%", "28%", "38%", "46%", "30%"];
const CELLULES = ["74%", "58%", "86%", "64%", "50%", "80%", "68%"];

/** Délai entre la pose de la région `status` (vide) et son texte, pour que VoiceOver l'annonce. */
const DELAI_ANNONCE = 150;

/** Une colonne du squelette : sa largeur, ou une colonne du Tableau (largeur et alignement). */
export type ColonneSquelette = LargeurColonne | Pick<Colonne<unknown>, "largeur" | "alignement">;

export function Squelette(props: {
  forme?: "ligne" | "tableau";
  /** Nombre de lignes (6 par défaut). */
  lignes?: number;
  /** Forme tableau : les colonnes du Tableau (ou seulement leurs largeurs). */
  colonnes?: readonly ColonneSquelette[];
  /** Ce que VoiceOver annonce (« Chargement… »). */
  etiquette?: string;
}) {
  const n = props.lignes ?? 6;
  const tableau = props.forme === "tableau";
  const colonnes = (props.colonnes ?? ["souple", "moyenne", "courte"]).map((c) => (typeof c === "string" ? { largeur: c } : c));
  const etiquette = props.etiquette ?? "Chargement…";
  const [annonce, setAnnonce] = useState("");
  useEffect(() => {
    const minuterie = window.setTimeout(() => setAnnonce(etiquette), DELAI_ANNONCE);
    return () => window.clearTimeout(minuterie);
  }, [etiquette]);
  return (
    <div className={cx("squelette", tableau && "en-tableau")}>
      <span className="squelette-annonce" role="status">
        {annonce}
      </span>
      {Array.from({ length: n }, (_, i) =>
        tableau ? (
          <div key={i} className="squelette-rangee" aria-hidden="true">
            {colonnes.map((c, j) => (
              <span key={j} className={cx("squelette-cellule", classesColonne(c.largeur, c.alignement))}>
                <span className="squelette-barre" style={{ "--p": CELLULES[(i + j * 3) % CELLULES.length] }} />
              </span>
            ))}
          </div>
        ) : (
          <div key={i} className="squelette-ligne" aria-hidden="true">
            <span className="squelette-rond" />
            <span className="squelette-textes">
              <span className="squelette-barre" style={{ "--p": TITRES[i % TITRES.length] }} />
              <span className="squelette-barre detail" style={{ "--p": DETAILS[i % DETAILS.length] }} />
            </span>
          </div>
        ),
      )}
    </div>
  );
}
