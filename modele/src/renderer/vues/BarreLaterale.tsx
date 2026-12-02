import type { Prereglage } from "@commun/prereglage";
import { cheminCourt, nomDeFichier } from "@commun/format";
import { appeler } from "../api";
import { Bouton, BoutonIcone } from "../composants/Boutons";
import { cx } from "../composants/cx";
import { Icone } from "../composants/Icone";
import { ouvrirMenu, SEPARATEUR } from "../composants/menu";
import { choisirPrereglage, dupliquerPrereglage, infos, prereglages, supprimerPrereglage, surveillance, ui, usePrereglageActif } from "../etat/app";
import { useMagasin } from "../etat/magasin";

/** Barre latérale : préréglages (le mode actif), dossier surveillé, réglages. */
export function BarreLaterale(props: { onReglages: () => void; onSurveiller: () => void }) {
  const liste = useMagasin(prereglages);
  const actif = usePrereglageActif();
  const s = useMagasin(surveillance);
  const i = useMagasin(infos);

  const menuPrereglage = async (p: Prereglage) => {
    choisirPrereglage(p.id);
    const choix = await ouvrirMenu([
      { id: "dupliquer", libelle: "Dupliquer" },
      { id: "modifier", libelle: p.integre ? "Voir les paramètres" : "Modifier" },
      SEPARATEUR,
      { id: "surveiller", libelle: "Surveiller un dossier avec ce préréglage…" },
      SEPARATEUR,
      { id: "supprimer", libelle: "Supprimer", actif: !p.integre },
    ]);
    if (choix === "dupliquer") await dupliquerPrereglage(p.id);
    if (choix === "modifier") ui.ecrire((u) => ({ ...u, inspecteur: true }));
    if (choix === "surveiller") props.onSurveiller();
    if (choix === "supprimer") await supprimerPrereglage(p);
  };

  return (
    <aside className="barre">
      <div className="barre-tete glisser">
        <BoutonIcone icone="barre-laterale" titre="Masquer la barre latérale (⌃⌘S)" onClick={() => ui.ecrire((u) => ({ ...u, barre: false }))} />
      </div>
      <nav className="barre-corps">
        <div className="groupe">
          <div className="groupe-titre">
            <span>Préréglages</span>
            <BoutonIcone icone="plus" titre="Nouveau préréglage, copie de celui qui est choisi (⌘N)" petite onClick={() => void dupliquerPrereglage()} />
          </div>
          <ul className="liste" role="listbox" aria-label="Préréglages">
            {liste.map((p) => (
              <li
                key={p.id}
                role="option"
                aria-selected={p.id === actif?.id}
                className={cx(p.id === actif?.id && "actif")}
                title={p.integre ? `${p.description}\nPréréglage intégré (lecture seule)` : p.description}
                onClick={() => choisirPrereglage(p.id)}
                onDoubleClick={() => ui.ecrire((u) => ({ ...u, inspecteur: true }))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void menuPrereglage(p);
                }}
              >
                <Icone nom={p.integre ? "curseurs" : "fichier"} />
                <span className="nom">{p.nom}</span>
                <span className="actions">
                  <BoutonIcone
                    icone="points"
                    titre="Dupliquer, modifier, supprimer…"
                    petite
                    onClick={(e) => {
                      e.stopPropagation();
                      void menuPrereglage(p);
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
          {!liste.length && <div className="liste-vide">Aucun préréglage.</div>}
        </div>

        <div className="groupe">
          <div className="groupe-titre">
            <span>Dossier surveillé</span>
          </div>
          {s.active && s.dossier ? (
            <ul className="liste">
              <li
                className={cx(s.erreur && "alerte")}
                title={s.erreur ?? (i ? cheminCourt(s.dossier, i.dossierPerso) : s.dossier)}
                onClick={props.onSurveiller}
              >
                <Icone nom={s.erreur ? "attention" : "surveillance"} />
                <span className="nom">{nomDeFichier(s.dossier)}</span>
                <span className="actions">
                  <BoutonIcone
                    icone="stop"
                    titre="Arrêter la surveillance"
                    petite
                    onClick={(e) => {
                      e.stopPropagation();
                      void appeler("surveillance:arreter");
                    }}
                  />
                </span>
                <span className="note">{s.traites}</span>
              </li>
            </ul>
          ) : (
            <Bouton variante="fantome" icone="dossier" large onClick={props.onSurveiller} title="Surveiller un dossier (⇧⌘O)">
              Surveiller un dossier…
            </Bouton>
          )}
        </div>
      </nav>
      <div className="barre-pied">
        <Bouton variante="fantome" icone="reglages" large onClick={props.onReglages} raccourci="⌘,">
          Réglages
        </Bouton>
      </div>
    </aside>
  );
}
