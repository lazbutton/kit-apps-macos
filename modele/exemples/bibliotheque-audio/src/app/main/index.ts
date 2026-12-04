/**
 * ⚠ PROPRE À L'APP — processus principal de l'exemple « bibliothèque audio » : les dossiers suivis et
 * leurs sons (bibliotheque.ts), l'écoute (briques apercus et ecoute : adresses apercu://, formes d'onde,
 * conversions), les menus. Voir src/main/hote.ts pour ce que le cœur fournit et attend.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { app } from "electron";
import { brancherApercus } from "@briques/apercus/main/protocole";
import { brancherCanauxEcoute } from "@briques/ecoute/main/canaux";
import { AFCONVERT, Ecoute } from "@briques/ecoute/main/ecoute";
import { nettoyerRestes } from "@briques/ecoute/main/temporaires";
import type { CreerApp } from "@principal/hote";
import { cheminAbsolu } from "@principal/ipc";
import { journal } from "@principal/journal";
import { ServiceBibliotheque } from "./bibliotheque";
import { PREFIXE_DEMO, preparerDemo } from "./demo";

/** Au retour dans l'app (après un export dans un autre logiciel…), on relit les dossiers, au plus toutes les 5 s. */
const INTERVALLE_RETOUR = 5000;

export const creerApp: CreerApp = (ctx) => {
  const ecoute = new Ecoute({ cache: ctx.persister ? path.join(ctx.donnees, "formes") : null, prefixe: "{{IDENTIFIANT}}-ecoute-" });
  // ce qu'un arrêt brutal a laissé dans le dossier temporaire (conversions, démonstration)
  void Promise.all([ecoute.nettoyerRestes(), nettoyerRestes([PREFIXE_DEMO])]).then(([a, b]) => {
    if (a + b) journal.info(`dossiers temporaires d'un arrêt brutal effacés : ${a + b}`);
  });
  const demo = ctx.demo ? preparerDemo() : null;

  const bibliotheque = new ServiceBibliotheque({
    // la démonstration ne touche pas aux dossiers suivis de l'utilisateur
    dossiers: demo ? [demo] : (ctx.etat.lire<string[]>("dossiers") ?? []),
    surDossiers: (d) => {
      if (!demo) ctx.etat.ecrire("dossiers", d);
    },
    profondeur: () => ctx.reglages.lire().bibliotheque.profondeur,
    surMaj: (b) => ctx.emettre("bibliotheque:maj", b),
    suggestion: path.join(os.homedir(), "Music"),
  });

  // l'interface n'écoute et ne voit que les sons trouvés ; les formats que Chromium refuse sont convertis
  const connu = (c: string) => bibliotheque.connu(c);
  brancherApercus({ connu, source: ecoute.source });
  brancherCanauxEcoute(ecoute, { connu });

  ctx.gerer("bibliotheque:lire", () => ({ bibliotheque: bibliotheque.etat() }));
  ctx.gerer("bibliotheque:ajouter", async (_e, chemin) => ({ bibliotheque: await bibliotheque.ajouter(cheminAbsolu(chemin, "dossier")) }));
  ctx.gerer("bibliotheque:retirer", async (_e, chemin) => ({ bibliotheque: await bibliotheque.retirer(cheminAbsolu(chemin, "dossier")) }));
  ctx.gerer("bibliotheque:actualiser", async () => {
    await bibliotheque.actualiser();
    return { bibliotheque: bibliotheque.etat() };
  });

  // première analyse dès le lancement : elle est souvent finie quand l'interface apparaît
  void bibliotheque.actualiser();

  let dernierRetour = Date.now();
  const auRetour = () => {
    if (Date.now() - dernierRetour < INTERVALLE_RETOUR) return;
    dernierRetour = Date.now();
    void bibliotheque.actualiser();
  };
  app.on("browser-window-focus", auRetour);
  // une autre profondeur de recherche : on relit les dossiers
  let profondeur = ctx.reglages.lire().bibliotheque.profondeur;
  ctx.reglages.surChangement((r) => {
    if (r.bibliotheque.profondeur === profondeur) return;
    profondeur = r.bibliotheque.profondeur;
    void bibliotheque.actualiser();
  });

  return {
    menus: {
      fichier: [
        { libelle: "Afficher dans le Finder", raccourci: "CmdOrCtrl+Shift+R", action: "finder" },
        "-",
        { libelle: "Suivre un dossier…", raccourci: "CmdOrCtrl+Shift+O", action: "ajouter-dossier" },
        { libelle: "Actualiser", raccourci: "CmdOrCtrl+R", action: "actualiser" },
      ],
      menus: [
        {
          titre: "Écoute",
          elements: [
            { libelle: "Écouter ou mettre en pause", action: "ecouter" },
            { libelle: "Arrêter", raccourci: "CmdOrCtrl+.", action: "arreter" },
          ],
        },
      ],
      presentation: [{ libelle: "Rechercher", raccourci: "CmdOrCtrl+F", action: "rechercher" }],
      panneaux: { barre: true, inspecteur: true },
    },

    // Finder et coup d'œil : seulement ce que l'analyse a trouvé
    cheminConnu: connu,

    diagnostic: () => {
      const b = bibliotheque.etat();
      return [
        `Dossiers suivis : ${b.dossiers.length ? b.dossiers.map((d) => `\n  ${d.chemin}${d.erreur ? ` — ${d.erreur}` : ""}`).join("") : "aucun"}`,
        `Sons : ${b.sons.length}${b.analyse ? ", analyse en cours" : ""}`,
        `afconvert : ${fs.existsSync(AFCONVERT) ? AFCONVERT : "introuvable"}`,
      ].join("\n");
    },

    fermer: async () => {
      app.off("browser-window-focus", auRetour);
      await ecoute.nettoyer();
      if (demo) await fs.promises.rm(path.dirname(demo), { recursive: true, force: true });
    },
  };
};
