/**
 * Point d'entrée des processus de traitement isolés (brique processus-isoles), construit à part grâce à
 * l'import « ?modulePath » de index.ts. Il reçoit chaque travail avec ses données (préréglage, réglages)
 * et exécute traiter(), comme le principal le ferait.
 */
import { BINAIRES } from "@app/commun/traitement";
import { creerOutils } from "@briques/outils-externes/main/binaires";
import { executerDansCeProcessus } from "@briques/processus-isoles/main/travailleur";
import { traiter, type DonneesTravail } from "./traitement";

const outils = creerOutils(BINAIRES);

executerDansCeProcessus<DonneesTravail>((ctx, donnees, { sorties }) =>
  traiter(ctx, donnees.prereglage, {
    reglages: donnees.reglages,
    sorties,
    binaire: (nom) => outils.chemin(nom, donnees.reglages.binaires),
  }),
);
