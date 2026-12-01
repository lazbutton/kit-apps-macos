import { useEffect, useRef, useState } from "react";
import { validerPrereglage, type Prereglage } from "@commun/prereglage";
import { SCHEMA_PREREGLAGE } from "@commun/traitement";
import { appeler } from "../api";
import { Bouton } from "../composants/Boutons";
import { Champ, ChampTexte } from "../composants/Champs";
import { FormulaireSchema } from "../composants/FormulaireSchema";
import { Banniere, Vide } from "../composants/Vide";
import { choisirPrereglage, dupliquerPrereglage, usePrereglageActif } from "../etat/app";

/**
 * Éditeur du préréglage actif, construit depuis SCHEMA_PREREGLAGE. Un préréglage intégré est en lecture
 * seule (dupliquer pour modifier) ; un préréglage personnel s'enregistre tout seul après chaque changement.
 */
export function EditeurPrereglage() {
  const p = usePrereglageActif();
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

  if (!p || !brouillon) return <Vide icone="curseurs">Aucun préréglage.</Vide>;

  const changer = (suivant: Prereglage) => {
    sale.current = true;
    setBrouillon(suivant);
    const { erreurs: e } = validerPrereglage(suivant);
    setErreurs(e);
    clearTimeout(minuterie.current);
    if (!e.length) {
      minuterie.current = setTimeout(async () => {
        const r = await appeler("prereglages:enregistrer", suivant);
        sale.current = false;
        if (!r) setErreurs(["Enregistrement impossible : voir le message d'erreur."]);
      }, 400);
    }
  };
  const general = (
    <>
      <Champ libelle="Nom">
        <ChampTexte valeur={brouillon.nom} onChange={(nom) => changer({ ...brouillon, nom })} desactive={p.integre} max={40} />
      </Champ>
      <Champ libelle="Étiquette" aide="Ajoutée au nom des fichiers produits ({etiquette}).">
        <ChampTexte valeur={brouillon.etiquette} onChange={(etiquette) => changer({ ...brouillon, etiquette })} desactive={p.integre} mono max={16} />
      </Champ>
      <Champ libelle="Description" bloc>
        <ChampTexte valeur={brouillon.description} onChange={(description) => changer({ ...brouillon, description })} desactive={p.integre} long max={200} />
      </Champ>
    </>
  );

  return (
    <>
      {p.integre && (
        <Banniere
          icone="cadenas"
          texte="Préréglage intégré, en lecture seule : dupliquez-le pour le modifier."
          action={
            <Bouton petit onClick={() => void dupliquerPrereglage(p.id)}>
              Dupliquer
            </Bouton>
          }
        />
      )}
      {erreurs.length > 0 && <Banniere icone="erreur" erreur texte={erreurs.join("\n")} />}
      <FormulaireSchema
        cle="prereglage"
        mise="inspecteur"
        schema={SCHEMA_PREREGLAGE}
        valeur={brouillon as unknown as Record<string, unknown>}
        onChange={(v) => changer(v as unknown as Prereglage)}
        lectureSeule={p.integre}
        entete={general}
      />
      {!p.integre && (
        <div className="panneau-pied">
          <span className="aide mono">{p.id}</span>
          <Bouton
            petit
            variante="danger"
            icone="corbeille"
            onClick={async () => {
              if (await appeler("prereglages:supprimer", p.id)) choisirPrereglage("");
            }}
          >
            Supprimer le préréglage
          </Bouton>
        </div>
      )}
    </>
  );
}
