/**
 * Fenêtre de l'app : barre latérale (préréglages, dossier surveillé), centre (file de travaux), inspecteur
 * (rapport, préréglage), dialogues et toasts. Point de départ à adapter : voir AGENTS.md.
 */
import { useEffect, useState } from "react";
import { texteBilan } from "@commun/rapport";
import { appeler, useEvenement } from "./api";
import { cx } from "./composants/cx";
import { Toasts } from "./composants/Toasts";
import {
  ajouterFichiers,
  basculerPause,
  brancher,
  charger,
  choisirEtAjouter,
  choisirFiltre,
  copierDiagnostic,
  dupliquerPrereglage,
  relancerEchecs,
  ui,
  vue,
  type Filtre,
} from "./etat/app";
import { useMagasin } from "./etat/magasin";
import { toast } from "./etat/toasts";
import { BarreLaterale } from "./vues/BarreLaterale";
import { Centre } from "./vues/Centre";
import { DialogueReglages } from "./vues/DialogueReglages";
import { DialogueSurveillance } from "./vues/DialogueSurveillance";
import { Inspecteur } from "./vues/Inspecteur";

export function App() {
  const { barre, inspecteur } = useMagasin(ui);
  const [dialogue, setDialogue] = useState<"reglages" | "surveillance" | null>(null);

  useEffect(() => {
    const debrancher = brancher();
    // Une fois l'état chargé, le principal peut envoyer les fichiers ouverts depuis le Finder ou le Dock.
    void charger().then(() => appeler("app:pret"));
    return debrancher;
  }, []);

  useEvenement("fichiers:ouverts", (chemins) => void ajouterFichiers(chemins));

  useEvenement("lot:termine", (bilan) => {
    if (bilan.total < 1) return;
    const type = bilan.erreur ? "erreur" : bilan.attention ? "attention" : "ok";
    toast(bilan.erreur || bilan.attention ? "Lot terminé, à vérifier" : "Lot terminé", type, { detail: texteBilan(bilan) });
  });

  useEvenement("menu", (action) => {
    if (action.startsWith("filtre:")) {
      vue.ecrire("travaux");
      choisirFiltre(action.slice(7) as Filtre);
      return;
    }
    switch (action) {
      case "reglages":
        setDialogue("reglages");
        break;
      case "surveiller":
        setDialogue("surveillance");
        break;
      case "ajouter":
        void choisirEtAjouter();
        break;
      case "nouveau-prereglage":
        void dupliquerPrereglage();
        break;
      case "pause":
        void basculerPause();
        break;
      case "relancer-echecs":
        void relancerEchecs();
        break;
      case "annuler-tout":
        void appeler("travaux:annulerTout");
        break;
      case "nettoyer":
        void appeler("travaux:nettoyer");
        break;
      case "barre-laterale":
        ui.ecrire((u) => ({ ...u, barre: !u.barre }));
        break;
      case "inspecteur":
        ui.ecrire((u) => ({ ...u, inspecteur: !u.inspecteur }));
        break;
      case "diagnostic":
        void copierDiagnostic();
        break;
      case "catalogue":
        vue.ecrire((v) => (v === "catalogue" ? "travaux" : "catalogue"));
        break;
    }
  });

  return (
    <div className={cx("app", !barre && "sans-barre")}>
      {barre ? <BarreLaterale onReglages={() => setDialogue("reglages")} onSurveiller={() => setDialogue("surveillance")} /> : <div />}
      <Centre />
      {inspecteur ? <Inspecteur /> : <div />}
      {dialogue === "reglages" && <DialogueReglages onFermer={() => setDialogue(null)} />}
      {dialogue === "surveillance" && <DialogueSurveillance onFermer={() => setDialogue(null)} />}
      <Toasts />
    </div>
  );
}
