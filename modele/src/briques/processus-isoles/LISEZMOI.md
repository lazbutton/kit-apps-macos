# Brique « processus isolés »

Faire tourner chaque traitement dans un **processus à part** (`utilityProcess` d'Electron) : un plantage natif, une fuite de mémoire ou une boucle infinie n'atteint ni l'app ni les autres travaux. Les processus sont réutilisés puis renouvelés (tous les 25 travaux), arrêtés quand ils restent inactifs, tués (avec leurs outils) s'ils ne répondent pas à une annulation ; s'il en meurt un, le travail échoue avec `ARRET_BRUTAL` (retenté comme une erreur passagère), ses temporaires sont supprimés et ses noms libérés. Les sorties y ont les garanties de la brique `fichiers` : noms réservés par le principal pour tous les processus (même à la casse ou à la forme Unicode près), jamais celui d'une source, jamais d'écrasement d'un fichier apparu avant `finaliser()` (hors « remplacer »).

- **Dépend de** : `file-de-travaux` (contexte d'un travail), `fichiers` (sorties), `outils-externes` (suivre les outils lancés).
- Sans elle, le traitement tourne dans le principal : utile pour déboguer (réglage « Processus séparé » désactivé).

## Fichiers

| Où | Quoi |
|---|---|
| `commun/reglages.ts` | `CHAMP_ISOLER` (« Processus séparé », à placer dans une section avancée) |
| `main/pool.ts` | `PoolTravailleurs` (côté principal) : `executer(ctx, donnees)`, `fermer()` |
| `main/lanceur.ts` | `creerLanceur(cheminModule)` : lance un `utilityProcess` ; ses sorties vont au journal |
| `main/travailleur.ts` | `executerDansCeProcessus(traiter)` : à appeler depuis le point d'entrée fourni par l'app |
| `main/coeur.ts`, `main/protocole.ts` | le processus de traitement (sans Electron, testé) et ses messages |
| `main/environnement.ts` | `TraitementIsole<D>` : `(ctx, donnees, { sorties }) => Promise<ResultatTravail>` |

## Brancher

**1. Le point d'entrée** du processus, dans l'app (`src/app/main/travailleur.ts`) : il reçoit chaque travail avec les données jointes par l'app (préréglage, réglages… : tout ce qui est clonable) et appelle le traitement.

```ts
import { executerDansCeProcessus } from "@briques/processus-isoles/main/travailleur";
executerDansCeProcessus<DonneesTravail>((ctx, donnees, { sorties }) => traiter(ctx, donnees.prereglage, { reglages: donnees.reglages, sorties, … }));
```

**2. Principal.** Le point d'entrée s'importe avec `?modulePath` : electron-vite le construit à part (dans `out/main/chunks/`).

```ts
import cheminTravailleur from "./travailleur?modulePath";
const pool = new PoolTravailleurs(creerLanceur(cheminTravailleur), sorties, { journal: (m) => journal.attention(m), surOutil: (pid, present) => … });
// dans la file : executer: (c) => (r().avance.isoler ? pool.executer(c, donnees) : traiter(c, …))
// fermer : pool.fermer()
```

Et `...CHAMP_ISOLER` dans la section avancée de `SCHEMA_REGLAGES`.

## Pièges

- Le traitement tourne dans un **autre processus** : il ne voit ni Electron ni l'état du principal ; `ctx.travail` est une copie ; il ne doit garder aucun état global d'un travail à l'autre. Ce qu'il importe ne doit pas importer `electron`.
- `sorties.reserver()` y est un appel au principal (d'où le `await`) : les noms réservés par tous les processus sont tenus au même endroit, et les sources passées en dernier paramètre ne sont jamais rendues. `finaliser()` se fait dans le processus de traitement, avec la même règle que la brique `fichiers` (`placerSortie()`) : hors « remplacer », un fichier apparu entre-temps n'est pas écrasé (suffixe suivant, réservé au principal, ou `EXISTE`).
- Un `console.log` du traitement finit dans le journal de l'app (`[traitement sortie]`).
- Les types de `?modulePath` viennent de `electron-vite/node` (`tsconfig.node.json`).

Tests : `main/pool.test.ts` (avec un faux lanceur, sans Electron).
