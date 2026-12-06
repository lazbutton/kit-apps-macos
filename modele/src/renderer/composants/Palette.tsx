/**
 * Palette de commandes (Présentation › Commandes…, ⌘K) : une fenêtre de recherche au-dessus de l'app, en
 * haut au centre, sur un voile léger. On tape quelques lettres (sans accents ni casse, dans le désordre des
 * mots : « afj » trouve « Afficher le journal »), ↑ ↓ pour choisir, Entrée pour exécuter, Échap (ou un clic
 * à côté) pour fermer. Sans recherche : les commandes récentes en tête, puis toutes, groupées par menu ;
 * chacune avec son raccourci (« ⇧⌘O »), pour l'apprendre. Le focus reste dans le champ (aria-activedescendant),
 * Tab n'en sort pas ; il est rendu à la fermeture.
 *
 * Racine pose celle du cœur : les entrées des menus (canal app:commandes) et celles de moduleApp.commandes.
 * Une autre palette (catalogue) : <Palette commandes={…} onFermer={…} memoire="catalogue.palette" />.
 * La recherche et le tri : commandes.ts.
 */
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { raccourciAria, symbolesRaccourci } from "@commun/raccourcis";
import { creerMagasinMemorise, useMagasin, type Magasin } from "../etat/magasin";
import { cx } from "./cx";
import { Icone } from "./Icone";
import { ajouterRecente, chercher, grouper, nettoyerRecentes, sansDoublons, type Commande } from "./commandes";
import { AideClavier } from "./Touche";

export type { Commande } from "./commandes";

// une mémoire des récentes par palette (celle de l'app, celle du catalogue…)
const memoires = new Map<string, Magasin<{ recentes: unknown }>>();
function memoireDe(cle: string): Magasin<{ recentes: unknown }> {
  let m = memoires.get(cle);
  if (!m) {
    m = creerMagasinMemorise<{ recentes: unknown }>(cle, { recentes: [] });
    memoires.set(cle, m);
  }
  return m;
}

/** Une ligne de la liste : la commande, ses caractères trouvés, et son groupe quand la liste n'est pas groupée. */
interface Ligne {
  commande: Commande;
  indices?: readonly number[];
  avecGroupe: boolean;
}

/** Le libellé, les caractères trouvés soulignés (<mark>). */
function Libelle({ texte, indices }: { texte: string; indices?: readonly number[] }) {
  if (!indices?.length) return <>{texte}</>;
  const marques = new Set(indices);
  const morceaux: { texte: string; marque: boolean }[] = [];
  let i = 0;
  for (const car of texte) {
    const marque = marques.has(i);
    const dernier = morceaux[morceaux.length - 1];
    if (dernier && dernier.marque === marque) dernier.texte += car;
    else morceaux.push({ texte: car, marque });
    i += car.length;
  }
  return (
    <>
      {morceaux.map((m, k) => (m.marque ? <mark key={k}>{m.texte}</mark> : <Fragment key={k}>{m.texte}</Fragment>))}
    </>
  );
}

