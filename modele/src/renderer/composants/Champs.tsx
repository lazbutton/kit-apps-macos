/**
 * Champs de formulaire : la ligne libellé / contrôle (`Champ`) et les contrôles du design system (texte,
 * nombre, choix, chemin, interrupteur). Dans un Champ, le contrôle est relié à son libellé, à son aide ou à
 * son erreur (liaisonChamp.ts) : rien à câbler, pas d'id à passer. Hors d'un Champ, donner `etiquette`.
 * Cases à cocher et boutons radio : Cases.tsx ; étiquettes : Etiquettes.tsx ; bouton à menu : BoutonMenu.tsx.
 */
import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { typo } from "@commun/format";
import { appeler } from "../api";
import { BoutonIcone, Bouton } from "./Boutons";
import { cx, pourcent } from "./cx";
import { ContexteChamp, estInvalide, useChampAutour, useLiaisonChamp } from "./liaisonChamp";
import { borner, echelle, lireNombre, texteSaisie, texteValeur, valeurApresTouche } from "./saisieNombre";
import { Segment } from "./Segment";

/**
 * Ligne libellé (118 px, 170 px avec `large`) / contrôle, avec l'aide ou l'erreur dessous. Le libellé vise le
 * contrôle qui en prend l'id ; l'aide ou l'erreur le décrivent ; une erreur le marque invalide (contour rouge,
 * aria-invalid). `pour` : id imposé, quand le contrôle est fait main et porte cet id lui-même.
 */
export function Champ(props: { libelle: string; aide?: ReactNode; erreur?: string; bloc?: boolean; large?: boolean; children: ReactNode; pour?: string }) {
  const base = useId();
  const aide = typeof props.aide === "string" ? typo(props.aide) : props.aide;
  const description = props.erreur ? typo(props.erreur) : aide;
  // contrôles qui demandent l'id, dans l'ordre : le premier le porte (jamais deux fois le même id)
  const [candidats, setCandidats] = useState<readonly string[]>([]);
  const declarer = useCallback((jeton: string) => {
    setCandidats((c) => [...c, jeton]);
    return () => setCandidats((c) => c.filter((x) => x !== jeton));
  }, []);
  const proprietaire = candidats[0];
  const id = props.pour ?? `${base}-controle`;
  const idDescription = description ? `${base}-description` : undefined;
  const ctx = useMemo(
    () => ({ id, idLibelle: `${base}-libelle`, idDescription, invalide: !!props.erreur, declarer, proprietaire }),
    [id, base, idDescription, props.erreur, declarer, proprietaire],
  );
  return (
    <ContexteChamp.Provider value={ctx}>
      <div className={cx("champ", props.bloc && "bloc", props.large && "large")}>
        <label id={ctx.idLibelle} htmlFor={props.pour ?? (proprietaire ? id : undefined)} title={props.libelle}>
          {props.libelle}
        </label>
        {props.children}
        {description && (
          <div id={idDescription} className={props.erreur ? "erreur-champ" : "aide"}>
            {description}
          </div>
        )}
      </div>
    </ContexteChamp.Provider>
  );
}

/** Saisie d'une ligne (ou de plusieurs avec `long`) ; `invalide` ou l'erreur du Champ : contour rouge. */
export function ChampTexte(props: {
  valeur: string;
  onChange: (v: string) => void;
  long?: boolean;
  mono?: boolean;
  placeholder?: string;
  desactive?: boolean;
  invalide?: boolean;
  id?: string;
  /** Nom accessible hors d'un Champ. */
  etiquette?: string;
  max?: number;
}) {
  const liaison = useLiaisonChamp("saisie", { id: props.id, etiquette: props.etiquette });
  const invalide = props.invalide || estInvalide(liaison);
  const commun = {
    ...liaison,
    "aria-invalid": invalide || undefined,
    className: cx("saisie", props.mono && "mono", invalide && "invalide"),
    value: props.valeur,
    placeholder: props.placeholder,
    disabled: props.desactive,
    maxLength: props.max,
    spellCheck: false,
  };
  return props.long ? (
    <textarea {...commun} rows={3} onChange={(e) => props.onChange(e.target.value)} />
  ) : (
    <input {...commun} type="text" onChange={(e) => props.onChange(e.target.value)} />
  );
}

