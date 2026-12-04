import { Selecteur } from "@interface/composants/Disposition";
import { ouvrirMenu, SEPARATEUR } from "@interface/composants/menu";
import { useMagasin } from "@interface/etat/magasin";
import { choisirPrereglage, dupliquerPrereglage, prereglages, usePrereglageActif } from "./etat";

/** Le préréglage actif, dans l'en-tête ; la liste s'ouvre aussi quand la barre latérale est masquée. */
export function SelecteurPrereglage({ titre = "Préréglage appliqué aux éléments que vous ajoutez" }: { titre?: string }) {
  const liste = useMagasin(prereglages);
  const p = usePrereglageActif();
  const ouvrir = async () => {
    const choix = await ouvrirMenu([
      ...liste.map((x) => ({ id: x.id, libelle: x.nom, coche: x.id === p?.id })),
      SEPARATEUR,
      { id: "::nouveau", libelle: "Nouveau préréglage (copie de l'actif)" },
    ]);
    if (choix === "::nouveau") await dupliquerPrereglage();
    else if (choix) choisirPrereglage(choix);
  };
  return <Selecteur icone="curseurs" libelle={p?.nom ?? "Aucun préréglage"} titre={titre} onClick={() => void ouvrir()} />;
}
