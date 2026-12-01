import { Onglets } from "../composants/Segment";
import { Vide } from "../composants/Vide";
import { selection, travaux, ui } from "../etat/app";
import { useMagasin } from "../etat/magasin";
import { EditeurPrereglage } from "./EditeurPrereglage";
import { Rapport } from "./Rapport";

/** Inspecteur : rapport du travail choisi, ou paramètres du préréglage actif. */
export function Inspecteur() {
  const { onglet } = useMagasin(ui);
  const id = useMagasin(selection);
  const travail = useMagasin(travaux).find((t) => t.id === id);
  return (
    <aside className="inspecteur">
      <header className="entete glisser">
        <Onglets
          etiquette="Inspecteur"
          valeur={onglet}
          onChange={(o) => ui.ecrire((u) => ({ ...u, onglet: o }))}
          options={[
            { valeur: "rapport", libelle: "Rapport" },
            { valeur: "prereglage", libelle: "Préréglage" },
          ]}
        />
      </header>
      <div className="panneau">
        {onglet === "prereglage" ? (
          <EditeurPrereglage />
        ) : travail ? (
          <Rapport travail={travail} />
        ) : (
          <Vide icone="fichier">Choisissez un fichier dans la file pour voir son rapport.</Vide>
        )}
      </div>
    </aside>
  );
}
