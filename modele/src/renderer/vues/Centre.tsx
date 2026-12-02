import { nomDeFichier } from "@commun/format";
import { exempleSortie, phraseDestination } from "@commun/nommage";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { Depot } from "../composants/Depot";
import { Icone } from "../composants/Icone";
import { Point } from "../composants/Indicateurs";
import { ouvrirMenu, SEPARATEUR } from "../composants/menu";
import {
  ajouterFichiers,
  choisirEtAjouter,
  choisirPrereglage,
  dupliquerPrereglage,
  infos,
  prereglages,
  reglages,
  surveillance,
  travaux,
  ui,
  usePrereglageActif,
  vue,
} from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { CarteLot } from "./CarteLot";
import { Catalogue } from "./Catalogue";
import { ListeTravaux } from "./ListeTravaux";

interface PropsCentre {
  onReglages: () => void;
  onSurveiller: () => void;
}

/**
 * Centre de la fenêtre. L'en-tête dit ce qui arrivera aux fichiers ajoutés (préréglage, destination) ;
 * dessous, l'accueil qui explique le fonctionnement, ou la file de travaux.
 */
export function Centre(props: PropsCentre) {
  const { barre, inspecteur } = useMagasin(ui);
  const v = useMagasin(vue);
  const liste = useMagasin(travaux);
  const s = useMagasin(surveillance);
  const p = usePrereglageActif();

  return (
    <main className="centre">
      <header className="entete glisser">
        {!barre && <BoutonIcone icone="barre-laterale" titre="Afficher la barre latérale (⌃⌘S)" onClick={() => ui.ecrire((u) => ({ ...u, barre: true }))} />}
        {v === "catalogue" ? (
          <div className="titre">
            <strong>Catalogue des composants</strong>
            <span>DESIGN.md § 4</span>
          </div>
        ) : (
          <div className="contexte">
            <SelecteurPrereglage />
            <Destination onClick={props.onReglages} />
          </div>
        )}
        <div className="outils">
          {v === "catalogue" ? (
            <Bouton variante="fantome" icone="fermer" onClick={() => vue.ecrire("travaux")}>
              Fermer le catalogue
            </Bouton>
          ) : (
            <>
              {!barre && s.active && s.dossier && (
                <Bouton variante="fantome" petit onClick={props.onSurveiller} title={s.erreur ?? "Dossier surveillé"}>
                  <Point etat={s.erreur ? "attention" : "ok"} /> {nomDeFichier(s.dossier)}
                </Bouton>
              )}
              <Bouton variante="primaire" icone="plus" raccourci="⌘O" onClick={() => void choisirEtAjouter()} disabled={!p}>
                Ajouter des fichiers
              </Bouton>
            </>
          )}
          <BoutonIcone
            icone="inspecteur"
            titre={inspecteur ? "Masquer l'inspecteur : préréglage et rapports (⌘I)" : "Afficher l'inspecteur : préréglage et rapports (⌘I)"}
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
              <CarteLot />
              <ListeTravaux />
            </>
          ) : (
            <Accueil onSurveiller={props.onSurveiller} />
          )}
        </Depot>
      )}
    </main>
  );
}

/** Le préréglage appliqué aux fichiers ajoutés ; la liste s'ouvre aussi sans la barre latérale. */
export function SelecteurPrereglage() {
  const liste = useMagasin(prereglages);
  const p = usePrereglageActif();
  const ouvrir = async () => {
    const choix = await ouvrirMenu([
      ...liste.map((x) => ({ id: x.id, libelle: x.nom, coche: x.id === p?.id })),
      SEPARATEUR,
      { id: "::nouveau", libelle: "Nouveau préréglage (copie de l'actif)" },
    ]);
    if (choix === "::nouveau") await dupliquerPrereglage();
    else if (choix) choisirPrereglage(choix);
  };
  return (
    <button type="button" className="selecteur" onClick={() => void ouvrir()} title="Préréglage appliqué aux fichiers que vous ajoutez">
      <Icone nom="curseurs" />
      <span>{p?.nom ?? "Aucun préréglage"}</span>
      <Icone nom="chevron-bas" />
    </button>
  );
}

/** Où vont les fichiers produits ; un clic ouvre les réglages pour le changer. */
export function Destination({ onClick }: { onClick: () => void }) {
  const r = useMagasin(reglages);
  const i = useMagasin(infos);
  if (!r) return null;
  return (
    <button
      type="button"
      className="destination"
      onClick={onClick}
      title={`Fichiers produits ${phraseDestination(r.sortie, i?.dossierPerso)}. Cliquer pour changer (Réglages).`}
    >
      <Icone nom="dossier" />
      <span>Fichiers produits {phraseDestination(r.sortie, i?.dossierPerso, { courte: true })}</span>
    </button>
  );
}

/** Accueil, quand la file est vide : ce que fait l'app, en trois points, et comment commencer. */
export function Accueil({ onSurveiller }: { onSurveiller: () => void }) {
  const p = usePrereglageActif();
  const r = useMagasin(reglages);
  const i = useMagasin(infos);
  return (
    <div className="zone-depot">
      <div className="accueil">
        <span className="accueil-icone">
          <Icone nom="deposer" />
        </span>
        <h1>Déposez des fichiers ou des dossiers</h1>
        <p>
          {p ? (
            <>
              Ils seront traités avec <strong>{p.nom}</strong>
              {p.description ? ` : ${p.description.replace(/\.$/, "")}.` : "."}
            </>
          ) : (
            "Choisissez d'abord un préréglage dans la barre latérale."
          )}
        </p>
        <ul className="accueil-points">
          <li>
            <Icone nom="cadenas" />
            <span>Les originaux ne sont jamais modifiés.</span>
          </li>
          {r && p && (
            <li>
              <Icone nom="dossier" />
              <span>
                Les fichiers produits vont {phraseDestination(r.sortie, i?.dossierPerso)}, par exemple <span className="mono">{exempleSortie(r.sortie, p.etiquette, p.nom)}</span>.
              </span>
            </li>
          )}
          <li>
            <Icone nom="ok" />
            <span>Chaque résultat est vérifié et classé : prêt, à vérifier ou en erreur, avec son rapport.</span>
          </li>
        </ul>
        <div className="accueil-actions">
          <Bouton icone="plus" onClick={() => void choisirEtAjouter()} disabled={!p}>
            Choisir des fichiers…
          </Bouton>
          <Bouton variante="fantome" icone="surveillance" onClick={onSurveiller}>
            Surveiller un dossier…
          </Bouton>
        </div>
        {i?.descriptionEntrees && <p className="accueil-note">{i.descriptionEntrees}</p>}
      </div>
    </div>
  );
}
