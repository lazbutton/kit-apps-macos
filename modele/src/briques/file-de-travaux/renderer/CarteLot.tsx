import { useEffect, useState } from "react";
import { dureeCalcul, dureeEstimee, pluriel, pourcentage } from "@commun/format";
import { Bouton } from "@interface/composants/Boutons";
import { cx } from "@interface/composants/cx";
import { Icone } from "@interface/composants/Icone";
import { Progression } from "@interface/composants/Indicateurs";
import { Puce } from "@interface/composants/Puce";
import { useMagasin } from "@interface/etat/magasin";
import { confirmerAnnulerTout } from "./confirmations";
import {
  afficherSorties,
  avancementLot,
  basculerPause,
  choisirFiltre,
  dernierBilan,
  etatFile,
  relancerEchecs,
  retirerTermines,
  travaux,
  useTravauxFiltres,
  type Filtre,
} from "./etat";
import "./file-de-travaux.css";

/**
 * Carte du lot, en tête de la file : où en est le lot (avancement, temps restant), combien de fichiers
 * sont prêts, à vérifier ou en erreur (chaque compteur filtre la file), et les actions du moment : pause
 * et annulation pendant le lot (« Tout annuler » passe par confirmerAnnulerTout() : une alerte qui dit
 * combien de travaux sont en cours et en attente, suit le lot et se retire s'il se termine entre-temps) ;
 * fichiers produits, relance des échecs et nettoyage ensuite.
 */
export function CarteLot() {
  const tous = useMagasin(travaux);
  const { enPause, lot } = useMagasin(etatFile);
  const bilan = useMagasin(dernierBilan);
  const { filtre, comptes } = useTravauxFiltres();
  const enCours = comptes.actifs > 0;
  const avancement = lot ? avancementLot(lot, tous) : null;
  const reste = useTempsRestant(lot?.debut ?? null, avancement);
  const produits = tous.some((t) => (t.etat === "ok" || t.etat === "attention") && t.sorties.length > 0);
  const finis = comptes.ok + comptes.attention + comptes.erreur + comptes.annules;

  let titre: string;
  let detail: string | null = null;
  let ton: "ok" | "attention" | "erreur" | null = null;
  if (enPause) {
    titre = "En pause";
    detail = enCours ? "les travaux commencés se terminent, les suivants attendent" : null;
  } else if (enCours) {
    titre = "Traitement en cours";
    detail = lot ? `${lot.termines} sur ${pluriel(lot.total, "fichier")}` : null;
  } else {
    ton = comptes.erreur ? "erreur" : comptes.attention ? "attention" : "ok";
    titre = "Terminé";
    detail = bilan && bilan.total === finis ? `${pluriel(bilan.total, "fichier")} en ${dureeCalcul(bilan.dureeMs)}` : pluriel(finis, "fichier");
  }

  return (
    <section className="carte-lot" aria-label="Lot">
      <div className="carte-lot-tete">
        <div className={cx("carte-lot-titre", ton)}>
          {enCours && !enPause ? <span className="spin" /> : <Icone nom={enPause ? "pause" : (ton ?? "ok")} />}
          <strong>{titre}</strong>
          {detail && <span>{detail}</span>}
        </div>
        {enCours && avancement !== null && (
          <span className="carte-lot-reste">
            {pourcentage(avancement)}
            {reste && ` · ${reste}`}
          </span>
        )}
        <div className="outils">
          {(enCours || enPause) && (
            <Bouton
              petit
              variante="fantome"
              icone={enPause ? "lecture" : "pause"}
              title={enPause ? "Reprendre le traitement (⌘P)" : "Mettre en pause : les travaux commencés se terminent, les suivants attendent (⌘P)"}
              onClick={() => void basculerPause()}
            >
              {enPause ? "Reprendre" : "Pause"}
            </Bouton>
          )}
          {enCours && (
            <Bouton petit variante="fantome" icone="stop" title="Annuler tous les travaux en cours et en attente (⌘.)" onClick={() => void confirmerAnnulerTout()}>
              Tout annuler
            </Bouton>
          )}
          {!enCours && produits && (
            <Bouton petit icone="montrer" title="Montrer les fichiers produits dans le Finder (⇧⌘F)" onClick={() => void afficherSorties()}>
              Afficher les fichiers produits
            </Bouton>
          )}
        </div>
      </div>

      {enCours && avancement !== null && <Progression valeur={avancement} epaisse enPause={enPause} />}

      <div className="carte-lot-pied">
        <div className="puces" role="radiogroup" aria-label="Filtrer la file">
          <PuceFiltre filtre="tous" actif={filtre} compte={comptes.tous} libelle="Tous" raccourci="⌘1" />
          <PuceFiltre filtre="actifs" actif={filtre} compte={comptes.actifs} libelle="En cours" point="actif" raccourci="⌘2" />
          <PuceFiltre filtre="ok" actif={filtre} compte={comptes.ok} libelle={comptes.ok > 1 ? "Prêts" : "Prêt"} point="ok" raccourci="⌘3" />
          <PuceFiltre filtre="attention" actif={filtre} compte={comptes.attention} libelle="À vérifier" point="attention" raccourci="⌘4" />
          <PuceFiltre filtre="erreur" actif={filtre} compte={comptes.erreur} libelle={comptes.erreur > 1 ? "Erreurs" : "Erreur"} point="erreur" raccourci="⌘5" />
        </div>
        <div className="outils">
          {comptes.erreur > 0 && (
            <Bouton petit variante="fantome" icone="relancer" title="Relancer tous les travaux en erreur (⇧⌘R)" onClick={() => void relancerEchecs()}>
              Relancer les échecs
            </Bouton>
          )}
          {!enCours && finis > 0 && (
            <Bouton petit variante="fantome" title="Retirer les travaux terminés de la liste (⇧⌘⌫)" onClick={() => void retirerTermines()}>
              Retirer les terminés
            </Bouton>
          )}
        </div>
      </div>
    </section>
  );
}

/** Compteur qui filtre la file ; caché à zéro, sauf « Tous » et le filtre en cours. */
function PuceFiltre(props: { filtre: Filtre; actif: Filtre; compte: number; libelle: string; point?: "ok" | "attention" | "erreur" | "actif"; raccourci: string }) {
  const choisi = props.actif === props.filtre;
  if (!props.compte && !choisi && props.filtre !== "tous") return null;
  return (
    <Puce
      libelle={props.libelle}
      compte={props.compte}
      point={props.point}
      active={choisi}
      titre={props.filtre === "tous" ? `Tous les travaux (${props.raccourci})` : `Afficher seulement : ${props.libelle.toLowerCase()} (${props.raccourci})`}
      onClick={() => choisirFiltre(props.filtre)}
    />
  );
}

/** « reste ~3 min », estimé sur l'avancement du lot (affiché après quelques secondes). */
function useTempsRestant(debut: number | null, avancement: number | null): string | null {
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    if (debut === null) return;
    const minuterie = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(minuterie);
  }, [debut]);
  if (debut === null || avancement === null) return null;
  const ecoule = maintenant - debut;
  if (avancement < 0.03 || avancement >= 1 || ecoule < 4000) return null;
  return `reste ~${dureeEstimee((ecoule / avancement) * (1 - avancement))}`;
}