export function Palette(props: {
  commandes: readonly Commande[];
  onFermer: () => void;
  /** Clé de la mémoire des commandes récentes (localStorage). */
  memoire?: string;
  /** Nom de la palette pour VoiceOver. */
  etiquette?: string;
}) {
  const memoire = memoireDe(props.memoire ?? "palette");
  const brutes = useMagasin(memoire).recentes;
  const recentes = useMemo(() => nettoyerRecentes(brutes), [brutes]);
  const [requete, setRequete] = useState("");
  const [actif, setActif] = useState(0);
  const prefixe = useId();
  const boite = useRef<HTMLDivElement>(null);
  const saisie = useRef<HTMLInputElement>(null);
  const fermer = useRef(props.onFermer);
  fermer.current = props.onFermer;

  const commandes = useMemo(() => sansDoublons(props.commandes), [props.commandes]);
  const sections = useMemo((): { titre?: string; lignes: Ligne[] }[] => {
    if (requete.trim()) return [{ lignes: chercher(commandes, requete, recentes).map((t) => ({ commande: t.commande, indices: t.indices, avecGroupe: true })) }];
    return grouper(commandes, recentes).map((g) => ({ titre: g.titre, lignes: g.commandes.map((c) => ({ commande: c, avecGroupe: false })) }));
  }, [commandes, requete, recentes]);
  const lignes = useMemo(() => sections.flatMap((s) => s.lignes), [sections]);
  const courant = Math.min(actif, lignes.length - 1);
  const idOption = (i: number) => `${prefixe}-option-${i}`;
  const idListe = `${prefixe}-liste`;

  // le champ prend le focus ; à la fermeture, le focus revient où il était (sauf s'il est allé ailleurs entre-temps)
  useEffect(() => {
    const precedent = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    saisie.current?.focus();
    const boiteActuelle = boite.current;
    return () => {
      const ici = document.activeElement;
      const libre = !ici || ici === document.body || !!boiteActuelle?.contains(ici);
      if (libre && precedent?.isConnected && precedent !== document.body) precedent.focus({ preventScroll: true });
    };
  }, []);

  // la commande choisie reste visible
  useEffect(() => {
    if (courant >= 0) document.getElementById(idOption(courant))?.scrollIntoView({ block: "nearest" });
    // idOption ne dépend que de prefixe
  }, [courant, prefixe]);

  const executer = (c: Commande) => {
    memoire.ecrire((m) => ({ ...m, recentes: ajouterRecente(nettoyerRecentes(m.recentes), c.id) }));
    fermer.current();
    // après la fermeture (focus rendu) : une commande qui déplace le focus (Rechercher…) le garde
    setTimeout(() => c.executer(), 0);
  };
  const deplacer = (pas: number, boucler: boolean) => {
    if (!lignes.length) return;
    const n = lignes.length;
    setActif(boucler ? (courant + pas + n) % n : Math.max(0, Math.min(n - 1, courant + pas)));
  };

  let rang = 0;
  return createPortal(
    <div className="voile-palette" onMouseDown={(e) => e.target === e.currentTarget && fermer.current()}>
      <div
        ref={boite}
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label={props.etiquette ?? "Commandes"}
        // un clic dans la palette (hors du champ) n'enlève pas le focus au champ
        onMouseDown={(e) => e.target !== saisie.current && e.preventDefault()}
        onBlur={(e) => {
          // le focus part ailleurs dans la fenêtre (un dialogue ouvert par un raccourci…) : la palette se retire
          if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) fermer.current();
        }}
      >
        <div className="palette-recherche">
          <Icone nom="loupe" />
          <input
            ref={saisie}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={idListe}
            aria-autocomplete="list"
            aria-activedescendant={courant >= 0 ? idOption(courant) : undefined}
            aria-label="Rechercher une commande"
            placeholder="Rechercher une commande…"
            autoComplete="off"
            spellCheck={false}
            value={requete}
            onChange={(e) => {
              setRequete(e.target.value);
              setActif(0);
            }}
            onKeyDown={(e) => {
              const prendre = () => {
                e.preventDefault();
                e.stopPropagation();
              };
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                prendre();
                deplacer(e.key === "ArrowDown" ? 1 : -1, true);
              } else if (e.key === "PageDown" || e.key === "PageUp") {
                prendre();
                deplacer(e.key === "PageDown" ? 8 : -8, false);
              } else if (e.key === "Enter") {
                prendre();
                const l = lignes[courant];
                if (l) executer(l.commande);
              } else if (e.key === "Escape") {
                prendre();
                fermer.current();
              } else if (e.key === "Tab") {
                // le champ est le seul élément qui prend le focus : Tab ne sort pas de la palette
                e.preventDefault();
              }
            }}
          />
        </div>
        {lignes.length ? (
          <div className="palette-liste" id={idListe} role="listbox" aria-label={props.etiquette ?? "Commandes"}>
            {sections.map((s, k) => {
              const idTitre = `${prefixe}-groupe-${k}`;
              const options = s.lignes.map((l) => {
                const i = rang++;
                const c = l.commande;
                return (
                  <div
                    key={c.id}
                    id={idOption(i)}
                    role="option"
                    aria-selected={i === courant}
                    aria-keyshortcuts={(c.raccourci && raccourciAria(c.raccourci)) || undefined}
                    className={cx("palette-option", "cliquable", i === courant && "active")}
                    onMouseMove={() => i !== courant && setActif(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => executer(c)}
                  >
                    <span className="palette-libelle">
                      <Libelle texte={c.libelle} indices={l.indices} />
                    </span>
                    {l.avecGroupe && <span className="palette-chemin">{c.groupe}</span>}
                    {c.raccourci && <kbd>{symbolesRaccourci(c.raccourci)}</kbd>}
                  </div>
                );
              });
              return s.titre ? (
                <div key={s.titre} role="group" aria-labelledby={idTitre} className="palette-groupe">
                  <div role="presentation" id={idTitre} className="palette-titre">
                    {s.titre}
                  </div>
                  {options}
                </div>
              ) : (
                <Fragment key="resultats">{options}</Fragment>
              );
            })}
          </div>
        ) : (
          <div className="palette-vide" id={idListe} role="status">
            {requete.trim() ? <>Aucune commande ne correspond à «&nbsp;{requete.trim()}&nbsp;».</> : "Aucune commande."}
          </div>
        )}
        <div className="palette-pied">
          <AideClavier
            aides={[
              { touches: ["↑", "↓"], libelle: "choisir" },
              { touches: ["↩"], libelle: "exécuter" },
              { touches: ["Échap"], libelle: "fermer" },
            ]}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
