import { nomDeFichier, pluriel } from "@commun/format";
import { estActif, estFini } from "@commun/types";
import { appeler } from "../api";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Depot } from "../composants/Depot";
import { Point } from "../composants/Indicateurs";
import { Vide } from "../composants/Vide";
import { ajouterFichiers, choisirEtAjouter, infos, prereglages, surveillance, travaux, ui, usePrereglageActif, vue } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { Catalogue } from "./Catalogue";
import { ListeTravaux } from "./ListeTravaux";

/** Centre de la fenêtre : en-tête (préréglage actif, actions), file de travaux ou zone de dépôt, barre d'état. */
export function Centre() {
  const { barre, inspecteur } = useMagasin(ui);
  const v = useMagasin(vue);
  const liste = useMagasin(travaux);
  const p = usePrereglageActif();
  const i = useMagasin(infos);
  const actifs = liste.filter((t) => estActif(t.etat) || t.etat === "attente").length;
  const finis = liste.filter((t) => estFini(t.etat)).length;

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
              {actifs > 0 && (
                <Bouton variante="fantome" icone="stop" title="Tout annuler (⌘.)" onClick={() => void appeler("travaux:annulerTout")}>
                  Tout annuler
                </Bouton>
              )}
              {finis > 0 && (
                <Bouton variante="fantome" title="Retirer les travaux terminés (⌘K)" onClick={() => void appeler("travaux:nettoyer")}>
                  Vider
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
            <ListeTravaux />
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

function BarreEtat() {
  const s = useMagasin(surveillance);
  const liste = useMagasin(travaux);
  const tous = useMagasin(prereglages);
  const i = useMagasin(infos);
  const enCours = liste.filter((t) => estActif(t.etat)).length;
  const enAttente = liste.filter((t) => t.etat === "attente").length;
  const traites = liste.filter((t) => ["ok", "attention"].includes(t.etat)).length;
  const erreurs = liste.filter((t) => t.etat === "erreur").length;
  const compteurs = [
    enCours && `${enCours} en cours`,
    enAttente && `${enAttente} en attente`,
    `${pluriel(traites, "traité", "traités")}`,
    erreurs && pluriel(erreurs, "erreur"),
  ].filter(Boolean);
  const nomPrereglage = tous.find((p) => p.id === s.prereglageId)?.nom ?? "";

  return (
    <footer className="barre-etat">
      <div className="gauche" title={s.dossier ?? undefined}>
        <Point etat={s.active ? (s.erreur ? "erreur" : "ok") : undefined} />
        {s.active && s.dossier ? (
          <span>
            Surveillance : {nomDeFichier(s.dossier)} → {nomPrereglage}
            {s.erreur && <span className="erreur"> · {s.erreur}</span>}
          </span>
        ) : (
          <span>Aucun dossier surveillé</span>
        )}
        {i?.demo && <span>· démonstration</span>}
      </div>
      <span>{compteurs.join(" · ")}</span>
    </footer>
  );
}
