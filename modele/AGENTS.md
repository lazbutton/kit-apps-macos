# Guide pour les IA qui travaillent sur {{NOM}}

À lire avant toute modification. {{NOM}} est une app de bureau macOS (Electron, TypeScript, React, construite par electron-vite), dans le style graphique d'opencode, créée avec le kit. Le modèle est une **app de traitement de fichiers par lots** : préréglages (« modes »), zone de dépôt, file de travaux avec progression, contrôle qualité de ce qui est produit, dossier surveillé. Le traitement d'exemple (copie vérifiée, archive gzip) est fait pour être remplacé.

Si `docs/SPEC.md` existe, c'est la spécification du projet. Ce guide et [`DESIGN.md`](DESIGN.md) font foi sur la pile, la structure et le style : signaler un écart avec la spécification plutôt que le trancher en silence.

## Règles absolues

1. **Français** : interface, documentation, messages, commits. Identifiants de code en ASCII sans accents (`ajouterFichiers`, `prereglageId`).
2. **La source n'est jamais modifiée.** Les sorties s'écrivent dans un fichier temporaire caché puis sont renommées (`Sorties.preparer()`), jamais d'écrasement silencieux (`Sorties.reserver()` ajoute `-2`), et ce qui a été produit est **re-mesuré** (étape de vérification). « Erreur » veut dire « rien exporté ».
3. **Design system partout** : `DESIGN.md` d'abord ; aucune valeur de style hors de `src/renderer/styles/jetons.css` ; réutiliser `src/renderer/composants/` ; tout nouveau composant est montré dans le catalogue.
4. **Sécurité Electron** : interface sans Node (`contextIsolation`, `sandbox`), CSP stricte ; tout passe par le contrat `src/commun/contrat.ts` ; le principal valide chaque paramètre reçu (types, chemins absolus, chemins connus) ; les outils externes se lancent **sans shell**, avec un tableau d'arguments (`executer()`) ; aucun envoi réseau qui ne soit demandé par la fonctionnalité.
5. **Secrets** (clés d'API…) : déclarés dans `SECRETS`, chiffrés par le trousseau (`src/main/secrets.ts`), jamais renvoyés en clair à l'interface, jamais écrits dans le journal ni dans le dépôt.
6. **Vérifier** : `npm run verifier` vert (types, tests, design system), et tout changement visible se **regarde** sur une capture (`npm run capture`).
7. **Un commit par fonctionnalité**, message en français.

## Carte

| Où | Quoi |
|---|---|
| `src/commun/` | partagé par le principal et l'interface (aucun import d'Electron ni de Node) |
| `src/commun/contrat.ts` | **la** liste des canaux IPC : requêtes (interface → principal) et événements (principal → interface) |
| `src/commun/types.ts` | `Travail`, `Controle`, états, `EtatSurveillance`… |
| `src/commun/schema.ts` | petit système de schémas : défauts, validation, types déduits, formulaires |
| `src/commun/reglages.ts` | `SCHEMA_REGLAGES` : le dialogue des réglages se construit depuis lui |
| `src/commun/prereglage.ts` | enveloppe d'un préréglage (id, nom, étiquette, intégré) et validation |
| `src/commun/format.ts` | nombres, tailles, durées à la française (`−13,9`, `12 Mo`, `32:07`), `typo()` |
| `src/commun/traitement.ts` | ⚠ **propre à l'app** : extensions acceptées, outils externes, secrets, `SCHEMA_PREREGLAGE` |
| `src/main/index.ts` | cycle de vie : instance unique, fenêtre, menus, fichiers ouverts (Finder, Dock), notification, sortie propre |
| `src/main/services.ts` | assemble les briques sans Electron (utilisé par l'app et par `cli.ts`) |
| `src/main/canaux.ts` | implémentation des requêtes du contrat (`gerer(…)`) |
| `src/main/travaux.ts` | file d'attente : concurrence, annulation, progression, lots |
| `src/main/processus.ts` | `executer()` : outils externes sans shell, lignes, annulation, délai ; `progressionParCle`, `lireCleValeur`, `dernierJson` |
| `src/main/binaires.ts` | où trouver un outil : réglages → paquet embarqué (asar déplié) → Homebrew → PATH |
| `src/main/fichiers.ts` | entrées (dossiers parcourus, refus motivés) et sorties (modèle de nom, suffixe, écriture atomique) |
| `src/main/surveillance.ts` | dossier surveillé (chokidar, fichier stable, une seule fois, sorties ignorées) |
| `src/main/prereglages.ts`, `reglages.ts`, `etat.ts`, `secrets.ts`, `journal.ts` | stockage dans `~/Library/Application Support/{{NOM}}/`, journal dans `~/Library/Logs/{{NOM}}/` |
| `src/main/traitement/` | ⚠ **propre à l'app** : `traiter()` (analyse, traitement, vérification) et `controles.ts` |
| `src/main/cli.ts` | le traitement sans interface (`npm run cli`) |
| `src/preload/index.ts` | pont : `window.api` (`appeler`, `ecouter`, `cheminDe`) — rien à changer pour ajouter un canal |
| `src/renderer/App.tsx` | fenêtre : barre latérale, centre, inspecteur, dialogues, toasts, actions des menus |
| `src/renderer/etat/` | état de l'interface (`app.ts` : travaux, préréglages, réglages… ; `toasts.ts`) |
| `src/renderer/composants/` | composants du design system (DESIGN.md § 4) |
| `src/renderer/vues/` | vues de l'app (file, rapport, éditeur de préréglage, réglages, surveillance, catalogue) |
| `src/renderer/styles/` | `jetons.css` (valeurs), `base.css`, `composants.css`, `disposition.css` |
| `ressources/prereglages/` | ⚠ **propre à l'app** : préréglages intégrés (JSON, lecture seule) |
| `outils/` | `capture.mjs`, `verifier-design.mjs` |
| `build/` | icône de l'app (`icon.png`, 1024 × 1024) |

## Commandes

```sh
npm run dev                  # développement (rechargement à chaud de l'interface)
npm start                    # l'app construite, comme une fois empaquetée
npm run demo                 # avec des fichiers d'exemple en cours de traitement
npm run verifier             # types + tests + design system : doit être vert
npm run capture -- /tmp/c.png                  # capture de la fenêtre (données temporaires)
npm run capture -- /tmp/c.png --demo           # … avec des travaux en cours
npm run capture -- /tmp/c.png --catalogue      # … du catalogue des composants
npm run capture -- /tmp/c.png --script 'document.querySelectorAll(".onglets button")[1].click()'
npm run cli -- ~/Desktop/fichier.wav --prereglage copie [--sortie dossier] [--json]
npm run cli -- --liste       # préréglages disponibles
npm run paquet               # dist/{{NOM}}-<version>-arm64.dmg (paquet:app : l'app seule, plus rapide)
```

## Changer le traitement (la première chose à faire)

Le traitement d'exemple se remplace en trois endroits ; la file, la progression, le nommage des sorties, le rapport, la surveillance et toute l'interface suivent sans autre changement.

1. **`src/commun/traitement.ts`** : `EXTENSIONS` (ex. `["mp3", "wav", "aiff", "m4a", "flac"]`), `DESCRIPTION_ENTREES`, `BINAIRES` (ex. ffmpeg et ffprobe), `SECRETS`, `SCHEMA_PREREGLAGE` (ce que contient un préréglage : l'éditeur de l'inspecteur se construit depuis lui), `JETONS_NOM`.
2. **`src/main/traitement/index.ts`** : `traiter(ctx, prereglage, env)` en trois étapes, et **`controles.ts`** (une fonction pure par règle, testée).
3. **`ressources/prereglages/*.json`** : les préréglages intégrés (un test vérifie qu'ils sont valides).

Puis adapter `traitement.test.ts` (tests de bout en bout sur des fichiers de référence) et le catalogue si l'affichage change.

Dans `traiter()` :

```ts
ctx.etape("analyse", "Mesure");                 // En attente → Analyse… (barre indéterminée)
ctx.info("Durée", dureeMedia(secondes), { ligne: true });   // rapport + ligne de la file
const res = await executerOuEchouer(env.binaire("ffmpeg"), {
  args: ["-hide_banner", "-nostats", "-i", entree, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
  signal: ctx.signal,                           // annulation : le processus est arrêté
});
const mesure = dernierJson(res.erreurs);        // dernier bloc { … } de stderr

ctx.etape("traitement", "Rendu WAV 1/2");       // Traitement 42 % (ctx.progression)
const chemin = env.sorties.reserver(dossierDeSortie(entree, r.sortie), nomDeSortie(r.sortie.modele, {…}), ".wav", r.sortie.conflit);
const ecriture = await env.sorties.preparer(chemin);   // temporaire caché, renommé par finaliser()
ctx.siEchec(ecriture.abandonner);
await executerOuEchouer(ffmpeg, {
  args: [..., "-progress", "pipe:1", "-nostats", ecriture.temporaire],
  signal: ctx.signal,
  surLigne: progressionParCle("out_time_us", duree * 1e6, ctx.progression),   // lignes « cle=valeur »
});
await ecriture.finaliser();

ctx.etape("verification");                      // re-mesurer la sortie, comparer à la cible
return { sorties, controles: [controleNiveau(…), controlePic(…)], resume: "−13,9 → −23,0 LUFS · pic −9,8 dBFS" };
```

## Recettes

- **Ajouter un canal IPC** : signature dans `Requetes` (ou `Evenements`) et dans `REQUETES` (ou `EVENEMENTS`) de `src/commun/contrat.ts` ; implémentation dans `src/main/canaux.ts` avec `gerer("domaine:action", …)` en validant les paramètres (`texte()`, `textes()`, `cheminAbsolu()`) et en levant des `Error` au message utile en français ; appel dans l'interface : `const r = await appeler("domaine:action", …); if (!r) return;` (l'erreur est déjà affichée en toast). Événement : `emettre(…)` dans le principal, `useEvenement(…)` dans un composant.
- **Ajouter un réglage** : un champ dans `SCHEMA_REGLAGES` (libellé, défaut, bornes, aide) ; il apparaît dans le dialogue ; le principal le lit avec `services.reglages.lire()`.
- **Embarquer un outil (ex. ffmpeg)** : `npm i ffmpeg-static ffprobe-static` (en `dependencies` : ils ne doivent pas être empaquetés par Vite) ; dans `BINAIRES` : `ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] }`, `ffprobe: { libelle: "ffprobe", embarque: "ffprobe-static", champ: "path", systeme: ["ffprobe"] }` ; décommenter `asarUnpack` dans `electron-builder.yml` (le chemin `app.asar` → `app.asar.unpacked` est corrigé par `binaires.ts`). Licence : ffmpeg est LGPL ou GPL selon le build, à vérifier avant de diffuser l'app.
- **Ajouter une règle de contrôle qualité** : une fonction pure dans `src/main/traitement/controles.ts` qui rend un `Controle` (`ok`, `info`, `attention` exporté mais à vérifier, `erreur` rien exporté), un test, puis l'appeler dans l'étape de vérification. Le pire niveau donne l'état du travail.
- **Ajouter une action de menu** : la valeur dans `ActionMenu` (`src/commun/types.ts`), l'élément dans `src/main/menus.ts` (`action("…")` + raccourci), le cas dans le `switch` de `App.tsx`.
- **Ajouter un composant** : `src/renderer/composants/` + classes dans `composants.css` (jetons seulement) + ligne dans DESIGN.md § 4 + exemple dans `vues/Catalogue.tsx`.
- **Adapter la mise en page** : la barre latérale (⌃⌘S) et l'inspecteur (⌘I) se masquent ; pour 2 à 4 modes fixes, un `<Segment>` dans l'en-tête du centre peut remplacer la liste des préréglages ; une petite fenêtre se règle dans `src/main/fenetre.ts` (`TAILLE`).

## Pièges connus

- Fichier déposé : `File.path` n'existe plus, utiliser `api.cheminDe(fichier)` (`webUtils.getPathForFile`).
- Le pont tourne dans le bac à sable : il n'importe que `electron` et du code empaqueté, aucun module Node.
- Lancée depuis le Finder, l'app a un PATH réduit : `resoudreBinaire()` cherche aussi dans `/opt/homebrew/bin` et `/usr/local/bin`.
- ffmpeg `-progress pipe:1` : `out_time_ms` est aussi en microsecondes ; mesurer la loudness **après** la préparation des canaux (un mono dupliqué en stéréo mesure 3 dB de plus).
- Le fichier temporaire d'une sortie (`.nom.partiel-1a2b3c4d.wav`) garde l'extension finale : ffmpeg y devine le format ; sinon passer `-f wav`.
- Dossier surveillé : `awaitWriteFinish` évite de lire un export en cours ; les sorties de l'app sont reconnues par leur nom (modèle + étiquette), leur dossier et la liste des fichiers produits.
- Dépendances du principal : en `devDependencies` (empaquetées par Vite, comme chokidar) sauf les paquets qui livrent un binaire ou un module natif.
- Les modules du principal testés par vitest (`services`, `travaux`, `fichiers`, `processus`…) n'importent pas `electron` : garder Electron dans `index.ts`, `canaux.ts`, `ipc.ts`, `fenetre.ts`, `menus.ts`, `systeme.ts`, `secrets.ts`.
- Une capture (`npm run capture`) utilise un dossier de données temporaire : elle ne voit ni les réglages ni les préréglages de l'utilisateur.

## Avant de rendre la main

- [ ] `npm run verifier` vert.
- [ ] Capture regardée : état vide, travaux en cours (`--demo`), erreur, et le catalogue si un composant a changé.
- [ ] `README.md`, ce guide et `DESIGN.md` à jour si l'usage, la structure ou le style changent.
- [ ] Commit en français.
