import { DESCRIPTION_ENTREES } from "@app/commun/traitement";
import { exempleSortie, phraseDestination } from "@briques/fichiers/commun/nommage";
import { Destination } from "@briques/fichiers/renderer/Destination";
import { CarteLot } from "@briques/file-de-travaux/renderer/CarteLot";
import { travaux } from "@briques/file-de-travaux/renderer/etat";
import { ListeTravaux } from "@briques/file-de-travaux/renderer/ListeTravaux";
import { usePrereglageActif } from "@briques/prereglages/renderer/etat";
import { SelecteurPrereglage } from "@briques/prereglages/renderer/SelecteurPrereglage";
import { PastilleSurveillance } from "@briques/surveillance/renderer/GroupeSurveillance";
import { Accueil } from "@interface/composants/Accueil";
import { Bouton } from "@interface/composants/Boutons";
import { CadreDepot, Depot } from "@interface/composants/Depot";
import { Principal } from "@interface/composants/Disposition";
import { infos, ouvrirReglages, panneaux, reglages } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { ajouterFichiers, choisirEtAjouter, ouvrirSurveillance } from "../etat";

/**
 * Centre de la fenêtre. L'en-tête dit ce qui arrivera aux fichiers ajoutés (préréglage, destination) ;
 * dessous, l'accueil qui explique le fonctionnement, ou la file de travaux.
 */
export function Centre() {
  const liste = useMagasin(travaux);
  const { barre } = useMagasin(panneaux);
  const p = usePrereglageActif();

  return (
    <Principal
      contexte={<EnTeteCentre />}
      outils={
        <>
          {!barre && <PastilleSurveillance />}
          <Bouton variante="primaire" icone="plus" raccourci="⌘O" onClick={() => void choisirEtAjouter()} disabled={!p}>
            Ajouter des fichiers
          </Bouton>
        </>
      }
      inspecteur="préréglage et rapports"
    >
      <Depot onFichiers={(chemins) => void ajouterFichiers(chemins)} message={p ? `Déposer pour traiter avec « ${p.nom} »` : "Déposer"}>
        {liste.length ? (
          <>
            <CarteLot />
            <ListeTravaux />
          </>
        ) : (
          <CadreDepot>
            <AccueilFile />
          </CadreDepot>
        )}
      </Depot>
    </Principal>
  );
}

/** Ce qui arrivera aux fichiers ajoutés : le préréglage actif (la liste s'ouvre d'un clic) et où vont les fichiers produits. */
export function EnTeteCentre() {
  const r = useMagasin(reglages);
  return (
    <>
      <SelecteurPrereglage titre="Préréglage appliqué aux fichiers que vous ajoutez" />
      {r && <Destination sortie={r.sortie} onClick={ouvrirReglages} />}
    </>
  );
}

/** Accueil, quand la file est vide : ce que fait l'app, en trois points, et comment commencer. */
export function AccueilFile() {
  const p = usePrereglageActif();
  const r = useMagasin(reglages);
  const i = useMagasin(infos);
  return (
    <Accueil
      icone="deposer"
      titre="Déposez des fichiers ou des dossiers"
      points={[
        { icone: "cadenas", texte: "Les originaux ne sont jamais modifiés." },
        ...(r && p
          ? [
              {
                icone: "dossier" as const,
                texte: (
                  <>
                    Les fichiers produits vont {phraseDestination(r.sortie, i?.dossierPerso)}, par exemple <span className="mono">{exempleSortie(r.sortie, p.etiquette, p.nom)}</span>.
                  </>
                ),
              },
            ]
          : []),
        { icone: "ok", texte: "Chaque résultat est vérifié et classé : prêt, à vérifier ou en erreur, avec son rapport." },
      ]}
      actions={
        <>
          <Bouton icone="plus" onClick={() => void choisirEtAjouter()} disabled={!p}>
            Choisir des fichiers…
          </Bouton>
          <Bouton variante="fantome" icone="surveillance" onClick={ouvrirSurveillance}>
            Surveiller un dossier…
          </Bouton>
        </>
      }
      note={DESCRIPTION_ENTREES}
    >
      {p ? (
        <>
          Ils seront traités avec <strong>{p.nom}</strong>
          {p.description ? ` : ${p.description.replace(/\.$/, "")}.` : "."}
        </>
      ) : (
        "Choisissez d'abord un préréglage dans la barre latérale."
      )}
    </Accueil>
  );
}
