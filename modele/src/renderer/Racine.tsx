/**
 * Racine de l'interface (cœur) : charge l'état du cœur et celui de l'app, s'abonne aux événements, traite
 * les actions de menu du cœur (réglages, catalogue, diagnostic, panneaux) et passe les autres à l'app ;
 * affiche l'app (ou le catalogue des composants), le dialogue des réglages et les toasts. Une exception de
 * rendu dans l'app, le catalogue ou les réglages affiche l'écran d'erreur (LimiteErreur) : les toasts et
 * les menus restent en service, et basculer vers le catalogue (ou en revenir) réessaie.
 */
import { lazy, Suspense, useEffect } from "react";
import { moduleApp } from "@app/renderer";
import { appeler, useEvenement } from "./api";
import { LimiteErreur } from "./composants/LimiteErreur";
import { Toasts } from "./composants/Toasts";
import { basculerBarre, basculerInspecteur, brancherCoeur, chargerCoeur, copierDiagnostic, dialogueReglages, vue } from "./etat/coeur";
import { useMagasin } from "./etat/magasin";
import { DialogueReglages } from "./vues/DialogueReglages";

// Le catalogue n'est chargé que lorsqu'on l'ouvre.
const Catalogue = lazy(() => import("./vues/Catalogue").then((m) => ({ default: m.Catalogue })));

export function Racine() {
  const v = useMagasin(vue);
  const reglagesOuverts = useMagasin(dialogueReglages);

  useEffect(() => {
    const arrets = [brancherCoeur(), moduleApp.brancher?.()];
    // Une fois l'état chargé, le principal peut envoyer les fichiers ouverts depuis le Finder ou le Dock.
    void Promise.all([chargerCoeur(), moduleApp.charger?.()]).then(() => appeler("app:pret"));
    return () => arrets.forEach((arreter) => arreter?.());
  }, []);

  useEvenement("fichiers:ouverts", (chemins) => moduleApp.surFichiersOuverts?.(chemins));

  useEvenement("menu", (action) => {
    switch (action) {
      case "reglages":
        dialogueReglages.ecrire(true);
        break;
      case "catalogue":
        vue.ecrire((x) => (x === "catalogue" ? "app" : "catalogue"));
        break;
      case "diagnostic":
        void copierDiagnostic();
        break;
      case "barre-laterale":
        basculerBarre();
        break;
      case "inspecteur":
        basculerInspecteur();
        break;
      default:
        // une action de l'app la concerne : on revient à elle si le catalogue est ouvert
        vue.ecrire("app");
        moduleApp.surAction?.(action);
    }
  });

  const App = moduleApp.App;
  return (
    <>
      <LimiteErreur key={v}>
        {v === "catalogue" ? (
          <Suspense fallback={null}>
            <Catalogue />
          </Suspense>
        ) : (
          <App />
        )}
        {reglagesOuverts && <DialogueReglages extensions={moduleApp.reglages} onFermer={() => dialogueReglages.ecrire(false)} />}
      </LimiteErreur>
      <Toasts />
    </>
  );
}
