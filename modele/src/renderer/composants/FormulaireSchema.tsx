/**
 * Formulaire construit depuis un schéma (src/commun/schema.ts) : un champ ajouté au schéma apparaît
 * tout seul, avec le bon contrôle, ses bornes, son unité et son aide.
 *  - mise "inspecteur" : sections repliables (éditeur de préréglage) ;
 *  - mise "dialogue" : sections titrées, libellés larges (réglages).
 * Les champs simples du premier niveau sont regroupés dans une première section (« Général »), avec
 * `entete` (ex. nom et étiquette d'un préréglage). Chaque contrôle est relié à son libellé, à son aide et à
 * son erreur par le Champ qui l'entoure. Les éléments d'une liste gardent leur état (groupe replié, saisie en
 * cours) quand on en retire un autre (clés stables, clesListe.ts) ; après un retrait, le focus passe au
 * bouton « Retirer » voisin, ou à « Ajouter ».
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { typo } from "@commun/format";
import { defautActif, valider, type Schema, type SchemaListe, type SchemaObjet } from "@commun/schema";
import { Bouton, BoutonIcone } from "./Boutons";
import { Champ, ChampChemin, ChampChoix, ChampNombre, ChampTexte, Interrupteur } from "./Champs";
import { reconcilierCles, type MemoCles } from "./clesListe";
import { GroupeChamps, Section } from "./Section";

type Objet = Record<string, unknown>;

/**
 * Où un outil externe a été trouvé (brique outils-externes) : affiché sous le champ de son chemin, celui
 * qui porte `binaire: "<nom>"` dans le schéma.
 */
export interface EtatOutil {
  nom: string;
  chemin: string | null;
  origine: "reglage" | "embarque" | "systeme" | null;
  erreur?: string;
}

interface Contexte {
  lectureSeule: boolean;
  mise: "inspecteur" | "dialogue";
  outils?: readonly EtatOutil[];
  cle: string;
}

const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const visibles = (s: SchemaObjet, valeur: Objet) => Object.entries(s.champs).filter(([, c]) => !c.visibleSi || c.visibleSi(valeur));
const estFeuille = (s: Schema) => s.type !== "objet" && s.type !== "liste";

export function FormulaireSchema(props: {
  schema: SchemaObjet;
  valeur: Objet;
  onChange: (valeur: Objet) => void;
  mise: "inspecteur" | "dialogue";
  /** Préfixe des sections mémorisées (ouverture). */
  cle: string;
  lectureSeule?: boolean;
  entete?: ReactNode;
  titreEntete?: string;
  outils?: readonly EtatOutil[];
  /** Contenu ajouté à la fin d'une section, par clé (ex. un aperçu qui suit les valeurs saisies). */
  apres?: Partial<Record<string, ReactNode>>;
}) {
  const ctx: Contexte = { lectureSeule: !!props.lectureSeule, mise: props.mise, outils: props.outils, cle: props.cle };
  const champs = visibles(props.schema, props.valeur);
  const feuilles = champs.filter(([, s]) => estFeuille(s));
  const blocs = champs.filter(([, s]) => !estFeuille(s));
  const changer = (cle: string, v: unknown) => props.onChange({ ...props.valeur, [cle]: v });

  return (
    <>
      {(props.entete || feuilles.length > 0) && (
        <Conteneur ctx={ctx} cle="general" titre={props.titreEntete ?? "Général"}>
          {props.entete}
          {feuilles.map(([cle, s]) => (
            <ChampSchema key={cle} schema={s} valeur={props.valeur[cle]} onChange={(v) => changer(cle, v)} ctx={ctx} />
          ))}
        </Conteneur>
      )}
      {blocs.map(([cle, s]) => (
        <Conteneur
          key={cle}
          ctx={ctx}
          cle={cle}
          titre={s.libelle}
          replie={s.type === "objet" && s.replie}
          compte={s.type === "liste" && Array.isArray(props.valeur[cle]) ? (props.valeur[cle] as unknown[]).length : undefined}
        >
          {s.type === "objet" ? (
            <Champs schema={s} valeur={props.valeur[cle]} onChange={(v) => changer(cle, v)} ctx={ctx} />
          ) : (
            <Liste schema={s as SchemaListe} valeur={props.valeur[cle]} onChange={(v) => changer(cle, v)} ctx={ctx} />
          )}
          {props.apres?.[cle]}
        </Conteneur>
      ))}
    </>
  );
}

