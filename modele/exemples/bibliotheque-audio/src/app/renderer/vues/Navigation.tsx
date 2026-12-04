/**
 * ⚠ PROPRE À L'APP — barre latérale : tous les sons, puis les dossiers suivis, chacun avec son nombre de
 * sons ; + pour suivre un dossier ; clic droit (ou …) sur un dossier : Finder, ne plus suivre.
 */
import { pluriel } from "@commun/format";
import type { DossierSuivi } from "@app/commun/types";
import { BoutonIcone } from "@interface/composants/Boutons";
import { BarreLaterale, ElementBarre, GroupeBarre, ListeBarre } from "@interface/composants/Disposition";
import { ouvrirMenu, SEPARATEUR } from "@interface/composants/menu";
import { useMagasin } from "@interface/etat/magasin";
import { bibliotheque, choisirVue, montrerDansFinder, nePlusSuivre, suivreDossier, vue } from "../etat";

async function menuDossier(d: DossierSuivi): Promise<void> {
  const choix = await ouvrirMenu([
    { id: "finder", libelle: "Afficher dans le Finder", actif: !d.erreur },
    SEPARATEUR,
    { id: "retirer", libelle: "Ne plus suivre ce dossier" },
  ]);
  if (choix === "finder") montrerDansFinder(d.chemin);
  else if (choix === "retirer") await nePlusSuivre(d.chemin);
}

export function Navigation() {
  const b = useMagasin(bibliotheque);
  const { v } = useMagasin(vue);
  return (
    <BarreLaterale>
      <GroupeBarre titre="Bibliothèque">
        <ListeBarre etiquette="Collections" choix>
          <ElementBarre icone="note" libelle="Tous les sons" actif={v.type === "tous"} note={b.sons.length} onClick={() => choisirVue({ type: "tous" })} />
        </ListeBarre>
      </GroupeBarre>
      <GroupeBarre titre="Dossiers" action={<BoutonIcone icone="plus" petite titre="Suivre un dossier (⇧⌘O)" onClick={() => void suivreDossier()} />}>
        <ListeBarre etiquette="Dossiers suivis" choix vide="Aucun dossier suivi.">
          {b.dossiers.map((d) => {
            const n = b.sons.filter((s) => s.racine === d.chemin).length;
            return (
              <ElementBarre
                key={d.chemin}
                icone={d.erreur ? "attention" : "dossier"}
                alerte={!!d.erreur}
                libelle={d.nom}
                titre={d.erreur ?? `${d.chemin} — ${pluriel(n, "son")}`}
                actif={v.type === "dossier" && v.chemin === d.chemin}
                note={d.erreur ? "—" : n}
                onClick={() => choisirVue({ type: "dossier", chemin: d.chemin })}
                onMenu={() => void menuDossier(d)}
                actions={<BoutonIcone icone="points" petite titre="Actions du dossier" onClick={() => void menuDossier(d)} />}
              />
            );
          })}
        </ListeBarre>
      </GroupeBarre>
    </BarreLaterale>
  );
}
