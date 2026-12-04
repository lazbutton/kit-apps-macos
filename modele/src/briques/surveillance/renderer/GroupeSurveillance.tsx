import { cheminCourt, nomDeFichier } from "@commun/format";
import { Bouton, BoutonIcone } from "@interface/composants/Boutons";
import { ElementBarre, GroupeBarre, ListeBarre } from "@interface/composants/Disposition";
import { Point } from "@interface/composants/Indicateurs";
import { infos } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { arreterSurveillance, dialogueSurveillance, surveillance } from "./etat";

const ouvrir = () => dialogueSurveillance.ecrire(true);

/** Groupe de la barre latérale : le dossier surveillé (fichiers confiés, problème en cours), ou de quoi en choisir un. */
export function GroupeSurveillance() {
  const s = useMagasin(surveillance);
  const i = useMagasin(infos);
  return (
    <GroupeBarre titre="Dossier surveillé">
      {s.active && s.dossier ? (
        <ListeBarre>
          <ElementBarre
            icone={s.erreur ? "attention" : "surveillance"}
            alerte={!!s.erreur}
            libelle={nomDeFichier(s.dossier)}
            titre={s.erreur ?? (i ? cheminCourt(s.dossier, i.dossierPerso) : s.dossier)}
            note={s.traites}
            onClick={ouvrir}
            actions={<BoutonIcone icone="stop" titre="Arrêter la surveillance" petite onClick={() => void arreterSurveillance()} />}
          />
        </ListeBarre>
      ) : (
        <Bouton variante="fantome" icone="dossier" large onClick={ouvrir} title="Surveiller un dossier (⇧⌘O)">
          Surveiller un dossier…
        </Bouton>
      )}
    </GroupeBarre>
  );
}

/** Dans l'en-tête quand la barre latérale est masquée : le dossier surveillé et son état (un clic ouvre le dialogue). */
export function PastilleSurveillance() {
  const s = useMagasin(surveillance);
  if (!s.active || !s.dossier) return null;
  return (
    <Bouton variante="fantome" petit onClick={ouvrir} title={s.erreur ?? "Dossier surveillé"}>
      <Point etat={s.erreur ? "attention" : "ok"} /> {nomDeFichier(s.dossier)}
    </Bouton>
  );
}