function Conteneur(props: { ctx: Contexte; cle: string; titre: string; replie?: boolean; compte?: number; children: ReactNode }) {
  if (props.ctx.mise === "dialogue") {
    return (
      <section>
        <h3>{props.titre}</h3>
        {props.children}
      </section>
    );
  }
  return (
    <Section cle={`${props.ctx.cle}.${props.cle}`} titre={props.titre} ouverte={!props.replie} compte={props.compte}>
      {props.children}
    </Section>
  );
}

function Champs(props: { schema: SchemaObjet; valeur: unknown; onChange: (v: Objet) => void; ctx: Contexte }) {
  const valeur = estObjet(props.valeur) ? props.valeur : (defautActif(props.schema) as Objet);
  const changer = (cle: string, v: unknown) => props.onChange({ ...valeur, [cle]: v });
  return (
    <>
      {visibles(props.schema, valeur).map(([cle, s]) => {
        if (s.type === "objet") {
          return (
            <GroupeChamps key={cle} titre={s.libelle} ouvert={!s.replie}>
              <Champs schema={s} valeur={valeur[cle]} onChange={(v) => changer(cle, v)} ctx={props.ctx} />
            </GroupeChamps>
          );
        }
        if (s.type === "liste") return <Liste key={cle} schema={s} valeur={valeur[cle]} onChange={(v) => changer(cle, v)} ctx={props.ctx} />;
        return <ChampSchema key={cle} schema={s} valeur={valeur[cle]} onChange={(v) => changer(cle, v)} ctx={props.ctx} />;
      })}
    </>
  );
}

const VIDE: readonly unknown[] = [];

/** Clés React stables des éléments d'une liste (jamais l'index : un retrait donnerait l'état d'un élément au suivant). */
function useClesStables(elements: readonly unknown[]): readonly number[] {
  const [memo, setMemo] = useState<MemoCles>(() => ({ elements, cles: reconcilierCles(null, elements) }));
  if (memo.elements === elements) return memo.cles;
  const suivant = { elements, cles: reconcilierCles(memo, elements) };
  setMemo(suivant);
  return suivant.cles;
}

function Liste(props: { schema: SchemaListe; valeur: unknown; onChange: (v: unknown[]) => void; ctx: Contexte }) {
  const { schema: s, ctx } = props;
  const elements = Array.isArray(props.valeur) ? props.valeur : VIDE;
  const cles = useClesStables(elements);
  const min = s.min ?? 0;
  const max = s.max ?? Infinity;
  const boite = useRef<HTMLDivElement>(null);
  // après un retrait : le bouton « Retirer » qui a pris sa place (ou le précédent), sinon « Ajouter »
  const focusApres = useRef<number | null>(null);
  useLayoutEffect(() => {
    const i = focusApres.current;
    if (i === null || !boite.current) return;
    focusApres.current = null;
    const retirer = boite.current.querySelectorAll<HTMLButtonElement>(":scope > .groupe-champs > summary button");
    (retirer[Math.min(i, retirer.length - 1)] ?? boite.current.querySelector<HTMLButtonElement>(":scope > .ajouter"))?.focus();
  });
  const remplacer = (i: number, v: unknown) => props.onChange(elements.map((e, j) => (j === i ? v : e)));
  const retirer = (i: number) => {
    focusApres.current = i;
    props.onChange(elements.filter((_, j) => j !== i));
  };
  const ajouter = () => {
    const modele = elements.length ? structuredClone(elements[elements.length - 1]) : defautActif(s.element);
    props.onChange([...elements, valider(s.element, modele).valeur]);
  };
  return (
    <div ref={boite}>
      {elements.map((e, i) => (
        <GroupeChamps
          key={cles[i]}
          titre={s.titreElement ? s.titreElement(e, i) : `${s.element.libelle} ${i + 1}`}
          actions={
            !ctx.lectureSeule &&
            elements.length > min && <BoutonIcone icone="fermer" titre={typo(`Retirer : ${s.element.libelle.toLowerCase()} ${i + 1}`)} petite onClick={() => retirer(i)} />
          }
        >
          <Champs schema={s.element} valeur={e} onChange={(v) => remplacer(i, v)} ctx={ctx} />
        </GroupeChamps>
      ))}
      {!ctx.lectureSeule && elements.length < max && (
        <Bouton variante="fantome" petit icone="plus" className="ajouter" onClick={ajouter}>
          {s.libelleAjout ?? "Ajouter"}
        </Bouton>
      )}
    </div>
  );
}

