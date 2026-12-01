/** Champs de formulaire : ligne libellé / contrôle et contrôles du design system. */
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { typo } from "@commun/format";
import { appeler } from "../api";
import { BoutonIcone, Bouton } from "./Boutons";
import { cx, pourcent } from "./cx";
import { Segment } from "./Segment";

/** Ligne libellé (118 px, 170 px avec `large`) / contrôle, avec aide ou erreur dessous. */
export function Champ(props: { libelle: string; aide?: ReactNode; erreur?: string; bloc?: boolean; large?: boolean; children: ReactNode; pour?: string }) {
  const aide = typeof props.aide === "string" ? typo(props.aide) : props.aide;
  return (
    <div className={cx("champ", props.bloc && "bloc", props.large && "large")}>
      <label htmlFor={props.pour} title={props.libelle}>
        {props.libelle}
      </label>
      {props.children}
      {props.erreur ? <div className="erreur-champ">{typo(props.erreur)}</div> : aide ? <div className="aide">{aide}</div> : null}
    </div>
  );
}

export function ChampTexte(props: {
  valeur: string;
  onChange: (v: string) => void;
  long?: boolean;
  mono?: boolean;
  placeholder?: string;
  desactive?: boolean;
  invalide?: boolean;
  id?: string;
  max?: number;
}) {
  const commun = {
    id: props.id,
    className: cx("saisie", props.mono && "mono", props.invalide && "invalide"),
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

export const Interrupteur = (props: { valeur: boolean; onChange: (v: boolean) => void; desactive?: boolean; id?: string; etiquette?: string }) => (
  <input
    id={props.id}
    type="checkbox"
    role="switch"
    className="interrupteur"
    aria-label={props.etiquette}
    checked={props.valeur}
    disabled={props.desactive}
    onChange={(e) => props.onChange(e.target.checked)}
  />
);

/** Échelle du curseur : logarithmique ou cubique quand la plage est très large devant la valeur usuelle. */
function echelle(min: number, max: number, usuelle: number) {
  const large = max - min > 20 && (max - min) / Math.max(usuelle - min, (max - min) / 1000) > 12;
  if (large && min > 0) return { versV: (p: number) => min * Math.pow(max / min, p), versP: (v: number) => Math.log(v / min) / Math.log(max / min) };
  if (large) return { versV: (p: number) => min + (max - min) * p ** 3, versP: (v: number) => Math.cbrt((v - min) / (max - min)) };
  return { versV: (p: number) => min + (max - min) * p, versP: (v: number) => (v - min) / (max - min) };
}

function arrondir(v: number, pas?: number): number {
  if (pas) return Math.round(Math.round(v / pas) * pas * 1e6) / 1e6;
  const d = Math.abs(v) < 10 ? 100 : 10;
  return Math.round(v * d) / d;
}

/** Curseur fin + valeur mono éditable (↑↓, Maj ×10) + unité. */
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
}) {
  const { min, max, pas } = props;
  const e = useMemo(() => echelle(min, max, props.usuelle ?? min), [min, max, props.usuelle]);
  const [texte, setTexte] = useState(String(props.valeur));
  useEffect(() => setTexte(String(props.valeur)), [props.valeur]);
  const borner = (v: number) => arrondir(Math.min(max, Math.max(min, v)), pas);
  const p = Math.min(1, Math.max(0, e.versP(props.valeur)));
  const valider = () => {
    const v = Number(texte.replace(",", "."));
    if (Number.isFinite(v)) props.onChange(borner(v));
    else setTexte(String(props.valeur));
  };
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
        aria-label="Curseur"
        onChange={(ev) => props.onChange(borner(e.versV(Number(ev.target.value) / 1000)))}
      />
      <input
        id={props.id}
        className="valeur mono"
        type="text"
        inputMode="decimal"
        value={texte}
        disabled={props.desactive}
        onChange={(ev) => setTexte(ev.target.value)}
        onBlur={valider}
        onKeyDown={(ev) => {
          if (ev.key === "Enter") valider();
          if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
          ev.preventDefault();
          const unite = pas ?? (Math.abs(props.valeur) >= 10 ? 1 : 0.1);
          props.onChange(borner(props.valeur + (ev.key === "ArrowUp" ? unite : -unite) * (ev.shiftKey ? 10 : 1)));
        }}
      />
      {props.unite && <span className="unite">{props.unite}</span>}
    </div>
  );
}

/** Choix : segment pour 2 à 4 options courtes, sinon liste déroulante. */
export function ChampChoix<V extends string | number>(props: {
  options: readonly { valeur: V; libelle: string }[];
  valeur: V;
  onChange: (v: V) => void;
  segment?: boolean;
  desactive?: boolean;
  id?: string;
  etiquette: string;
}) {
  if (props.segment) {
    return <Segment options={props.options} valeur={props.valeur} onChange={props.onChange} etiquette={props.etiquette} petit plein desactive={props.desactive} />;
  }
  return (
    <select
      id={props.id}
      className="saisie"
      value={String(props.valeur)}
      disabled={props.desactive}
      onChange={(e) => props.onChange(props.options.find((o) => String(o.valeur) === e.target.value)!.valeur)}
    >
      {props.options.map((o) => (
        <option key={String(o.valeur)} value={String(o.valeur)}>
          {o.libelle}
        </option>
      ))}
    </select>
  );
}

/** Chemin de fichier ou de dossier : valeur mono + Choisir… (+ effacer). */
export function ChampChemin(props: {
  valeur: string;
  onChange: (v: string) => void;
  nature: "dossier" | "fichier";
  placeholder?: string;
  desactive?: boolean;
  id?: string;
}) {
  const choisir = async () => {
    const r = await appeler("dialogue:choisir", { nature: props.nature });
    if (r?.chemins[0]) props.onChange(r.chemins[0]);
  };
  return (
    <div className="chemin">
      <input
        id={props.id}
        className="saisie mono"
        type="text"
        value={props.valeur}
        placeholder={props.placeholder}
        disabled={props.desactive}
        spellCheck={false}
        onChange={(e) => props.onChange(e.target.value)}
      />
      {props.valeur && !props.desactive && <BoutonIcone icone="fermer" titre="Effacer" onClick={() => props.onChange("")} />}
      <Bouton onClick={choisir} disabled={props.desactive}>
        Choisir…
      </Bouton>
    </div>
  );
}

/** Identifiant stable pour relier un libellé à son contrôle. */
export const useIdChamp = (): string => useId();
