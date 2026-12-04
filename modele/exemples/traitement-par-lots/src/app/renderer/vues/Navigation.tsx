import type { Prereglage } from "@briques/prereglages/commun/prereglage";
import { choisirPrereglage, dupliquerPrereglage, prereglages, supprimerPrereglage, usePrereglageActif } from "@briques/prereglages/renderer/etat";
import { GroupeSurveillance } from "@briques/surveillance/renderer/GroupeSurveillance";
import { BoutonIcone } from "@interface/composants/Boutons";
import { BarreLaterale, ElementBarre, GroupeBarre, ListeBarre } from "@interface/composants/Disposition";
import { ouvrirMenu, SEPARATEUR } from "@interface/composants/menu";
import { basculerInspecteur } from "@interface/etat/coeur";
import { useMagasin } from "@interface/etat/magasin";
import { ouvrirSurveillance } from "../etat";

/** Barre latérale : préréglages (le mode actif), dossier surveillé, réglages. */
export function Navigation() {
  const liste = useMagasin(prereglages);
  const actif = usePrereglageActif();

  const menu = async (p: Prereglage) => {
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
    if (choix === "modifier") basculerInspecteur(true);
    if (choix === "surveiller") ouvrirSurveillance();
    if (choix === "supprimer") await supprimerPrereglage(p);
  };

  return (
    <BarreLaterale>
      <GroupeBarre
        titre="Préréglages"
        action={<BoutonIcone icone="plus" titre="Nouveau préréglage, copie de celui qui est choisi (⌘N)" petite onClick={() => void dupliquerPrereglage()} />}
      >
        <ListeBarre etiquette="Préréglages" choix vide="Aucun préréglage.">
          {liste.map((p) => (
            <ElementBarre
              key={p.id}
              icone={p.integre ? "curseurs" : "fichier"}
              libelle={p.nom}
              actif={p.id === actif?.id}
              titre={p.integre ? `${p.description}\nPréréglage intégré (lecture seule)` : p.description}
              onClick={() => choisirPrereglage(p.id)}
              onDoubleClick={() => basculerInspecteur(true)}
              onMenu={() => void menu(p)}
              actions={<BoutonIcone icone="points" titre="Dupliquer, modifier, supprimer…" petite onClick={() => void menu(p)} />}
            />
          ))}
        </ListeBarre>
      </GroupeBarre>
      <GroupeSurveillance />
    </BarreLaterale>
  );
}
