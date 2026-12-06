/**
 * Liaison entre un Champ (libellé, aide, erreur) et son contrôle, par contexte React : le contrôle reçoit
 * l'id que vise le libellé, ou s'y rattache par aria-labelledby s'il est composé (segment, groupe radio,
 * étiquettes) ; l'aide ou l'erreur le décrivent (aria-describedby) ; une erreur le marque aria-invalid.
 * Le libellé ne pose son `for` que si un contrôle a vraiment pris l'id (jamais vers un id absent) ; l'id
 * revient au premier contrôle qui le demande : les suivants (une valeur et son unité dans un même champ) se
 * nomment par aria-labelledby, jamais deux fois le même id.
 *
 * Un contrôle fait main dans un Champ : `const l = useLiaisonChamp("saisie"); <input {...l} … />`.
 */
import { createContext, useContext, useId, useLayoutEffect } from "react";

export interface ContexteChamp {
  /** Id que le libellé vise (`for`) : celui du contrôle étiquetable. */
  id: string;
  /** Id du libellé, pour aria-labelledby. */
  idLibelle: string;
  /** Id de l'aide ou de l'erreur affichée dessous, s'il y en a une. */
  idDescription?: string;
  /** Le champ montre une erreur. */
  invalide: boolean;
  /** Un contrôle (désigné par un jeton) demande l'id ; rend la fonction qui retire sa demande. */
  declarer: (jeton: string) => () => void;
  /** Jeton du contrôle qui porte l'id : le premier à l'avoir demandé, encore présent. */
  proprietaire?: string;
}

export const ContexteChamp = createContext<ContexteChamp | null>(null);

/** Attributs à poser sur le contrôle (ou sur le conteneur d'un contrôle composé). */
export interface Liaison {
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

export interface OptionsLiaison {
  /** Id imposé par l'appelant (il en répond) : le contrôle ne prend pas celui du champ. */
  id?: string;
  /** Nom accessible propre : hors d'un Champ, ou pour un contrôle qui ne porte pas le libellé du champ (« Activer : … »). */
  etiquette?: string;
  /** Le contrôle est déjà nommé par son propre libellé (case à cocher avec son texte) : il ne prend pas l'id du champ. */
  nomme?: boolean;
  /** Ids d'autres descriptions (unité, description d'une case), ajoutés à ceux du champ. */
  decritPar?: string;
}

/**
 * Attributs d'accessibilité d'un contrôle selon le Champ qui l'entoure.
 *  - "saisie" : élément étiquetable (input, select, textarea) ; le premier prend l'id du champ et le libellé le
 *    vise, un second dans le même champ est nommé par le libellé (aria-labelledby) ;
 *  - "groupe" : contrôle composé (radiogroup, group) ; nommé par le libellé du champ (aria-labelledby).
 * Sans Champ autour : `etiquette` en aria-label.
 */
export function useLiaisonChamp(nature: "saisie" | "groupe", options: OptionsLiaison = {}): Liaison {
  const ctx = useContext(ContexteChamp);
  const jeton = useId();
  const candidat = nature === "saisie" && !!ctx && options.id === undefined && !options.etiquette && !options.nomme;
  const declarer = ctx?.declarer;
  useLayoutEffect(() => (candidat && declarer ? declarer(jeton) : undefined), [candidat, declarer, jeton]);
  const prend = candidat && ctx!.proprietaire === jeton;

  const decrit = [options.decritPar, ctx?.idDescription].filter(Boolean).join(" ") || undefined;
  const liaison: Liaison = { id: prend ? ctx!.id : options.id, "aria-describedby": decrit };
  if (ctx?.invalide) liaison["aria-invalid"] = true;
  if (ctx && (nature === "groupe" || (candidat && !prend))) liaison["aria-labelledby"] = ctx.idLibelle;
  else if (options.etiquette) liaison["aria-label"] = options.etiquette;
  return liaison;
}

/** Le contrôle est marqué invalide (erreur du Champ) : il prend aussi la classe `invalide` (contour rouge). */
export const estInvalide = (l: Liaison): boolean => l["aria-invalid"] === true;

/** Le Champ autour, s'il y en a un (son état d'erreur, ses ids). */
export const useChampAutour = (): ContexteChamp | null => useContext(ContexteChamp);
