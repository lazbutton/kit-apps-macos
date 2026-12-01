import { memo } from "react";
import { pourcentage, taille } from "@commun/format";
import { estActif, estFini, LIBELLES_ETATS, type Travail } from "@commun/types";
import { BoutonIcone } from "../composants/Boutons";
import { cx } from "../composants/cx";
import { Etiquette, PastilleEtat, Progression, VARIANTE_ETAT } from "../composants/Indicateurs";
import { annuler, menuTravail, montrer, retirer } from "./actionsTravail";

function libelleEtat(t: Travail): string {
  if (t.etat === "traitement" && t.progression !== null) return `${LIBELLES_ETATS.traitement} ${pourcentage(t.progression)}`;
  return estActif(t.etat) ? `${LIBELLES_ETATS[t.etat]}…` : LIBELLES_ETATS[t.etat];
}

/** Une ligne de la file : état, nom, taille, étape ou résultat, préréglage ; actions au survol. */
export const LigneTravail = memo(function LigneTravail(props: { travail: Travail; choisi: boolean; onChoisir: (id: string) => void }) {
  const t = props.travail;
  const actif = estActif(t.etat);
  const variante = VARIANTE_ETAT[t.etat];
  return (
    <li
      id={`travail-${t.id}`}
      className={cx("travail", props.choisi && "choisi")}
      role="option"
      aria-selected={props.choisi}
      onClick={() => props.onChoisir(t.id)}
      onDoubleClick={() => estFini(t.etat) && void montrer(t)}
      onContextMenu={(e) => {
        e.preventDefault();
        props.onChoisir(t.id);
        void menuTravail(t);
      }}
    >
      <PastilleEtat etat={t.etat} />
      <div className="travail-corps">
        <div className="travail-nom" title={t.entree}>
          {t.nom}
        </div>
        <div className="travail-meta">
          <span>{taille(t.taille)}</span>
          {t.infos
            .filter((i) => i.ligne)
            .map((i) => (
              <span key={i.libelle} title={i.libelle}>
                {i.valeur}
              </span>
            ))}
          {t.etape && <span>{t.etape}</span>}
          {t.erreur ? <span className="erreur">{t.erreur.split("\n")[0]}</span> : t.resume && <span className="resume">{t.resume}</span>}
        </div>
      </div>
      <div className="travail-droite">
        <Etiquette titre="Préréglage">{t.prereglageNom}</Etiquette>
        <span className={cx("travail-etat", actif ? "actif" : variante !== "neutre" && variante)}>{libelleEtat(t)}</span>
        <span className="travail-actions">
          {estFini(t.etat) ? (
            <>
              <BoutonIcone icone="montrer" titre="Afficher dans le Finder" onClick={(e) => (e.stopPropagation(), void montrer(t))} />
              <BoutonIcone icone="fermer" titre="Retirer de la liste" onClick={(e) => (e.stopPropagation(), void retirer(t))} />
            </>
          ) : (
            <BoutonIcone icone="stop" titre="Annuler le traitement" onClick={(e) => (e.stopPropagation(), void annuler(t))} />
          )}
        </span>
      </div>
      {actif && <Progression valeur={t.etat === "traitement" ? t.progression : null} />}
    </li>
  );
});
