import { memo } from "react";
import { pluriel, pourcentage, taille } from "@commun/format";
import { BoutonIcone } from "@interface/composants/Boutons";
import { cx } from "@interface/composants/cx";
import { NomFichier } from "@interface/composants/NomFichier";
import { estActif, estFini, LIBELLES_ETATS, type Controle, type Travail } from "../commun/types";
import { annuler, apercu, menuTravail, montrer, relancer, retirer } from "./actions";
import { BadgeTravail, VARIANTE_ETAT } from "./BadgeTravail";
import { enAttenteDeTentative } from "./etat";
import "./file-de-travaux.css";

/** État en un mot, à droite : « 42 % », « Prêt », « À vérifier »… */
function libelleEtat(t: Travail): string {
  if (enAttenteDeTentative(t)) return "Nouvel essai";
  if (t.etat === "traitement" && t.progression !== null) return pourcentage(t.progression);
  return estActif(t.etat) ? `${LIBELLES_ETATS[t.etat]}…` : LIBELLES_ETATS[t.etat];
}

const phraseControle = (c: Controle) => [`${c.libelle}${c.mesure ? ` : ${c.mesure}` : ""}`, c.detail].filter(Boolean).join(" — ");

/**
 * Deuxième ligne : ce qu'il faut savoir, en clair. Pendant le traitement, l'étape ; ensuite le résultat,
 * la raison d'un « à vérifier » (le premier contrôle concerné) ou le message d'erreur.
 */
function detail(t: Travail): { texte: string; ton?: "raison" | "erreur" | "mesure" } {
  const meta = [taille(t.taille), ...t.infos.filter((i) => i.ligne).map((i) => i.valeur)].join(" · ");
  if (enAttenteDeTentative(t)) return { texte: `${t.erreur?.split("\n")[0] ?? "Erreur passagère"} Nouvel essai dans un instant.`, ton: "raison" };
  switch (t.etat) {
    case "attente":
      return { texte: t.reprise ? `${meta} · repris après une interruption` : meta };
    case "analyse":
    case "traitement":
    case "verification":
      return { texte: [t.etape ?? LIBELLES_ETATS[t.etat], meta].join(" · ") };
    case "ok":
      return t.resume ? { texte: t.resume, ton: "mesure" } : { texte: `${pluriel(t.sorties.length, "fichier produit", "fichiers produits")} · ${meta}` };
    case "attention": {
      const c = t.controles.find((x) => x.niveau === "attention");
      return { texte: c ? phraseControle(c) : (t.resume ?? meta), ton: "raison" };
    }
    case "erreur":
      return { texte: t.erreur?.split("\n")[0] ?? "Erreur inconnue.", ton: "erreur" };
    default:
      return { texte: meta };
  }
}

/**
 * Une ligne de la file (un `option` du listbox de ListeTravaux) : badge d'état (anneau de progression),
 * nom, état en un mot ; dessous, l'étape ou le résultat expliqué. Actions au survol (hors de la tabulation :
 * au clavier, Espace, Entrée, ⌫ sur la liste). `position` : décalage dans la liste virtuelle (absent dans
 * le catalogue) ; `index` et `nombre` : sa place dans la file, lue par VoiceOver (aria-posinset /
 * aria-setsize, la liste étant virtuelle) ; `avecPrereglage` : la file mêle plusieurs préréglages, on nomme
 * celui de chaque fichier.
 */
export const LigneTravail = memo(function LigneTravail(props: {
  travail: Travail;
  choisi: boolean;
  onChoisir: (id: string) => void;
  position?: number;
  index?: number;
  nombre?: number;
  avecPrereglage?: boolean;
}) {
  const t = props.travail;
  const nouvelEssai = enAttenteDeTentative(t);
  const variante = nouvelEssai ? "attention" : VARIANTE_ETAT[t.etat];
  const d = detail(t);
  const fini = estFini(t.etat);
  return (
    <li
      id={`travail-${t.id}`}
      className={cx("travail", props.choisi && "choisi")}
      role="option"
      aria-selected={props.choisi}
      aria-setsize={props.nombre}
      aria-posinset={props.index === undefined ? undefined : props.index + 1}
      data-index={props.index}
      style={props.position === undefined ? undefined : { "--y": `${props.position}px` }}
      onClick={() => props.onChoisir(t.id)}
      onDoubleClick={() => fini && t.sorties.length > 0 && void montrer(t)}
      onContextMenu={(e) => {
        e.preventDefault();
        props.onChoisir(t.id);
        void menuTravail(t);
      }}
    >
      <BadgeTravail etat={t.etat} progression={t.etat === "traitement" ? t.progression : null} nouvelEssai={nouvelEssai} />
      <div className="travail-corps">
        <div className="travail-haut">
          <NomFichier nom={t.nom} className="travail-nom" />
          <span
            className={cx("travail-etat", estActif(t.etat) ? "actif" : variante !== "neutre" && variante, t.etat === "traitement" && t.progression !== null && "pourcent")}
            title={t.codeErreur ?? undefined}
          >
            {libelleEtat(t)}
          </span>
        </div>
        <div className="travail-bas">
          <span className={cx("travail-detail", d.ton)} title={d.texte}>
            {d.texte}
          </span>
          {props.avecPrereglage && <span className="travail-prereglage">{t.prereglageNom}</span>}
        </div>
      </div>
      <span className="travail-actions">
        {fini && t.sorties.length > 0 && (
          <>
            <BoutonIcone icone="oeil" titre="Coup d'œil (Espace)" petite onClick={(e) => (e.stopPropagation(), void apercu(t))} />
            <BoutonIcone icone="montrer" titre="Afficher dans le Finder (Entrée)" petite onClick={(e) => (e.stopPropagation(), void montrer(t))} />
          </>
        )}
        {(t.etat === "erreur" || t.etat === "annule") && (
          <BoutonIcone icone="relancer" titre="Relancer" petite onClick={(e) => (e.stopPropagation(), void relancer(t))} />
        )}
        {fini ? (
          <BoutonIcone icone="fermer" titre="Retirer de la liste (⌫)" petite onClick={(e) => (e.stopPropagation(), void retirer(t))} />
        ) : (
          <BoutonIcone icone="stop" titre="Annuler le traitement (⌫)" petite onClick={(e) => (e.stopPropagation(), void annuler(t))} />
        )}
      </span>
    </li>
  );
});
