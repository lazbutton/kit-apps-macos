import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SchemaObjet } from "@commun/schema";
import { Bouton } from "@interface/composants/Boutons";
import { Champ, ChampTexte } from "@interface/composants/Champs";
import { EnTeteFiche } from "@interface/composants/Fiche";
import { FormulaireSchema } from "@interface/composants/FormulaireSchema";
import { Etiquette } from "@interface/composants/Indicateurs";
import { Banniere, Vide } from "@interface/composants/Vide";
import { toast } from "@interface/etat/toasts";
import { validerPrereglage, type Prereglage } from "../commun/prereglage";
import { creerEnregistrementDiffere } from "./enregistrementDiffere";
import { appelerPrereglages, dupliquerPrereglage, prereglages, supprimerPrereglage, surAvantCopie } from "./etat";

const existe = (id: string) => prereglages.lire().some((x) => x.id === id);

/**
 * Fiche d'un préréglage (inspecteur) : ce qu'il fait, puis ses paramètres, construits depuis le schéma de
 * l'app (SCHEMA_PREREGLAGE). Un préréglage intégré se lit seulement (dupliquer pour le modifier) ; un
 * préréglage personnel s'enregistre tout seul après chaque changement (pause de 400 ms), et tout de suite
 * quand on le quitte : autre préréglage affiché, fiche remplacée, copie, fenêtre fermée. `avant` : sections de l'app
 * placées avant les paramètres (où vont les fichiers produits…), qui peuvent dépendre du brouillon en cours.
 */
export function FichePrereglage(props: {
  prereglage: Prereglage | undefined;
  schema: SchemaObjet;
  avant?: (brouillon: Prereglage) => ReactNode;
}) {
  const p = props.prereglage;
  const [brouillon, setBrouillon] = useState<Prereglage | undefined>(p);
  const [erreurs, setErreurs] = useState<string[]>([]);
  /** Le préréglage affiché (sa dernière version reçue). */
  const affiche = useRef(p);
  /** Erreurs du brouillon : il ne part pas, et une mise à jour venue du principal ne doit pas l'effacer. */
  const invalide = useRef<string[]>([]);
  const [attente] = useState(() =>
    creerEnregistrementDiffere(async (v: Prereglage) => {
      if (!existe(v.id)) return; // supprimé entre-temps : ne pas le recréer
      const res = await appelerPrereglages("prereglages:enregistrer", v);
      if (!res && affiche.current?.id === v.id) setErreurs(["Enregistrement impossible : voir le message d'erreur."]);
    }, 400),
  );

  // Un autre préréglage, ou une mise à jour venue du principal : on repart de sa version enregistrée, sauf
  // si ce préréglage a des modifications pas encore enregistrées.
  useEffect(() => {
    const meme = affiche.current?.id === p?.id;
    affiche.current = p;
    if (meme && (invalide.current.length > 0 || attente.enCours())) return;
    invalide.current = [];
    setBrouillon(p);
    setErreurs([]);
  }, [p, attente]);

  // On quitte ce préréglage (un autre s'affiche, la fiche disparaît) : ce qui attend part tout de suite.
  useEffect(
    () => () => {
      attente.vider();
      const quitte = affiche.current;
      if (invalide.current.length && quitte && existe(quitte.id)) {
        toast(`Modifications de « ${quitte.nom} » non enregistrées : ${invalide.current.join(" ; ")}`, "attention");
      }
      invalide.current = [];
    },
    [p?.id, attente],
  );

  // Copie (d'où qu'elle vienne : fiche, barre latérale, ⌘N…), fenêtre fermée ou rechargée : la saisie en
  // cours d'un champ (un nombre se valide à la sortie du champ), puis l'envoi. Seul un champ perd le focus :
  // une liste ou un bouton le gardent.
  useEffect(() => {
    const partir = () => {
      const champ = document.activeElement;
      if (champ instanceof HTMLInputElement || champ instanceof HTMLTextAreaElement) champ.blur();
      attente.vider();
    };
    window.addEventListener("beforeunload", partir);
    const oublier = surAvantCopie(partir);
    return () => {
      window.removeEventListener("beforeunload", partir);
      oublier();
    };
  }, [attente]);

  if (!p || !brouillon) {
    return (
      <Vide icone="curseurs" titre="Aucun préréglage">
        Créez-en un avec le bouton + de la barre latérale.
      </Vide>
    );
  }

  const changer = (suivant: Prereglage) => {
    setBrouillon(suivant);
    const { erreurs: e } = validerPrereglage(suivant, props.schema);
    setErreurs(e);
    invalide.current = e;
    // une valeur invalide ne part pas ; la dernière valeur valide, elle, part toujours
    if (!e.length) attente.planifier(suivant);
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
              <Bouton
                petit
                variante="fantome"
                icone="corbeille"
                onClick={() => {
                  attente.annuler();
                  invalide.current = [];
                  void supprimerPrereglage(p);
                }}
              >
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
