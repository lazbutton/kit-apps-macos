import { useEffect, useRef, useState } from "react";
import { exempleSortie, phraseDestination } from "@commun/nommage";
import { validerPrereglage, type Prereglage } from "@commun/prereglage";
import { SCHEMA_REGLAGES } from "@commun/reglages";
import { SCHEMA_PREREGLAGE } from "@commun/traitement";
import { appeler } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ, ChampTexte } from "../composants/Champs";
import { FormulaireSchema } from "../composants/FormulaireSchema";
import { Etiquette } from "../composants/Indicateurs";
import { Section } from "../composants/Section";
import { Banniere, Vide } from "../composants/Vide";
import { dupliquerPrereglage, infos, reglages, supprimerPrereglage, usePrereglageActif } from "../etat/app";
import { useMagasin } from "../etat/magasin";

const LIBELLES_CONFLIT = Object.fromEntries(SCHEMA_REGLAGES.champs.sortie.champs.conflit.options.map((o) => [o.valeur, o.libelle]));

/**
 * Fiche du préréglage appliqué aux fichiers ajoutés (panneau de droite, sans fichier choisi) : ce qu'il
 * fait, où vont les fichiers produits (avec un exemple de nom), puis ses paramètres, construits depuis
 * SCHEMA_PREREGLAGE. Un préréglage intégré se lit seulement (dupliquer pour modifier) ; un préréglage
 * personnel s'enregistre tout seul après chaque changement.
 */
export function FichePrereglage({ onReglages }: { onReglages: () => void }) {
  const p = usePrereglageActif();
  const r = useMagasin(reglages);
  const i = useMagasin(infos);
  const [brouillon, setBrouillon] = useState<Prereglage | undefined>(p);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Modifications pas encore enregistrées : une mise à jour venue du principal ne doit pas les effacer. */
  const sale = useRef(false);

  // Un autre préréglage, ou une mise à jour venue du principal : on repart de sa version enregistrée.
  useEffect(() => {
    setBrouillon((b) => {
      if (sale.current && b?.id === p?.id) return b;
      sale.current = false;
      return p;
    });
    setErreurs([]);
  }, [p]);
  useEffect(() => () => clearTimeout(minuterie.current), []);

  if (!p || !brouillon) {
    return (
      <Vide icone="curseurs" titre="Aucun préréglage">
        Créez-en un avec le bouton + de la barre latérale.
      </Vide>
    );
  }

  const changer = (suivant: Prereglage) => {
    sale.current = true;
    setBrouillon(suivant);
    const { erreurs: e } = validerPrereglage(suivant);
    setErreurs(e);
    clearTimeout(minuterie.current);
    if (!e.length) {
      minuterie.current = setTimeout(async () => {
        const res = await appeler("prereglages:enregistrer", suivant);
        sale.current = false;
        if (!res) setErreurs(["Enregistrement impossible : voir le message d'erreur."]);
      }, 400);
    }
  };

  const general = !p.integre && (
    <>
      <Champ libelle="Nom">
        <ChampTexte valeur={brouillon.nom} onChange={(nom) => changer({ ...brouillon, nom })} max={40} />
      </Champ>
      <Champ libelle="Étiquette" aide="Ajoutée au nom des fichiers produits (jeton {etiquette}).">
        <ChampTexte valeur={brouillon.etiquette} onChange={(etiquette) => changer({ ...brouillon, etiquette })} mono max={16} />
      </Champ>
      <Champ libelle="Description" bloc>
        <ChampTexte valeur={brouillon.description} onChange={(description) => changer({ ...brouillon, description })} long max={200} />
      </Champ>
    </>
  );

  return (
    <>
      <div className="fiche-tete">
        <div className="fiche-titre">
          <h2 className="selectionnable">{brouillon.nom}</h2>
          {p.integre ? (
            <Etiquette titre="Fourni avec l'app : il se lit seulement, dupliquez-le pour le modifier">Intégré</Etiquette>
          ) : (
            <Etiquette variante="accent" titre="Créé par vous : modifiable, enregistré automatiquement">
              Personnel
            </Etiquette>
          )}
        </div>
        {brouillon.description && <p className="fiche-description">{brouillon.description}</p>}
        <div className="rapport-actions">
          <Bouton petit icone="copier" onClick={() => void dupliquerPrereglage(p.id)}>
            {p.integre ? "Dupliquer pour modifier" : "Dupliquer"}
          </Bouton>
          {!p.integre && (
            <Bouton petit variante="fantome" icone="corbeille" onClick={() => void supprimerPrereglage(p)}>
              Supprimer
            </Bouton>
          )}
        </div>
      </div>

      {r && (
        <Section cle="fiche.sorties" titre="Fichiers produits">
          <dl className="infos">
            <dt>Emplacement</dt>
            <dd>{phraseDestination(r.sortie, i?.dossierPerso).replace(/^./, (c) => c.toUpperCase())}</dd>
            <dt>Exemple de nom</dt>
            <dd className="mono selectionnable">{exempleSortie(r.sortie, brouillon.etiquette, brouillon.nom)}</dd>
            <dt>Déjà existant</dt>
            <dd>{LIBELLES_CONFLIT[r.sortie.conflit] ?? r.sortie.conflit}</dd>
          </dl>
          <div className="section-pied">
            <Bouton petit variante="fantome" icone="reglages" onClick={onReglages}>
              Changer dans les réglages
            </Bouton>
          </div>
        </Section>
      )}

      {erreurs.length > 0 && <Banniere icone="erreur" erreur texte={erreurs.join("\n")} />}
      <FormulaireSchema
        cle="prereglage"
        mise="inspecteur"
        schema={SCHEMA_PREREGLAGE}
        valeur={brouillon as unknown as Record<string, unknown>}
        onChange={(v) => changer(v as unknown as Prereglage)}
        lectureSeule={p.integre}
        entete={general || undefined}
      />
    </>
  );
}
