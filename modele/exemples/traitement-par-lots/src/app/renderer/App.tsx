/**
 * ⚠ PROPRE À L'APP — fenêtre de l'exemple : barre latérale (préréglages, dossier surveillé), centre (file
 * de travaux), inspecteur (rapport du fichier choisi, ou fiche du préréglage), dialogue de surveillance.
 */
import { DialogueSurveillance } from "@briques/surveillance/renderer/DialogueSurveillance";
import { dialogueSurveillance } from "@briques/surveillance/renderer/etat";
import { Disposition } from "@interface/composants/Disposition";
import { useMagasin } from "@interface/etat/magasin";
import { Centre } from "./vues/Centre";
import { Details } from "./vues/Details";
import { Navigation } from "./vues/Navigation";

export function App() {
  const surveillanceOuverte = useMagasin(dialogueSurveillance);
  return (
    <>
      <Disposition barre={<Navigation />} inspecteur={<Details />}>
        <Centre />
      </Disposition>
      {surveillanceOuverte && <DialogueSurveillance onFermer={() => dialogueSurveillance.ecrire(false)} />}
    </>
  );
}
