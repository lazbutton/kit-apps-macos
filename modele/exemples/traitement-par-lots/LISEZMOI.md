# Exemple : traitement de fichiers par lots

Une app complète, faite pour tourner sans surveillance : on choisit un préréglage, on dépose des fichiers ou des dossiers (fenêtre, icône du Dock, dossier surveillé), l'app les traite sans jamais modifier la source, vérifie ce qu'elle a produit et en donne le rapport. Son traitement (copie vérifiée, archive gzip, contrôle des empreintes) ne sert qu'à montrer le fonctionnement : il se remplace par le vôtre (normaliser de l'audio, convertir des images…).

Elle compose **six briques** : `file-de-travaux`, `prereglages`, `fichiers`, `outils-externes`, `processus-isoles`, `surveillance` (et `secrets`, branchée sans secret déclaré). C'est le modèle à suivre pour brancher des briques : chaque fichier de `src/app/` montre une étape.

## L'utiliser

```sh
~/Desktop/kit/nouveau-projet.sh "Mon App" --exemple traitement-par-lots
```

Le projet part alors de cet exemple au lieu de l'app vierge : `src/app/` est remplacé, `ressources/prereglages/` et `outils/arret-brutal.mjs` sont ajoutés, ainsi que les scripts `npm run cli` et `npm run arret-brutal` (`scripts.json`).

```sh
npm run demo                 # avec des fichiers d'exemple en cours de traitement (dont une erreur)
npm run cli -- ~/Desktop/fichier.wav --prereglage copie [--sortie dossier] [--json]
npm run cli -- --liste       # préréglages disponibles
npm run arret-brutal         # tue l'app en plein lot, la relance, vérifie que rien n'est perdu ni ne traîne
npm run arret-brutal -- ~/Sons/long.wav    # … avec de vrais fichiers (assez longs à traiter)
```

## Structure

| Où | Quoi |
|---|---|
| `src/app/commun/traitement.ts` | ⚠ ce que l'app accepte (`EXTENSIONS`, `DESCRIPTION_ENTREES`), ses outils (`BINAIRES`), ses secrets, `SCHEMA_PREREGLAGE`, `JETONS_NOM` |
| `src/app/commun/reglages.ts` | réglages : sections des briques (sortie, traitement, surveillance, avancé, outils) |
| `src/app/commun/contrat.ts` | canaux : ceux des six briques |
| `src/app/main/services.ts` | assemble les briques **sans Electron** (utilisé par l'app, `cli.ts` et les tests) ; ce que l'app prend pour ses sorties (`estSortie`) ; tests dans `services.test.ts` |
| `src/app/main/index.ts` | `creerApp` : services, canaux des briques, menus, activité (Dock, veille, confirmation), diagnostic, démonstration, fermeture |
| `src/app/main/traitement/` | ⚠ `traiter()` en trois étapes et `controles.ts` (une fonction pure par règle) ; tests de bout en bout |
| `src/app/main/travailleur.ts` | point d'entrée des processus de traitement isolés |
| `src/app/main/cli.ts`, `demo.ts` | le traitement sans interface ; les fichiers de la démonstration |
| `src/app/renderer/index.tsx` | `moduleApp` : chargement et abonnements des briques, actions de menu, fichiers ouverts, compléments des réglages |
| `src/app/renderer/App.tsx`, `vues/` | barre latérale (préréglages, dossier surveillé), centre (en-tête, accueil, carte du lot, file), inspecteur (rapport ou fiche du préréglage) |
| `src/app/renderer/etat.ts` | ce qui relie les briques dans l'interface (ajouter avec le préréglage actif, actions des menus) |
| `ressources/prereglages/*.json` | ⚠ préréglages intégrés (lecture seule ; un test vérifie qu'ils sont valides) |

## Sorties ignorées

Dans un dossier déposé ou surveillé, l'app ne retraite pas ses sorties : fichiers produits pendant ce lancement et temporaires, noms faits par le modèle (`{nom}_{etiquette}`…), sous-dossier de sortie, et le dossier choisi (« Dans un dossier choisi ») **s'il est le dossier parcouru ou l'un de ses sous-dossiers**. Plus haut (Bureau, dossier personnel), il n'écarte rien : un dossier déposé ou surveillé à l'intérieur est traité normalement, ses sorties vont dans le dossier choisi.

Le dossier choisi lui-même, déposé, est refusé avec sa raison ; surveillé, son démarrage est refusé (`SURVEILLANCE_SORTIE`) : tout ce qui y arrive passerait pour une sortie. S'il le devient par les réglages, pendant la surveillance ou pendant que l'app était fermée, la surveillance reste active (elle reprend au lancement) et le signale (barre latérale, dialogue, diagnostic) ; rien n'y est traité tant que cela dure. Dès que les sorties vont ailleurs, elle redémarre et traite les fichiers arrivés entre-temps, comme au retour d'un volume. Un de ses sous-dossiers se surveille sans problème.

## Changer le traitement

Le traitement se remplace en trois endroits ; la file, les processus isolés, la progression, le nommage des sorties, le rapport, la surveillance et toute l'interface suivent sans autre changement.

1. **`src/app/commun/traitement.ts`** : `EXTENSIONS` (ex. `["mp3", "wav", "aiff", "m4a", "flac"]`), `DESCRIPTION_ENTREES`, `BINAIRES` (ex. ffmpeg et ffprobe, voir la brique `outils-externes`), `SECRETS`, `SCHEMA_PREREGLAGE` (ce que contient un préréglage : l'éditeur de l'inspecteur se construit depuis lui), `JETONS_NOM`.
2. **`src/app/main/traitement/index.ts`** : `traiter(ctx, prereglage, env)` en trois étapes (analyse, traitement, vérification ; voir la brique `file-de-travaux`, « La fonction de traitement »), et **`controles.ts`** (une fonction pure par règle, testée).
3. **`ressources/prereglages/*.json`** : les préréglages intégrés.

Puis adapter `traitement.test.ts` (tests de bout en bout sur des fichiers de référence), `demo.ts` (des fichiers que le nouveau traitement accepte), le texte de l'accueil (`vues/Centre.tsx`) et lancer `npm run arret-brutal`.

Dans `traiter()` : écrire via `env.sorties.preparer()` (temporaire puis renommage), lancer les outils avec `executerOuEchouer(env.binaire("ffmpeg"), { args, signal: ctx.signal })`, lever des `ErreurApp` au message utile, re-mesurer ce qui a été produit. Voir les guides des briques `file-de-travaux`, `fichiers` et `outils-externes`.
