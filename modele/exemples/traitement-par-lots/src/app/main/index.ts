/**
 * ⚠ PROPRE À L'APP — processus principal de l'app : il compose les briques (services.ts), branche leurs
 * canaux et rend au cœur ses crochets (menus, activité, diagnostic, fermeture). Voir src/main/hote.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { SECRETS } from "@app/commun/traitement";
import { texteBilan } from "@briques/file-de-travaux/commun/rapport";
import { brancherCanauxTravaux, envoisTravaux } from "@briques/file-de-travaux/main/canaux";
import { brancherCanauxOutils } from "@briques/outils-externes/main/canaux";
import { brancherCanauxPrereglages } from "@briques/prereglages/main/canaux";
import { creerLanceur } from "@briques/processus-isoles/main/lanceur";
import { brancherCanauxSecrets } from "@briques/secrets/main/canaux";
import { Secrets } from "@briques/secrets/main/secrets";
import type { EvenementsSurveillance } from "@briques/surveillance/commun/contrat";
import { brancherCanauxSurveillance } from "@briques/surveillance/main/canaux";
import type { CreerApp } from "@principal/hote";
import { emettreDe } from "@principal/ipc";
import { journal } from "@principal/journal";
import { preparerDemo } from "./demo";
import { creerServices, type Services } from "./services";
import cheminTravailleur from "./travailleur?modulePath";

async function lancerDemo(s: Services): Promise<void> {
  const { dossier, fichiers } = await preparerDemo();
  journal.info(`démonstration : ${dossier}`);
  for (const f of fichiers) {
    await s.ajouterFichiers([f.chemin], s.prereglages.lireOuPremier(f.prereglage).id, "manuel");
    if (f.disparait) await fs.promises.rm(f.chemin, { force: true });
  }
}

export const creerApp: CreerApp = async (ctx) => {
  const envois = envoisTravaux();
  const emettreSurveillance = emettreDe<EvenementsSurveillance>();
  const s = creerServices(
    ctx.donnees,
    {
      surMaj: (t) => {
        envois.surMaj(t);
        ctx.signalerActivite();
      },
      surRetrait: (ids) => {
        envois.surRetrait(ids);
        ctx.signalerActivite();
      },
      surEtatFile: (etat) => {
        envois.surEtat(etat);
        ctx.signalerActivite();
      },
      surFinDeLot: (bilan) => {
        envois.surFinDeLot(bilan);
        if (ctx.reglages.lire().traitement.notifier) {
          const titre = bilan.erreur ? "Lot terminé avec des erreurs" : bilan.attention ? "Lot terminé : à vérifier" : "Lot terminé";
          ctx.notifier(titre, texteBilan(bilan));
        }
        ctx.signalerActivite();
      },
      surSurveillance: (etat) => emettreSurveillance("surveillance:etat", etat),
    },
    { lanceur: creerLanceur(cheminTravailleur), persister: ctx.persister, gardien: true, reglages: ctx.reglages, etat: ctx.etat },
  );
  ctx.reglages.surChangement(() => ctx.signalerActivite());

  brancherCanauxTravaux(s.file, {
    ajouter: (chemins, prereglageId) => s.ajouterFichiers(chemins, prereglageId, "manuel"),
    prereglage: (id) => {
      const p = s.prereglages.lire(id);
      return p && { id: p.id, nom: p.nom };
    },
  });
  brancherCanauxPrereglages(s.prereglages, {
    // le préréglage du dossier surveillé a été supprimé : on passe au premier
    surSuppression: (id) => {
      const surv = s.surveillance.etat();
      if (surv.active && surv.prereglageId === id) s.surveillance.changerPrereglage(s.prereglages.lireOuPremier(null).id);
    },
  });
  brancherCanauxSurveillance(s.surveillance, { prereglageExiste: (id) => !!s.prereglages.lire(id) });
  brancherCanauxOutils(s.outils, () => ctx.reglages.lire().binaires);
  brancherCanauxSecrets(new Secrets(path.join(ctx.donnees, "secrets.json"), SECRETS));

  if (!ctx.capture) await s.reprendreSurveillance();

  return {
    menus: {
      fichier: [
        { libelle: "Ajouter des fichiers…", raccourci: "CmdOrCtrl+O", action: "ajouter" },
        { libelle: "Surveiller un dossier…", raccourci: "CmdOrCtrl+Shift+O", action: "surveiller" },
        "-",
        { libelle: "Nouveau préréglage", raccourci: "CmdOrCtrl+N", action: "nouveau-prereglage" },
      ],
      menus: [
        {
          titre: "Traitement",
          elements: [
            { libelle: "Mettre en pause ou reprendre", raccourci: "CmdOrCtrl+P", action: "pause" },
            { libelle: "Relancer les échecs", raccourci: "CmdOrCtrl+Shift+R", action: "relancer-echecs" },
            { libelle: "Afficher les fichiers produits", raccourci: "CmdOrCtrl+Shift+F", action: "sorties" },
            "-",
            { libelle: "Tout annuler", raccourci: "CmdOrCtrl+.", action: "annuler-tout" },
            { libelle: "Retirer les travaux terminés", raccourci: "CmdOrCtrl+Shift+Backspace", action: "nettoyer" },
          ],
        },
      ],
      presentation: [
        { libelle: "Tous les travaux", raccourci: "CmdOrCtrl+1", action: "filtre:tous" },
        { libelle: "En cours et en attente", raccourci: "CmdOrCtrl+2", action: "filtre:actifs" },
        { libelle: "Prêts", raccourci: "CmdOrCtrl+3", action: "filtre:ok" },
        { libelle: "À vérifier", raccourci: "CmdOrCtrl+4", action: "filtre:attention" },
        { libelle: "Erreurs", raccourci: "CmdOrCtrl+5", action: "filtre:erreur" },
      ],
      panneaux: { barre: true, inspecteur: true },
    },

    surPret: () => {
      if (ctx.demo) void lancerDemo(s);
    },

    activite: () => {
      const r = ctx.reglages.lire();
      const enCours = s.file.enCours();
      const restants = enCours + s.file.enAttente();
      return {
        enCours: enCours
          ? r.avance.reprendre
            ? "Des fichiers sont en cours de traitement : ils seront interrompus et reprendront au prochain lancement. Les fichiers déjà produits sont conservés."
            : "Des fichiers sont en cours de traitement : ils seront interrompus (la reprise au lancement est désactivée dans les réglages). Les fichiers déjà produits sont conservés."
          : null,
        garderEveille: r.traitement.veille && enCours + (s.file.estEnPause() ? 0 : s.file.enAttente()) > 0,
        pastille: restants > 0 ? String(restants) : "",
        avancement: s.file.avancementLot(),
      };
    },

    // un chemin que l'app connaît (entrée ou sortie d'un travail, dossier surveillé) : on refuse les autres
    cheminConnu: (chemin) => s.file.lister().some((t) => t.entree === chemin || t.sorties.includes(chemin)) || s.surveillance.etat().dossier === chemin,

    diagnostic: () => {
      const travaux = s.file.lister();
      const compte = (etat: string) => travaux.filter((t) => t.etat === etat).length;
      const erreurs = travaux
        .filter((t) => t.etat === "erreur")
        .slice(-10)
        .map((t) => `  ${t.nom} [${t.codeErreur}] ${t.erreur}`)
        .join("\n");
      const surv = s.surveillance.etat();
      const outils = s.outils
        .etats(ctx.reglages.lire().binaires)
        .map((b) => `  ${b.libelle} : ${b.chemin ? `${b.chemin} (${b.origine})` : `introuvable — ${b.erreur}`}`)
        .join("\n");
      return [
        "Outils externes",
        outils,
        "",
        `File : en attente ${compte("attente")}, en cours ${s.file.enCours()}, prêts ${compte("ok")}, à vérifier ${compte("attention")}, erreurs ${compte("erreur")}, annulés ${compte("annule")}${s.file.estEnPause() ? " (en pause)" : ""}`,
        `Processus de traitement : ${s.pool?.taille() ?? "aucun (traitement dans le principal)"} · gardien des outils : ${s.gardien?.pid() ? `actif (processus ${s.gardien.pid()})` : "inactif"}`,
        erreurs ? `Dernières erreurs\n${erreurs}` : "Aucune erreur dans la file.",
        "",
        `Surveillance : ${surv.active ? `${surv.dossier} (${surv.mode}, ${surv.traites} fichier(s))${surv.erreur ? ` — ${surv.erreur}` : ""}` : "inactive"}`,
      ].join("\n");
    },

    fermer: () => s.fermer(),
  };
};