/**
 * Interrupteur (role switch) : dans un Champ, nommé par son libellé et marqué invalide par son erreur (contour
 * rouge) ; `etiquette` lui donne un nom propre (« Activer : Passe-haut ») et le laisse au contrôle qu'il active :
 * l'erreur du champ concerne alors ce contrôle, pas l'interrupteur.
 */
export function Interrupteur(props: { valeur: boolean; onChange: (v: boolean) => void; desactive?: boolean; id?: string; etiquette?: string }) {
  const liaison = useLiaisonChamp("saisie", { id: props.id, etiquette: props.etiquette });
  return (
    <input
      {...liaison}
      aria-invalid={props.etiquette ? undefined : liaison["aria-invalid"]}
      type="checkbox"
      role="switch"
      className="interrupteur"
      checked={props.valeur}
      disabled={props.desactive}
      onChange={(e) => props.onChange(e.target.checked)}
    />
  );
}

/**
 * Nombre : curseur fin + valeur mono éditable + unité. Le curseur suit une échelle logarithmique si la plage
 * est large devant la valeur usuelle ; au clavier : ← → ↑ ↓ un pas (Maj : dix), Page↑ Page↓ un grand pas,
 * Début et Fin les bornes ; VoiceOver lit la valeur avec son unité (« −23 LUFS »). La valeur éditable : ↑ ↓
 * (Maj ×10), Entrée ou quitter la saisie valide (ramenée dans les bornes et au pas, le texte suit toujours la
 * valeur retenue), Échap rétablit ; vide ou illisible, la valeur précédente revient. Entrée rend le parent avant
 * que la touche ne remonte (flushSync) : un dialogue validé à l'Entrée (Dialogue.onValider) enregistre la valeur
 * tapée, comme un champ de macOS. Dans un Champ en erreur : contour rouge (aria-invalid). Logique : saisieNombre.ts.
 */
export function ChampNombre(props: {
  valeur: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  pas?: number;
  unite?: string;
  usuelle?: number;
  desactive?: boolean;
  id?: string;
  /** Nom accessible hors d'un Champ. */
  etiquette?: string;
}) {
  const { min, max, pas } = props;
  const plage = { min, max, pas };
  const e = useMemo(() => echelle(min, max, props.usuelle ?? min), [min, max, props.usuelle]);
  const idUnite = useId();
  const unite = props.unite ? idUnite : undefined;
  const saisie = useLiaisonChamp("saisie", { id: props.id, etiquette: props.etiquette, decritPar: unite });
  const curseur = useLiaisonChamp("groupe", { etiquette: props.etiquette, decritPar: unite });
  // texte en cours de saisie ; null : la valeur retenue est affichée (et suivie)
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const changer = (v: number) => {
    if (v !== props.valeur) props.onChange(v);
  };
  const valider = () => {
    if (brouillon === null) return;
    const lu = lireNombre(brouillon);
    if (lu !== null) changer(borner(lu, plage));
    setBrouillon(null);
  };
  const p = e.versPosition(props.valeur);
  return (
    <div className="controle nombre">
      <input
        type="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round(p * 1000)}
        style={{ "--p": pourcent(p) }}
        disabled={props.desactive}
        aria-label={curseur["aria-label"]}
        aria-labelledby={curseur["aria-labelledby"]}
        aria-describedby={curseur["aria-describedby"]}
        aria-invalid={curseur["aria-invalid"]}
        aria-valuetext={texteValeur(props.valeur, props.unite)}
        onChange={(ev) => changer(borner(e.versValeur(Number(ev.target.value) / 1000), plage))}
        onKeyDown={(ev) => {
          if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
          const v = valeurApresTouche(ev.key, props.valeur, plage, e, { maj: ev.shiftKey, curseur: true });
          if (v === null) return;
          ev.preventDefault();
          changer(v);
        }}
      />
      <input
        {...saisie}
        className="valeur mono"
        type="text"
        inputMode="decimal"
        spellCheck={false}
        value={brouillon ?? texteSaisie(props.valeur)}
        disabled={props.desactive}
        onChange={(ev) => setBrouillon(ev.target.value)}
        onBlur={valider}
        onKeyDown={(ev) => {
          if (ev.key === "Enter") {
            // la valeur retenue est rendue tout de suite : le Dialogue qui reçoit ensuite cette Entrée (onValider)
            // lit le nouvel état de son parent, pas l'ancien
            if (brouillon !== null) flushSync(valider);
            return;
          }
          if (ev.key === "Escape" && brouillon !== null) {
            ev.preventDefault();
            ev.stopPropagation();
            return setBrouillon(null);
          }
          if (ev.metaKey || ev.altKey || ev.ctrlKey) return;
          // ↑ ↓ partent du texte saisi s'il se lit, sinon de la valeur retenue
          const depart = (brouillon !== null ? lireNombre(brouillon) : null) ?? props.valeur;
          const v = valeurApresTouche(ev.key, depart, plage, e, { maj: ev.shiftKey });
          if (v === null) return;
          ev.preventDefault();
          setBrouillon(null);
          changer(v);
        }}
      />
      {props.unite && (
        <span id={unite} className="unite">
          {props.unite}
        </span>
      )}
    </div>
  );
}

