import { useEffect, useState } from "react";
import { dureeEstimee, nomDeFichier, pluriel, pourcentage } from "@commun/format";
import { estActif } from "@commun/types";
import { appeler } from "../api";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Depot } from "../composants/Depot";
import { Point } from "../composants/Indicateurs";
import { Segment } from "../composants/Segment";
import { Vide } from "../composants/Vide";
import {
  ajouterFichiers,
  basculerPause,
  choisirEtAjouter,
  choisirFiltre,
  etatFile,
  infos,
  prereglages,
  relancerEchecs,
  surveillance,
  travaux,
  ui,
  usePrereglageActif,
  useTravauxFiltres,
  vue,
  type Filtre,
} from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { Catalogue } from "./Catalogue";
import { ListeTravaux } from "./ListeTravaux";

/** Centre de la fenêtre : en-tête (préréglage actif, actions), filtres, file de travaux ou zone de dépôt, barre d'état. */
export function Centre() {
  const { barre, inspecteur } = useMagasin(ui);
  const v = useMagasin(vue);
  const liste = useMagasin(travaux);
  const { enPause } = useMagasin(etatFile);
  const p = usePrereglageActif();
  const i = useMagasin(infos);
  const actifs = liste.filter((t) => estActif(t.etat) || t.etat === "attente").length;

  return (
    <main className="centre">
      <header className="entete glisser">
        {!barre && <BoutonIcone icone="barre-laterale" titre="Afficher la barre latérale (⌃⌘S)" onClick={() => ui.ecrire((u) => ({ ...u, barre: true }))} />}
        <div className="titre">
          {v === "catalogue" ? (
            <>
              <strong>Catalogue des composants</strong>
              <span>DESIGN.md § 4</span>
            </>
          ) : (
            <>
              <strong>{p?.nom ?? "Aucun préréglage"}</strong>
              <span title={p?.description}>{p?.description}</span>
            </>
          )}
        </div>
        <div className="outils">
          {v === "catalogue" ? (
            <Bouton variante="fantome" icone="fermer" onClick={() => vue.ecrire("travaux")}>
              Fermer le catalogue
            </Bouton>
          ) : (
            <>
              {(actifs > 0 || enPause) && (
                <Bouton
                  variante="fantome"
                  icone={enPause ? "lecture" : "pause"}
                  title={enPause ? "Reprendre le traitement (⌘P)" : "Mettre en pause : les travaux en cours se terminent, les suivants attendent (⌘P)"}
                  onClick={() => void basculerPause()}
                >
                  {enPause ? "Reprendre" : "Pause"}
                </Bouton>
              )}
              {actifs > 0 && (
                <Bouton variante="fantome" icone="stop" title="Tout annuler (⌘.)" onClick={() => void appeler("travaux:annulerTout")}>
                  Tout annuler
                </Bouton>
              )}
              <Bouton variante="primaire" icone="plus" raccourci="⌘O" onClick={() => void choisirEtAjouter()} disabled={!p}>
                Ajouter
              </Bouton>
            </>
          )}
          <BoutonIcone
            icone="inspecteur"
            titre={inspecteur ? "Masquer l'inspecteur (⌘I)" : "Afficher l'inspecteur (⌘I)"}
            active={inspecteur}
            onClick={() => ui.ecrire((u) => ({ ...u, inspecteur: !u.inspecteur }))}
          />
        </div>
      </header>

      {v === "catalogue" ? (
        <Catalogue />
      ) : (
        <Depot onFichiers={(chemins) => void ajouterFichiers(chemins)} message={p ? `Déposer pour traiter avec « ${p.nom} »` : "Déposer"}>
          {liste.length ? (
            <>
              <BarreFiltres />
              <ListeTravaux />
            </>
          ) : (
            <div className="zone-depot">
              <Vide
                icone="deposer"
                titre="Déposez des fichiers ou des dossiers"
                actions={
                  <Bouton icone="plus" onClick={() => void choisirEtAjouter()} disabled={!p}>
                    Choisir des fichiers…
                  </Bouton>
                }
                note={i?.descriptionEntrees}
              >
                {p ? `Ils seront traités avec « ${p.nom} ». La source n'est jamais modifiée.` : "Choisissez d'abord un préréglage."}
              </Vide>
            </div>
          )}
        </Depot>
      )}
      <BarreEtat />
    </main>
  );
}

