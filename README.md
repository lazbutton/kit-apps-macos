# Kit de démarrage

Une base pour créer des apps de bureau macOS : **Electron + TypeScript + React** (construites par electron-vite, empaquetées par electron-builder), sombres et minimalistes dans le style graphique d'**opencode**, avec leur design system, leurs tests et leur guide pour les IA.

Le modèle est une **app de traitement de fichiers par lots**, générique et **faite pour tourner sans surveillance** : préréglages (« modes »), zone de dépôt, file de travaux avec progression, contrôle qualité de ce qui est produit, rapport, dossier surveillé. Chaque traitement tourne dans un processus isolé, la file survit à un plantage ou à une coupure, et rien ne reste derrière (fichier partiel, outil orphelin). Son traitement d'exemple (copie vérifiée, archive gzip) se remplace en trois fichiers par le vôtre (normaliser de l'audio, convertir des images…).

## Créer un projet

```sh
~/Desktop/kit/nouveau-projet.sh "Mon Projet"                          # → ~/Desktop/mon-projet
~/Desktop/kit/nouveau-projet.sh "Mon Projet" ~/Code/projet            # dossier au choix
~/Desktop/kit/nouveau-projet.sh "Antenne" --spec ~/Desktop/RADIO_NORMALIZER/projet-antenne.md
```

Le script copie le modèle, remplace le nom partout, copie la spécification éventuelle dans `docs/SPEC.md`, installe les dépendances, lance les contrôles et fait le premier commit. Ensuite : `cd ~/Desktop/mon-projet && npm run dev`, et donner `AGENTS.md` (puis `docs/SPEC.md`) à l'IA.

## Ce que contient le modèle (`modele/`)

| | |
|---|---|
| Pile | Electron 45, TypeScript (strict), React 19, electron-vite, vitest, electron-builder (DMG arm64, signature ad hoc) |
| Fenêtre macOS | barre de titre intégrée, menus et raccourcis en français, position mémorisée, menus contextuels natifs, coup d'œil (Espace), pastille et progression dans le Dock, notification de fin de lot, fichiers déposés sur l'icône du Dock, instance unique |
| Expérience | l'écran répond toujours à « avec quoi, où, où en est-on » : en-tête (préréglage, destination des fichiers produits), accueil qui explique en trois points, carte du lot (avancement, temps restant, compteurs qui filtrent, afficher les fichiers produits), lignes qui expliquent leur résultat (la raison d'un « à vérifier »), inspecteur jamais vide (fiche du préréglage avec exemple de nom, ou rapport avec un encadré en clair), aperçu du nom des fichiers dans les réglages |
| Sécurité | interface isolée sans Node, CSP stricte, contrat IPC typé (`src/commun/contrat.ts`) et expéditeur vérifié, paramètres validés, outils externes lancés sans shell, secrets chiffrés par le trousseau |
| Traitement par lots | file d'attente (concurrence, annulation, pause, priorité, relance des échecs, lots, filtres, temps restant), outils externes (`executer()` : lignes, progression `cle=valeur`, annulation, délai), résolution des binaires (réglages → embarqués hors asar → Homebrew → PATH), sorties sûres (modèle de nom, suffixe `-2`, écriture atomique, espace libre vérifié), contrôles qualité et rapport avec journal, dossier surveillé (chokidar), outil en ligne de commande |
| Solidité | un processus isolé par traitement (`utilityProcess`, renouvelé, tué s'il ne répond pas), file gardée sur disque et reprise au lancement, temporaires notés avant d'être créés et nettoyés après un arrêt brutal, gardien qui arrête les outils orphelins, chien de garde d'inactivité, nouvelles tentatives des erreurs passagères, messages d'erreur en français avec codes stables, dossier surveillé tolérant aux volumes réseau et aux déconnexions, mise en veille empêchée pendant un lot, interface rechargée si elle plante, diagnostic copiable |
| Réglages et préréglages | décrits par des schémas : validation, valeurs par défaut, types déduits **et formulaires construits automatiquement** ; préréglages intégrés en lecture seule, duplication, édition, suppression |
| Design system | jetons d'opencode (`jetons.css`), police Inter et icônes d'opencode, composants React, `DESIGN.md`, catalogue des composants, contrôle `npm run design` |
| Vérification | `npm run verifier` (types, tests vitest, design system), `npm run capture` (capture de la fenêtre, avec `--demo` ou `--catalogue`), `npm run arret-brutal` (tue l'app en plein lot, la relance et vérifie la reprise), `npm run demo` |
| Guide pour les IA | `AGENTS.md` : règles, carte, « Changer le traitement », « Solidité » (garanties et ce qu'elles demandent au traitement), recettes (canal IPC, réglage, erreur claire, ffmpeg embarqué, contrôle qualité, menu, composant), pièges connus |

## Faire évoluer le kit

Le modèle est la source de vérité des projets *futurs* ; les projets déjà créés ne changent pas. Après une modification de `modele/` :

```sh
~/Desktop/kit/verifier-kit.sh        # projet d'essai : installation, contrôles, construction, CLI, arrêt brutal, captures
```

puis regarder les captures et faire un commit dans le dépôt git du kit (`~/Desktop/kit`). L'historique garde la première version du kit (JavaScript sans build, issue de PLANTGEN).

**Mettre à jour les dépendances** : dans le projet d'essai, `npm update` (ou `npm install paquet@version`), `npm run verifier`, regarder les captures, puis recopier `package.json` et `package-lock.json` dans `modele/` en remettant `{{IDENTIFIANT}}`, `{{NOM}}` à la place du nom du projet. Le verrou garantit que chaque nouveau projet part de versions testées ensemble.
