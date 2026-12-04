import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SchemaObjet } from "@commun/schema";
import { Bouton } from "@interface/composants/Boutons";
import { Champ, ChampTexte } from "@interface/composants/Champs";
import { EnTeteFiche } from "@interface/composants/Fiche";
import { FormulaireSchema } from "@interface/composants/FormulaireSchema";
import { Etiquette } from "@interface/composants/Indicateurs";
import { Banniere, Vide } from "@interface/composants/Vide";
import { validerPrereglage, type Prereglage } from "../commun/prereglage";
import { appelerPrereglages, dupliquerPrereglage, supprimerPrereglage } from "./etat";

/**
 * Fiche d'un préréglage (inspecteur) : ce qu'il fait, puis ses paramètres, construits depuis le schéma de
 * l'app (SCHEMA_PREREGLAGE). Un préréglage intégré se lit seulement (dupliquer pour le modifier) ; un
 * préréglage personnel s'enregistre tout seul après chaque changement. `avant` : sections de l'app placées
 * avant les paramètres (où vont les fichiers produits…), qui peuvent dépendre du brouillon en cours.
 */
export function FichePrereglage(props: {
  prereglage: Prereglage | undefined;
  schema: SchemaObjet;
  avant?: (brouillon: Prereglage) => ReactNode;
}) {
  const p = props.prereglage;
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
    const { erreurs: e } = validerPrereglage(suivant, props.schema);
    setErreurs(e);
    clearTimeout(minuterie.current);
    if (!e.length) {
      minuterie.current = setTimeout(async () => {
        const res = await appelerPrereglages("prereglages:enregistrer", suivant);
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
      <EnTeteFiche
        titre={brouillon.nom}
        etiquettes={
          p.integre ? (
            <Etiquette titre="Fourni avec l'app : il se lit seulement, dupliquez-le pour le modifier">Intégré</Etiquette>
          ) : (
            <Etiquette variante="accent" titre="Créé par vous : modifiable, enregistré automatiquement">
              Personnel
            </Etiquette>
          )
        }
        description={brouillon.description || undefined}
        actions={
          <>
            <Bouton petit icone="copier" onClick={() => void dupliquerPrereglage(p.id)}>
              {p.integre ? "Dupliquer pour modifier" : "Dupliquer"}
            </Bouton>
            {!p.integre && (
              <Bouton petit variante="fantome" icone="corbeille" onClick={() => void supprimerPrereglage(p)}>
                Supprimer
              </Bouton>
            )}
          </>
        }
      />
      {props.avant?.(brouillon)}
      {erreurs.length > 0 && <Banniere icone="erreur" erreur texte={erreurs.join("\n")} />}
      <FormulaireSchema
        cle="prereglage"
        mise="inspecteur"
        schema={props.schema}
        valeur={brouillon as unknown as Record<string, unknown>}
        onChange={(v) => changer(v as unknown as Prereglage)}
        lectureSeule={p.integre}
        entete={general || undefined}
      />
    </>
  );
}