/** Choix : segment pour 2 à 4 options courtes, sinon liste déroulante (select natif). */
export function ChampChoix<V extends string | number>(props: {
  options: readonly { valeur: V; libelle: string }[];
  valeur: V;
  onChange: (v: V) => void;
  segment?: boolean;
  desactive?: boolean;
  id?: string;
  /** Nom accessible hors d'un Champ (dans un Champ, son libellé le nomme). */
  etiquette?: string;
}) {
  if (props.segment) {
    return <Segment options={props.options} valeur={props.valeur} onChange={props.onChange} etiquette={props.etiquette} petit plein desactive={props.desactive} />;
  }
  return <ListeDeroulante {...props} />;
}

function ListeDeroulante<V extends string | number>(props: {
  options: readonly { valeur: V; libelle: string }[];
  valeur: V;
  onChange: (v: V) => void;
  desactive?: boolean;
  id?: string;
  etiquette?: string;
}) {
  // dans un Champ, c'est son libellé qui nomme la liste (l'étiquette ne sert qu'en dehors)
  const ctx = useChampAutour();
  const liaison = useLiaisonChamp("saisie", { id: props.id, etiquette: ctx ? undefined : props.etiquette });
  return (
    <select
      {...liaison}
      className={cx("saisie", estInvalide(liaison) && "invalide")}
      value={String(props.valeur)}
      disabled={props.desactive}
      onChange={(e) => {
        const o = props.options.find((x) => String(x.valeur) === e.target.value);
        if (o) props.onChange(o.valeur);
      }}
    >
      {props.options.map((o) => (
        <option key={String(o.valeur)} value={String(o.valeur)}>
          {o.libelle}
        </option>
      ))}
    </select>
  );
}

/** Chemin de fichier ou de dossier : valeur mono + effacer + Choisir… (dialogue natif). */
export function ChampChemin(props: {
  valeur: string;
  onChange: (v: string) => void;
  nature: "dossier" | "fichier";
  placeholder?: string;
  desactive?: boolean;
  id?: string;
  /** Nom accessible hors d'un Champ. */
  etiquette?: string;
}) {
  const liaison = useLiaisonChamp("saisie", { id: props.id, etiquette: props.etiquette });
  const ctx = useChampAutour();
  const idChoisir = useId();
  const choisir = async () => {
    const r = await appeler("dialogue:choisir", { nature: props.nature });
    if (r?.chemins[0]) props.onChange(r.chemins[0]);
  };
  return (
    <div className="chemin">
      <input
        {...liaison}
        className={cx("saisie mono", estInvalide(liaison) && "invalide")}
        type="text"
        value={props.valeur}
        placeholder={props.placeholder}
        disabled={props.desactive}
        spellCheck={false}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.valeur && !props.desactive && <BoutonIcone icone="fermer" titre="Effacer" onClick={() => props.onChange("")} />}
      {/* « Choisir… » dit aussi quoi : « Choisir… Dossier de sortie » */}
      <Bouton id={idChoisir} onClick={choisir} disabled={props.desactive} aria-labelledby={ctx ? `${idChoisir} ${ctx.idLibelle}` : undefined}>
        Choisir…
      </Bouton>
    </div>
  );
}

/** Identifiant stable pour relier un libellé à son contrôle fait main (`<Champ pour={id}>`). */
export const useIdChamp = (): string => useId();
