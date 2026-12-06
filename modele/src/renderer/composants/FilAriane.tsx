/**
 * Fil d'Ariane de l'en-tête (contexte de Principal) : où l'on est dans une hiérarchie (dossier › sous-dossier ›
 * document), chaque niveau cliquable pour y remonter ; le dernier, en fort, est la page courante
 * (aria-current="page"). Faute de place, les niveaux du milieu se replient dans un bouton « … » qui les
 * propose en menu natif (au clic comme au clavier) ; s'il ne suffit pas, le dernier se tronque. Tab passe
 * d'un niveau à l'autre ; VoiceOver annonce « Emplacement, navigation ».
 *
 *   <Principal contexte={<FilAriane segments={[{ libelle: "Bibliothèque", icone: "dossier" }, { libelle: "Musique" }, { libelle: "Abbey Road" }]} onAller={ouvrirNiveau} />}>
 *
 * Quels niveaux replier : ariane.ts.
 */
import { useLayoutEffect, useRef, useState } from "react";
import { typo } from "@commun/format";
import { segmentsAffiches, segmentsCaches } from "./ariane";
import { cx } from "./cx";
import { Icone, type NomIcone } from "./Icone";
import { ouvrirMenu, sousElement } from "./menu";

export interface SegmentAriane {
  libelle: string;
  /** Icône devant le libellé (la racine, d'ordinaire). */
  icone?: NomIcone;
  /** Infobulle (le chemin complet, par exemple). */
  titre?: string;
}

export function FilAriane(props: {
  segments: readonly SegmentAriane[];
  /** Remonter au niveau `index` (0 : la racine). Sans : le fil se lit seulement. */
  onAller?: (index: number) => void;
  /** Nom du fil pour VoiceOver (« Emplacement » par défaut). */
  etiquette?: string;
}) {
  const { segments, onAller } = props;
  const nav = useRef<HTMLElement>(null);
  const mesure = useRef<HTMLOListElement>(null);
  const [caches, setCaches] = useState<{ debut: number; fin: number } | null>(null);
  const cle = segments.map((s) => `${s.icone ?? ""}${s.libelle}`).join("\u0000");

  // mesure les segments sur une copie invisible et complète, puis replie ce qu'il faut (à chaque changement de taille)
  useLayoutEffect(() => {
    const boite = nav.current;
    const copie = mesure.current;
    if (!boite || !copie) return;
    const calculer = () => {
      const items = Array.from(copie.children) as HTMLElement[];
      const largeurs = items.slice(0, -1).map((li) => li.getBoundingClientRect().width);
      const plis = items[items.length - 1]?.getBoundingClientRect().width ?? 0;
      const suivant = segmentsCaches(largeurs, plis, boite.clientWidth);
      setCaches((avant) => (avant?.debut === suivant?.debut && avant?.fin === suivant?.fin ? avant : suivant));
    };
    calculer();
    // la place change (fenêtre, panneaux), ou la taille des segments (police chargée après coup)
    const observateur = new ResizeObserver(calculer);
    observateur.observe(boite);
    observateur.observe(copie);
    return () => observateur.disconnect();
  }, [cle]);

  const replies = caches ? segments.slice(caches.debut, caches.fin + 1) : [];
  const deplier = async (bouton: HTMLElement) => {
    if (!caches) return;
    const choix = await ouvrirMenu(
      replies.map((s, k) => ({ id: String(caches.debut + k), libelle: s.libelle, actif: !!onAller })),
      sousElement(bouton),
    );
    if (choix !== null) onAller?.(Number(choix));
  };

  const separateur = <Icone nom="chevron" className="fil-separateur" />;
  const contenu = (s: SegmentAriane) => (
    <>
      {s.icone && <Icone nom={s.icone} />}
      <span>{s.libelle}</span>
    </>
  );

  return (
    <nav ref={nav} className="fil-ariane" aria-label={props.etiquette ?? "Emplacement"}>
      <ol>
        {segmentsAffiches(segments.length, caches).map((i) => {
          if (i === "plis") {
            const liste = replies.map((s) => s.libelle).join(", ");
            return (
              <li key="plis">
                {separateur}
                <button
                  type="button"
                  className="fil-segment fil-plis"
                  aria-haspopup="menu"
                  aria-label={typo(`Niveaux masqués : ${liste}`)}
                  title={typo(replies.map((s) => s.libelle).join(" › "))}
                  onClick={(e) => void deplier(e.currentTarget)}
                >
                  <Icone nom="points" />
                </button>
              </li>
            );
          }
          const s = segments[i];
          const dernier = i === segments.length - 1;
          return (
            <li key={i} className={cx(dernier && "dernier")}>
              {i > 0 && separateur}
              {dernier ? (
                <span className="fil-segment courant" aria-current="page" title={s.titre}>
                  {contenu(s)}
                </span>
              ) : onAller ? (
                <button type="button" className="fil-segment" title={s.titre} onClick={() => onAller(i)}>
                  {contenu(s)}
                </button>
              ) : (
                <span className="fil-segment" title={s.titre}>
                  {contenu(s)}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {/* la copie complète qui sert aux mesures : invisible, hors du flux, ignorée par VoiceOver */}
      <ol ref={mesure} className="fil-mesure" aria-hidden="true">
        {segments.map((s, i) => (
          <li key={i}>
            {i > 0 && separateur}
            <span className={cx("fil-segment", i === segments.length - 1 && "courant")}>{contenu(s)}</span>
          </li>
        ))}
        <li>
          {separateur}
          <span className="fil-segment fil-plis">
            <Icone nom="points" />
          </span>
        </li>
      </ol>
    </nav>
  );
}
