/**
 * Racine de l'interface (cœur) : charge l'état du cœur et celui de l'app, s'abonne aux événements, traite
 * les actions de menu du cœur (réglages, catalogue, diagnostic, panneaux, palette) et passe les autres à
 * l'app — de la même façon qu'elles viennent du menu ou de la palette de commandes (⌘K) ; affiche l'app
 * (ou le catalogue des composants), le dialogue des réglages, la palette et les toasts. Une exception de
 * rendu dans l'app, le catalogue ou les réglages affiche l'écran d'erreur (LimiteErreur) : les toasts et
 * les menus restent en service, et basculer vers le catalogue (ou en revenir) réessaie.
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { moduleApp } from "@app/renderer";
import type { CommandeMenu } from "@commun/contrat";
import { appeler, signalerErreur, useEvenement } from "./api";
import { LimiteErreur } from "./composants/LimiteErreur";
import { HoteConfirmation } from "./composants/Confirmation";
import { Palette, type Commande } from "./composants/Palette";
import { Toasts } from "./composants/Toasts";
import { basculerBarre, basculerInspecteur, basculerPalette, brancherCoeur, chargerCoeur, copierDiagnostic, dialogueReglages, palette, vue } from "./etat/coeur";
import { useMagasin } from "./etat/magasin";
import { DialogueReglages } from "./vues/DialogueReglages";

// Le catalogue n'est chargé que lorsqu'on l'ouvre.
const Catalogue = lazy(() => import("./vues/Catalogue").then((m) => ({ default: m.Catalogue })));

/**
 * Ce que fait une action de la barre de menus, qu'elle vienne du menu (événement « menu ») ou de la palette
 * de commandes : le cœur traite les siennes, les autres vont à l'app.
 */
function executerAction(action: string): void {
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
    case "commandes":
      basculerPalette();
      break;
    default:
      // une action de l'app la concerne : on revient à elle si le catalogue est ouvert
      vue.ecrire("app");
      moduleApp.surAction?.(action);
  }
}

// Les menus sont installés une fois pour toutes : leurs commandes sont demandées au principal une seule fois.
let commandesMenus: readonly CommandeMenu[] | null = null;

/** Une entrée de menu dans la palette : elle fait exactement ce que fait le menu. */
const versCommande = (c: CommandeMenu): Commande => ({
  id: `${c.principal ? "principal" : "menu"}:${c.action}`,
  libelle: c.libelle,
  groupe: c.chemin.join(" › "),
  raccourci: c.raccourci,
  executer: c.principal ? () => void appeler("app:commande", c.action) : () => executerAction(c.action),
});

/** Les commandes que l'app ajoute (moduleApp.commandes) ; une erreur de sa part n'empêche pas la palette de s'ouvrir. */
function commandesApp(): Commande[] {
  try {
    return moduleApp.commandes?.() ?? [];
  } catch (e) {
    signalerErreur("exception", e);
    return [];
  }
}

/** La palette du cœur : les commandes des menus (celles du cœur et de l'app), puis celles de moduleApp.commandes. */
function PaletteCoeur() {
  const [menus, setMenus] = useState(commandesMenus);
  useEffect(() => {
    if (commandesMenus) return;
    let vivante = true;
    void appeler("app:commandes").then((r) => {
      if (!r) return;
      commandesMenus = r.commandes;
      if (vivante) setMenus(r.commandes);
    });
    return () => {
      vivante = false;
    };
  }, []);
  const commandes = useMemo(() => [...(menus ?? []).map(versCommande), ...commandesApp()], [menus]);
  return <Palette commandes={commandes} onFermer={() => basculerPalette(false)} />;
}

export function Racine() {
  const v = useMagasin(vue);
  const reglagesOuverts = useMagasin(dialogueReglages);
  const paletteOuverte = useMagasin(palette);

  useEffect(() => {
    const arrets = [brancherCoeur(), moduleApp.brancher?.()];
    // Une fois l'état chargé, le principal peut envoyer les fichiers ouverts depuis le Finder ou le Dock.
    void Promise.all([chargerCoeur(), moduleApp.charger?.()]).then(() => appeler("app:pret"));
    return () => arrets.forEach((arreter) => arreter?.());
  }, []);

  useEvenement("fichiers:ouverts", (chemins) => moduleApp.surFichiersOuverts?.(chemins));

  useEvenement("menu", executerAction);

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
      <HoteConfirmation />
      {paletteOuverte && <PaletteCoeur />}
      <Toasts />
    </>
  );
}
