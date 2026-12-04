/**
 * Où vont les fichiers produits, dit en clair à trois endroits : l'en-tête (Destination), la fiche d'un
 * préréglage ou d'un élément (BlocDestination) et les réglages, sous la section de sortie (ApercuSortie,
 * recalculé à chaque frappe : le modèle de nom devient lisible). Tous lisent les réglages de la brique
 * (SECTION_SORTIE), placés par l'app dans son schéma.
 */
import { Bouton } from "@interface/composants/Boutons";
import { Champ } from "@interface/composants/Champs";
import { InfoEntete } from "@interface/composants/Disposition";
import { ListeInfos } from "@interface/composants/Fiche";
import { Section } from "@interface/composants/Section";
import { infos } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { exempleSortie, phraseDestination } from "../commun/nommage";
import { SECTION_SORTIE, type ReglagesSortie } from "../commun/reglages";

const LIBELLES_CONFLIT: Record<string, string> = Object.fromEntries(SECTION_SORTIE.champs.conflit.options.map((o) => [o.valeur, o.libelle]));

/** Dans l'en-tête : où vont les fichiers produits ; un clic ouvre les réglages pour le changer. */
export function Destination({ sortie, onClick }: { sortie: ReglagesSortie; onClick: () => void }) {
  const i = useMagasin(infos);
  return (
    <InfoEntete icone="dossier" onClick={onClick} titre={`Fichiers produits ${phraseDestination(sortie, i?.dossierPerso)}. Cliquer pour changer (Réglages).`}>
      Fichiers produits {phraseDestination(sortie, i?.dossierPerso, { courte: true })}
    </InfoEntete>
  );
}

/** Section d'une fiche : emplacement, exemple de nom (avec l'étiquette et le nom du préréglage), conflit. */
export function BlocDestination(props: { sortie: ReglagesSortie; etiquette: string; prereglage: string; onReglages: () => void }) {
  const i = useMagasin(infos);
  return (
    <Section cle="fiche.sorties" titre="Fichiers produits">
      <ListeInfos
        infos={[
          { libelle: "Emplacement", valeur: phraseDestination(props.sortie, i?.dossierPerso).replace(/^./, (c) => c.toUpperCase()) },
          { libelle: "Exemple de nom", valeur: exempleSortie(props.sortie, props.etiquette, props.prereglage), mono: true },
          { libelle: "Déjà existant", valeur: LIBELLES_CONFLIT[props.sortie.conflit] ?? props.sortie.conflit },
        ]}
      />
      <div className="section-pied">
        <Bouton petit variante="fantome" icone="reglages" onClick={props.onReglages}>
          Changer dans les réglages
        </Bouton>
      </div>
    </Section>
  );
}

/** Dans les réglages, après la section de sortie : un exemple concret de nom et d'emplacement. */
export function ApercuSortie(props: { sortie: ReglagesSortie; etiquette: string; prereglage: string }) {
  const i = useMagasin(infos);
  return (
    <Champ libelle="Exemple" large aide={`Pour Entretien.wav traité avec « ${props.prereglage} » : ${phraseDestination(props.sortie, i?.dossierPerso)}.`}>
      <div className="controle">
        <span className="mono selectionnable">{exempleSortie(props.sortie, props.etiquette, props.prereglage)}</span>
      </div>
    </Champ>
  );
}