const ORIGINES: Record<NonNullable<EtatOutil["origine"]>, string> = {
  reglage: "Chemin choisi",
  embarque: "Embarqué dans l'app",
  systeme: "Trouvé sur le système",
};

function ChampSchema(props: { schema: Schema; valeur: unknown; onChange: (v: unknown) => void; ctx: Contexte }) {
  const { schema: s, ctx } = props;
  const desactive = ctx.lectureSeule;
  const actif = props.valeur !== null && props.valeur !== undefined;
  let aide: ReactNode = s.aide;
  let erreur: string | undefined;
  let controle: ReactNode = null;

  switch (s.type) {
    case "texte": {
      const v = typeof props.valeur === "string" ? props.valeur : s.defaut;
      // un motif /g garde sa position d'un test à l'autre : on la remet à zéro
      if (s.motif) s.motif.lastIndex = 0;
      if (s.motif && !s.motif.test(v)) erreur = s.messageMotif ?? "Format invalide.";
      controle = (
        <ChampTexte valeur={v} onChange={props.onChange} long={s.long} mono={s.mono} max={s.max} placeholder={s.exemple} desactive={desactive} invalide={!!erreur} />
      );
      break;
    }
    case "nombre":
      controle = (
        <ChampNombre
          valeur={typeof props.valeur === "number" ? props.valeur : s.defaut}
          onChange={props.onChange}
          min={s.min}
          max={s.max}
          pas={s.pas}
          unite={s.unite}
          usuelle={s.defaut}
          desactive={desactive}
        />
      );
      break;
    case "booleen":
      controle = (
        <div className="controle">
          <Interrupteur valeur={props.valeur === true} onChange={props.onChange} desactive={desactive} />
        </div>
      );
      break;
    case "choix":
      controle = (
        <ChampChoix
          options={s.options}
          valeur={(props.valeur as string | number) ?? s.defaut}
          onChange={props.onChange}
          segment={s.affichage === "segment"}
          desactive={desactive}
        />
      );
      break;
    case "chemin": {
      const etat = s.binaire ? ctx.outils?.find((b) => b.nom === s.binaire) : undefined;
      if (etat?.chemin) aide = `${ORIGINES[etat.origine!]} : ${etat.chemin}`;
      else if (etat?.erreur) erreur = etat.erreur;
      controle = (
        <ChampChemin
          valeur={typeof props.valeur === "string" ? props.valeur : ""}
          onChange={props.onChange}
          nature={s.nature}
          placeholder={s.binaire ? "Détection automatique" : undefined}
          desactive={desactive}
        />
      );
      break;
    }
  }

  if (s.optionnel) {
    controle = (
      <div className="controle">
        <Interrupteur valeur={actif} onChange={(on) => props.onChange(on ? defautActif(s) : null)} desactive={desactive} etiquette={typo(`Activer : ${s.libelle}`)} />
        {actif && controle}
      </div>
    );
  }

  return (
    <Champ libelle={s.libelle} aide={aide} erreur={erreur} large={ctx.mise === "dialogue"} bloc={s.type === "texte" && s.long}>
      {controle}
    </Champ>
  );
}
