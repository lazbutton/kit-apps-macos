# Kit d'apps macOS

Une base pour créer **des apps de bureau macOS avec une IA** (Claude Code, Codex, Cursor…) : Electron + TypeScript + React, sombres et minimalistes dans le style d'[opencode](https://github.com/anomalyco/opencode), avec leur design system, des fonctionnalités prêtes à brancher, des tests, et un **guide écrit pour l'IA** qui la fait travailler proprement : chaque chose à sa place, rien de dangereux, tout vérifié en le regardant.

Tout est en français : l'interface, la documentation, les messages et le guide.

![Exemple « bibliothèque audio » : des dossiers suivis, la liste des sons, la fiche du son choisi et le lecteur avec sa forme d'onde](docs/captures/bibliotheque.png)

## Démarrer

Il faut un Mac (Apple Silicon), [Node.js](https://nodejs.org) 22.22 ou plus récent et git (`xcode-select --install`).

```sh
git clone https://github.com/lazbutton/kit-apps-macos.git
cd kit-apps-macos
./nouveau-projet.sh "Mon App"                 # → ~/Desktop/mon-app, installé, vérifié, premier commit
cd ~/Desktop/mon-app && npm run dev
```

Puis ouvrez votre IA dans le dossier du projet et décrivez l'app : elle lit `AGENTS.md` (le guide) et construit l'app dans `src/app/`. Pour une app plus ambitieuse, écrivez d'abord ce qu'elle doit faire dans un fichier et passez-le au script : il devient `docs/SPEC.md`, que l'IA lit en premier.

```sh
./nouveau-projet.sh "Mon App" ~/Code/mon-app                      # dossier au choix
./nouveau-projet.sh "Mon App" --spec ~/Documents/mon-app.md       # avec une spécification
./nouveau-projet.sh "Mes Sons" --exemple bibliotheque-audio       # en partant d'un exemple complet
```

Le script copie le modèle, remplace le nom partout, installe les dépendances, lance les contrôles, dessine une première icône (l'initiale de l'app) et fait le premier commit.

## Ce que contient un projet

Trois couches, pour que l'IA sache toujours où écrire :

| Couche | Où | Ce qu'elle apporte |
|---|---|---|
| **Cœur** | `src/commun`, `src/main`, `src/preload`, `src/renderer` | fenêtre macOS (barre de titre intégrée, position mémorisée, Dock, instance unique), menus et raccourcis en français, réglages décrits par un schéma (le dialogue se construit seul), canaux IPC typés et validés, journal, diagnostic copiable, fermeture en deux temps, design system et catalogue des composants |
| **Briques** | `src/briques` | des fonctionnalités complètes et testées, à brancher en quelques lignes (ci-dessous) |
| **App** | `src/app` | ce qui est propre à votre app : **vierge au départ**, c'est là que l'IA travaille |

### Les briques

| Brique | Pour |
|---|---|
| `file-de-travaux` | traiter des éléments par lots sans surveillance : file persistante, progression, annulation, pause, priorité, nouvelles tentatives, contrôles qualité, rapport |
| `prereglages` | des « modes » nommés : intégrés ou personnels, paramètres décrits par un schéma |
| `fichiers` | entrées (dossiers parcourus, refus motivés) et sorties sûres (modèle de nom, écriture atomique, espace disque, temporaires nettoyés) |
| `outils-externes` | lancer ffmpeg & co. sans shell (annulation, délai, progression), les trouver, arrêter les orphelins |
| `processus-isoles` | chaque traitement dans un processus à part : un plantage n'atteint pas l'app |
| `surveillance` | un dossier surveillé : fichiers stables, une seule fois, volumes réseau, reprise |
| `secrets` | clés d'API chiffrées par le trousseau macOS, jamais renvoyées en clair |
| `apercus` | montrer à l'interface des fichiers du disque (image, son, vidéo), seulement ceux que l'app connaît |
| `ecoute` | préécouter des sons : lecteur au clavier, forme d'onde, formats convertis à la volée |

### Les exemples

Deux apps complètes, pour partir d'autre chose que d'une page blanche ou pour s'en inspirer :

| Exemple | Une app qui… |
|---|---|
| [`traitement-par-lots`](modele/exemples/traitement-par-lots/LISEZMOI.md) | transforme des fichiers sans surveillance : préréglages, dépôt, file avec progression, dossier surveillé, rapport ; outil en ligne de commande ; résiste à un arrêt brutal |
| [`bibliotheque-audio`](modele/exemples/bibliotheque-audio/LISEZMOI.md) | suit des dossiers et fait écouter ce qu'elle y trouve : liste au clavier, recherche, tri, fiche, lecteur avec forme d'onde (la forme de toute « bibliothèque » : sons, projets, photos…) |

![Exemple « traitement par lots » : un lot en cours, la file et le rapport du fichier choisi](docs/captures/lots.png)

### Les outils

```sh
npm run dev            # développement (rechargement à chaud de l'interface)
npm run verifier       # types + tests + design system : doit être vert
npm run capture        # capture de la fenêtre (--demo, --catalogue, --script) : l'IA regarde ce qu'elle fait
npm run icone          # build/icon.svg → build/icon.png
npm run paquet         # dist/<App>-<version>-arm64.dmg
npm run installer      # l'app dans /Applications (quitte proprement celle qui tourne, la relance)
```

## Pourquoi l'IA s'y retrouve

- **Un guide** (`AGENTS.md`) : les règles (français, chaque chose dans sa couche, design system, sécurité Electron, ne rien perdre, vérifier), la carte du code, des recettes (ajouter un canal, un réglage, une liste au clavier, une fiche, une icône…) et les pièges déjà rencontrés.
- **Un design system** (`DESIGN.md`) : jetons, gabarits d'écran, composants, rédaction ; `npm run design` refuse une couleur ou une taille écrite en dur.
- **Un catalogue** (⇧⌘K dans l'app, ou `npm run capture -- /tmp/c.png --catalogue`) : tout ce qui existe déjà, avant d'en écrire un autre.
- **Des vérifications qu'elle lance seule** : types, tests, design system, et des captures de la fenêtre qu'elle regarde avant de dire que c'est fini.

![Le catalogue des composants et des briques](docs/captures/catalogue.png)

## Sécurité

Interface sans Node (`contextIsolation`, `sandbox`), CSP stricte, chaque paramètre reçu par le processus principal est validé, les outils externes se lancent sans shell, les secrets restent dans le trousseau. Les apps sont signées « ad hoc », ce qui suffit pour votre Mac ; pour les distribuer, il faut une identité Developer ID et la notarisation d'Apple (voir `electron-builder.yml`).

## Faire évoluer le kit

`modele/` est la source des projets *futurs* ; les projets déjà créés ne changent pas. Après une modification :

```sh
./verifier-kit.sh      # trois projets d'essai : app vierge, deux exemples ; contrôles, construction, arrêt brutal, captures
```

puis regarder les captures qu'il indique.

**Mettre à jour les dépendances** : dans un projet d'essai, `npm update`, `npm run verifier`, regarder les captures, puis recopier `package.json` et `package-lock.json` dans `modele/` en remettant `{{IDENTIFIANT}}` et `{{NOM}}` à la place du nom du projet. Le verrou garantit que chaque projet part de versions testées ensemble.

## Licence

[MIT](LICENSE). Le modèle contient la police [Inter](https://github.com/rsms/inter) (SIL Open Font License 1.1) ainsi que les jetons de couleur et les icônes d'[opencode](https://github.com/anomalyco/opencode) (MIT) : voir [`modele/AVIS-TIERS.md`](modele/AVIS-TIERS.md), copié dans chaque projet.
