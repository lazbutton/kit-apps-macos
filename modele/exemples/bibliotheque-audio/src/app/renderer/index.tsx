/**
 * ⚠ PROPRE À L'APP — interface de l'exemple « bibliothèque audio », telle que le cœur la reçoit (voir
 * src/renderer/hote.ts) : elle charge la bibliothèque et s'y abonne, relie le lecteur au son choisi,
 * traite les actions de ses menus et suit les dossiers ouverts depuis le Finder ou déposés sur le Dock.
 */
import { arreter, basculer, charger, ecouter, lecteur } from "@briques/ecoute/renderer/etat";
import type { ModuleApp } from "@interface/hote";
import { App } from "./App";
import { CATALOGUE_APP } from "./catalogue";
import { actualiser, bibliotheque, brancherBibliotheque, chargerBibliotheque, choisir, deposer, montrerDansFinder, selection, sonDe, suivreDossier, surChoix } from "./etat";
import { champRecherche } from "./vues/Sons";

function surAction(action: string): void {
  const s = sonDe(selection.lire().id);
  switch (action) {
    case "finder":
      if (s) montrerDansFinder(s.chemin);
      break;
    case "ajouter-dossier":
      void suivreDossier();
      break;
    case "actualiser":
      void actualiser();
      break;
    case "ecouter":
      if (s) ecouter(s, s.chemin);
      else basculer();
      break;
    case "arreter":
      arreter();
      break;
    case "rechercher":
      champRecherche.courant?.focus();
      champRecherche.courant?.select();
      break;
  }
}

export const moduleApp: ModuleApp = {
  App,
  charger: async () => {
    await chargerBibliotheque();
    // le son choisi au dernier lancement : le lecteur le tient, prêt à partir
    surChoix();
  },
  brancher: () => {
    const arrets = [
      brancherBibliotheque(),
      selection.abonner(surChoix),
      bibliotheque.abonner(() => {
        const b = bibliotheque.lire();
        const { id } = selection.lire();
        // le son choisi a disparu (dossier retiré, fichier supprimé) : rien n'est plus choisi
        if (id && !sonDe(id) && b.analyseeLe && !b.analyse) choisir(null);
        // le son que tient le lecteur a disparu : il le lâche (sauf pendant l'écoute)
        const e = lecteur.lire();
        if (e.piste && !sonDe(e.piste.chemin) && !e.enLecture && b.analyseeLe && !b.analyse) charger(null);
        else if (!e.piste) surChoix();
      }),
    ];
    return () => arrets.forEach((arreter) => arreter());
  },
  surAction,
  surFichiersOuverts: (chemins) => void deposer(chemins),
  catalogue: CATALOGUE_APP,
};