function BarreFiltres() {
  const { filtre, comptes } = useTravauxFiltres();
  const erreurs = useMagasin(travaux).filter((t) => t.etat === "erreur").length;
  return (
    <div className="barre-filtres">
      <Segment<Filtre>
        etiquette="Filtrer la file"
        petit
        valeur={filtre}
        onChange={choisirFiltre}
        options={[
          { valeur: "tous", libelle: "Tous", compte: comptes.tous, titre: "⌘1" },
          { valeur: "actifs", libelle: "En cours", compte: comptes.actifs, titre: "En cours et en attente (⌘2)" },
          { valeur: "problemes", libelle: "À vérifier", compte: comptes.problemes, titre: "Attention et erreurs (⌘3)" },
          { valeur: "termines", libelle: "Terminés", compte: comptes.termines, titre: "⌘4" },
        ]}
      />
      <div className="outils">
        {erreurs > 0 && (
          <Bouton petit variante="fantome" icone="relancer" title="Relancer les échecs (⇧⌘R)" onClick={() => void relancerEchecs()}>
            Relancer les échecs
          </Bouton>
        )}
        {comptes.termines > 0 && (
          <Bouton petit variante="fantome" title="Retirer les travaux terminés (⌘K)" onClick={() => void appeler("travaux:nettoyer")}>
            Vider les terminés
          </Bouton>
        )}
      </div>
    </div>
  );
}

/** « reste ~3 min », estimé sur les octets traités du lot (affiché après quelques secondes). */
function useEstimation(): string | null {
  const { lot } = useMagasin(etatFile);
  const [maintenant, setMaintenant] = useState(Date.now());
  useEffect(() => {
    if (!lot) return;
    const minuterie = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(minuterie);
  }, [lot]);
  if (!lot || lot.octets <= 0) return null;
  const fraction = lot.octetsTermines / lot.octets;
  const ecoule = maintenant - lot.debut;
  if (fraction < 0.03 || ecoule < 4000 || fraction >= 1) return null;
  return `reste ~${dureeEstimee((ecoule / fraction) * (1 - fraction))}`;
}

function BarreEtat() {
  const s = useMagasin(surveillance);
  const liste = useMagasin(travaux);
  const tous = useMagasin(prereglages);
  const { enPause, lot } = useMagasin(etatFile);
  const i = useMagasin(infos);
  const estimation = useEstimation();
  const traites = liste.filter((t) => ["ok", "attention"].includes(t.etat)).length;
  const erreurs = liste.filter((t) => t.etat === "erreur").length;
  const nomPrereglage = tous.find((p) => p.id === s.prereglageId)?.nom ?? "";
  const droite = lot
    ? [`Lot : ${lot.termines}/${lot.total}`, lot.octets > 0 && pourcentage(lot.octetsTermines / lot.octets), estimation]
    : [pluriel(traites, "traité", "traités"), erreurs && pluriel(erreurs, "erreur")];

  return (
    <footer className="barre-etat">
      <div className="gauche" title={s.erreur ?? s.dossier ?? undefined}>
        <Point etat={s.active ? (s.erreur ? "attention" : "ok") : undefined} />
        {s.active && s.dossier ? (
          <span>
            Surveillance : {nomDeFichier(s.dossier)} → {nomPrereglage}
            {s.mode === "scrutation" && " (scrutation)"}
            {s.erreur && <span className="alerte"> · {s.erreur}</span>}
          </span>
        ) : (
          <span>Aucun dossier surveillé</span>
        )}
        {i?.demo && <span>· démonstration</span>}
      </div>
      {enPause && <span className="alerte">En pause</span>}
      <span>{droite.filter(Boolean).join(" · ")}</span>
    </footer>
  );
}
