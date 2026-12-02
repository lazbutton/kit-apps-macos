# Guide pour les IA qui travaillent sur {{NOM}}

À lire avant toute modification. {{NOM}} est une app de bureau macOS (Electron, TypeScript, React, construite par electron-vite), dans le style graphique d'opencode, créée avec le kit. Le modèle est une **app de traitement de fichiers par lots, faite pour tourner sans surveillance** : préréglages (« modes »), zone de dépôt, file de travaux avec progression, contrôle qualité de ce qui est produit, dossier surveillé. Chaque traitement tourne dans un processus isolé, la file est gardée sur disque, et ni un plantage, ni une fermeture, ni un volume réseau qui disparaît ne fait perdre de travail. Le traitement d'exemple (copie vérifiée, archive gzip) est fait pour être remplacé.

Si `docs/SPEC.md` existe, c'est la spécification du projet. Ce guide et [`DESIGN.md`](DESIGN.md) font foi sur la pile, la structure et le style : signaler un écart avec la spécification plutôt que le trancher en silence.

## Règles absolues

1. **Français** : interface, documentation, messages, commits. Identifiants de code en ASCII sans accents (`ajouterFichiers`, `prereglageId`).
2. **La source n'est jamais modifiée.** Les sorties s'écrivent dans un fichier temporaire caché puis sont renommées (`env.sorties.preparer()`), jamais d'écrasement silencieux (`await env.sorties.reserver()` ajoute `-2`), et ce qui a été produit est **re-mesuré** (étape de vérification). « Erreur » veut dire « rien exporté ».
3. **Design system partout** : `DESIGN.md` d'abord ; aucune valeur de style hors de `src/renderer/styles/jetons.css` ; réutiliser `src/renderer/composants/` ; tout nouveau composant est montré dans le catalogue.
4. **Sécurité Electron** : interface sans Node (`contextIsolation`, `sandbox`), CSP stricte ; tout passe par le contrat `src/commun/contrat.ts` ; le principal valide chaque paramètre reçu (types, chemins absolus, chemins connus) ; les outils externes se lancent **sans shell**, avec un tableau d'arguments (`executer()`) ; aucun envoi réseau qui ne soit demandé par la fonctionnalité.
5. **Secrets** (clés d'API…) : déclarés dans `SECRETS`, chiffrés par le trousseau (`src/main/secrets.ts`), jamais renvoyés en clair à l'interface, jamais écrits dans le journal ni dans le dépôt.
6. **Ne pas contourner la solidité** : un traitement passe par `ctx`, `env.sorties` et `executer()`, jamais par `child_process` ni par une écriture directe dans le dossier de sortie ; une erreur se lève avec un message utile et un code (`ErreurTravail`). Voir « Solidité ».
7. **Vérifier** : `npm run verifier` vert (types, tests, design system) ; tout changement visible se **regarde** sur une capture (`npm run capture`) ; après un changement du traitement, de la file ou du cycle de vie, `npm run arret-brutal` vert.
8. **Un commit par fonctionnalité**, message en français.

## Carte

| Où | Quoi |
|---|---|
| `src/commun/` | partagé par le principal et l'interface (aucun import d'Electron ni de Node) |
| `src/commun/contrat.ts` | **la** liste des canaux IPC : requêtes (interface → principal) et événements (principal → interface) |
| `src/commun/types.ts` | `Travail` (état, code d'erreur, journal, essai, reprise…), `EtatFile`, `Controle`, `EtatSurveillance`, `ActionMenu` |
| `src/commun/schema.ts` | petit système de schémas : défauts, validation, types déduits, formulaires |
| `src/commun/reglages.ts` | `SCHEMA_REGLAGES` : le dialogue des réglages se construit depuis lui |
| `src/commun/prereglage.ts` | enveloppe d'un préréglage (id, nom, étiquette, intégré) et validation |
| `src/commun/format.ts` | nombres, tailles, durées à la française (`−13,9`, `12 Mo`, `32:07`, `~3 min`), `typo()` |
| `src/commun/nommage.ts` | nom et emplacement des fichiers produits (`nomDeSortie`, `phraseDestination`, `exempleSortie`) : partagés par le principal et l'interface |
| `src/commun/traitement.ts` | ⚠ **propre à l'app** : extensions acceptées, outils externes, secrets, `SCHEMA_PREREGLAGE` |
| `src/main/index.ts` | cycle de vie : instance unique, fenêtre, menus, fichiers ouverts (Finder, Dock), veille, filets de sécurité, fermeture en deux temps |
| `src/main/services.ts` | assemble les briques sans Electron (utilisé par l'app, par `cli.ts` et par les tests) |
| `src/main/canaux.ts` | implémentation des requêtes du contrat (`gerer(…)`) |
| `src/main/travaux.ts` | file d'attente : concurrence, annulation, pause, priorité, nouvelles tentatives, chien de garde, lots ; gardée dans `travaux.json` |
| `src/main/travailleurs/` | processus de traitement isolés : `pool.ts` (côté principal), `coeur.ts` (côté processus, sans Electron), `protocole.ts` (messages), `travailleur.ts` (point d'entrée), `lanceur.ts` (`utilityProcess`) |
| `src/main/environnement.ts` | ce que reçoit `traiter()` : `FonctionTraitement`, `Environnement` (réglages, sorties, binaire) |
| `src/main/erreurs.ts` | `ErreurTravail` (message, code stable, passagère ou non) et `expliquer()` (erreurs système en français) |
| `src/main/processus.ts` | `executer()` : outils externes sans shell, chacun dans son groupe de processus, lignes, annulation, délai, signes de vie ; `progressionParCle`, `lireCleValeur`, `dernierJson` |
| `src/main/gardien.ts` | gardien des outils : arrête ffmpeg & co. si l'app est tuée |
| `src/main/binaires.ts` | où trouver un outil : réglages → paquet embarqué (asar déplié) → Homebrew → PATH |
| `src/main/fichiers.ts` | entrées (dossiers parcourus, refus motivés) et sorties (modèle de nom, suffixe, écriture atomique, espace libre, registre des temporaires) |
| `src/main/surveillance.ts` | dossier surveillé : fichier stable, une seule fois, sorties ignorées, volumes réseau scrutés, reprise après une déconnexion |
| `src/main/stockage.ts` | `lireJson` / `ecrireJson` : écriture atomique, fichier illisible mis de côté (`.abime`) |
| `src/main/prereglages.ts`, `reglages.ts`, `etat.ts`, `secrets.ts`, `journal.ts`, `diagnostic.ts` | stockage dans `~/Library/Application Support/{{NOM}}/`, journal dans `~/Library/Logs/{{NOM}}/`, Aide › Copier le diagnostic |
| `src/main/traitement/` | ⚠ **propre à l'app** : `traiter()` (analyse, traitement, vérification) et `controles.ts` |
| `src/main/cli.ts` | le traitement sans interface (`npm run cli`) |
| `src/main/demo.ts` | fichiers d'exemple (`npm run demo`), dont une source qui disparaît (erreur) |
| `src/preload/index.ts` | pont : `window.api` (`appeler`, `ecouter`, `cheminDe`) — rien à changer pour ajouter un canal |
| `src/renderer/App.tsx` | fenêtre : barre latérale, centre, inspecteur (fiche du préréglage ou rapport), dialogues, toasts, actions des menus |
| `src/renderer/etat/` | état de l'interface (`app.ts` : travaux, filtres, file, préréglages, réglages… ; `toasts.ts`) |
| `src/renderer/composants/` | composants du design system (DESIGN.md § 4) |
| `src/renderer/vues/` | vues de l'app : `Centre` (en-tête, accueil), `CarteLot`, `ListeTravaux` et `LigneTravail` (file virtuelle), `Inspecteur`, `FichePrereglage`, `Rapport`, dialogues des réglages et de la surveillance, catalogue |
| `src/renderer/styles/` | `jetons.css` (valeurs), `base.css`, `composants.css`, `disposition.css` |
| `ressources/prereglages/` | ⚠ **propre à l'app** : préréglages intégrés (JSON, lecture seule) |
| `outils/` | `capture.mjs`, `verifier-design.mjs`, `arret-brutal.mjs` |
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
npm run capture -- /tmp/c.png --demo --script 'document.querySelector(".travail")?.click()'   # … avec un rapport
npm run arret-brutal         # tue l'app en plein lot, la relance, vérifie que rien n'est perdu ni ne traîne
npm run arret-brutal -- ~/Sons/long.wav        # … avec de vrais fichiers (assez longs à traiter)
npm run cli -- ~/Desktop/fichier.wav --prereglage copie [--sortie dossier] [--json]
npm run cli -- --liste       # préréglages disponibles
npm run paquet               # dist/{{NOM}}-<version>-arm64.dmg (paquet:app : l'app seule, plus rapide)
```

`KIT_DONNEES=dossier` impose le dossier de données (même pour une capture) : c'est ainsi qu'`arret-brutal` relance l'app sur la file qu'elle a laissée.

## Changer le traitement (la première chose à faire)

Le traitement d'exemple se remplace en trois endroits ; la file, les processus isolés, la progression, le nommage des sorties, le rapport, la surveillance et toute l'interface suivent sans autre changement.

1. **`src/commun/traitement.ts`** : `EXTENSIONS` (ex. `["mp3", "wav", "aiff", "m4a", "flac"]`), `DESCRIPTION_ENTREES`, `BINAIRES` (ex. ffmpeg et ffprobe), `SECRETS`, `SCHEMA_PREREGLAGE` (ce que contient un préréglage : l'éditeur de l'inspecteur se construit depuis lui), `JETONS_NOM`.
2. **`src/main/traitement/index.ts`** : `traiter(ctx, prereglage, env)` en trois étapes, et **`controles.ts`** (une fonction pure par règle, testée).
3. **`ressources/prereglages/*.json`** : les préréglages intégrés (un test vérifie qu'ils sont valides).

Puis adapter `traitement.test.ts` (tests de bout en bout sur des fichiers de référence), `demo.ts` (des fichiers que le nouveau traitement accepte) et le catalogue si l'affichage change ; lancer `npm run arret-brutal`.

**Ce que voit l'utilisateur** : l'interface explique chaque fichier avec ce que le traitement lui donne, il faut donc l'écrire pour lui.

| Le traitement fournit | Il apparaît |
|---|---|
| `ctx.etape("traitement", "Rendu WAV 1/2")` | sous le nom du fichier pendant le calcul, et dans l'encadré du rapport |
| `ctx.info("Durée", "32:07", { ligne: true })` | après la taille, sous le nom : une ou deux valeurs courtes au plus (sinon, sans `ligne`, dans le rapport seulement) |
| `resume` du résultat | sous le nom d'un fichier prêt (mono) et dans l'encadré vert : des mesures, courtes (« −13,9 → −23,0 LUFS · pic −9,8 dBFS ») |
| premier contrôle `attention` (`libelle`, `mesure`, `detail`) | sous le nom d'un fichier à vérifier : « Pic vrai : −0,6 dBTP — limiteur appliqué, vérifiez à l'écoute » ; tous dans l'encadré jaune |
| message de `ErreurTravail` | sous le nom, en rouge, et dans l'encadré « Rien n'a été produit » : ce qui s'est passé, puis quoi faire |
| `etiquette` et modèle de nom des réglages | dans l'exemple de nom (accueil, fiche du préréglage, réglages) |

Dans `traiter()` :

```ts
ctx.etape("analyse", "Mesure");                 // En attente → Analyse… (barre indéterminée)
ctx.info("Durée", dureeMedia(secondes), { ligne: true });   // rapport + ligne de la file
const res = await executerOuEchouer(env.binaire("ffmpeg"), {
  args: ["-hide_banner", "-nostats", "-i", entree, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
  signal: ctx.signal,                           // annulation : l'outil et ses sous-processus sont arrêtés
});
const mesure = dernierJson(res.erreurs);        // dernier bloc { … } de stderr
if (!mesure) throw new ErreurTravail("Mesure de loudness illisible : le fichier est-il bien audio ?", "MESURE");

ctx.etape("traitement", "Rendu WAV 1/2");       // Traitement 42 % (ctx.progression)
const chemin = await env.sorties.reserver(dossierDeSortie(entree, r.sortie), nomDeSortie(r.sortie.modele, {…}), ".wav", r.sortie.conflit);
const ecriture = await env.sorties.preparer(chemin, { tailleEstimee: octets });   // ESPACE s'il manque de la place
ctx.siEchec(ecriture.abandonner);               // échec ou annulation : le temporaire est supprimé
await executerOuEchouer(ffmpeg, {
  args: [..., "-progress", "pipe:1", "-nostats", ecriture.temporaire],
  signal: ctx.signal,
  surLigne: progressionParCle("out_time_us", duree * 1e6, ctx.progression),   // lignes « cle=valeur »
});
await ecriture.finaliser();                     // renommage atomique vers le nom réservé
ctx.journal("limiteur appliqué : −0,8 dB");     // une décision ou un avertissement, gardé dans le rapport

ctx.etape("verification");                      // re-mesurer la sortie, comparer à la cible
return { sorties, controles: [controleNiveau(…), controlePic(…)], resume: "−13,9 → −23,0 LUFS · pic −9,8 dBFS" };
```

## Solidité

Ce que le modèle garantit, et ce qu'il attend du traitement pour le garantir.

| Garantie | Comment | À respecter dans le traitement |
|---|---|---|
| Un traitement qui plante (erreur native, boucle infinie, mémoire) n'atteint ni l'app ni les autres travaux | chaque travail tourne dans un processus isolé (`utilityProcess`), réutilisé puis renouvelé tous les 25 travaux ; s'il meurt : erreur `ARRET_BRUTAL` (retentée comme une erreur passagère), temporaires supprimés, noms libérés | `src/main/traitement/` et ce qu'il importe n'importent **pas** `electron` ; aucun état global d'un travail à l'autre ; `console.log` y finit dans le journal de l'app (`[traitement sortie]`) |
| Annuler arrête vraiment | `ctx.signal`, puis le processus est tué au bout de 5 s s'il ne répond pas, avec les groupes de processus de ses outils | passer `signal: ctx.signal` à chaque `executer()`, le vérifier dans les boucles longues |
| Rien n'est perdu à la fermeture ni à un plantage de l'app | file écrite dans `travaux.json` (au plus une fois par seconde), travaux interrompus remis en attente et repris au lancement (« repris ») ; confirmation pour quitter seulement si des fichiers sont en cours, jamais à l'extinction du Mac | rien : un travail repris recommence du début, il doit donc être rejouable |
| Aucun fichier partiel ne reste | temporaire caché, noté sur disque (`temporaires.json`) **avant** d'être créé, supprimé à l'échec, à l'annulation, et au lancement suivant après un arrêt brutal | toujours écrire via `env.sorties.preparer()` |
| Aucun outil orphelin | chaque outil a son groupe de processus ; le gardien (`gardien.ts`) les arrête si l'app est tuée | lancer les outils avec `executer()` / `executerOuEchouer()` |
| Un outil bloqué ne bloque pas la file | chien de garde : sans signe de vie pendant `traitement.inactiviteMin` (30 min), erreur `INACTIVITE` ; toute sortie d'un outil, étape, progression ou ligne de journal compte | dans un long calcul silencieux, appeler `ctx.battement()` ; donner un `delaiMs` aux outils qui ne doivent jamais durer |
| Les erreurs passagères se réparent seules | erreur passagère (volume réseau, fichier occupé : `EBUSY`, `ETIMEDOUT`, `ECONNRESET`, `ESTALE`, `EIO`…) retentée après 2 s, puis 4 s, 8 s… (`traitement.tentatives`, 2 par défaut) ; « Nouvel essai… » dans la file | `throw new ErreurTravail("Serveur indisponible.", "RESEAU", { transitoire: true })` pour vos propres cas |
| Chaque erreur est compréhensible | message en français qui nomme le fichier et dit quoi faire, code stable (`ENOENT`, `ESPACE`, `OUTIL`, `DELAI_OUTIL`, `OUTIL_ABSENT`…), journal du travail dans le rapport | `throw new ErreurTravail("Le fichier n'est pas un enregistrement audio.", "FORMAT")` plutôt qu'une `Error` anonyme ; `ctx.journal()` pour ce qui aide à comprendre |
| Le disque plein est annoncé avant d'écrire | `preparer(chemin, { tailleEstimee })` vérifie l'espace libre (marge de 50 Mo) : erreur `ESPACE` | donner une estimation de la taille produite |
| Le dossier surveillé tient des semaines | fichier lu une fois stable, une seule fois (mémoire `surveillance.json`) ; volumes réseau scrutés toutes les 2 s ; dossier disparu : signalé, puis reprise seule à son retour avec ce qui est arrivé entre-temps ; au lancement, reprise (même si le volume n'est pas encore monté) et traitement des fichiers arrivés pendant la fermeture | ne pas écrire de sorties qui ressemblent à des entrées (le modèle de nom et le sous-dossier de sortie les font reconnaître) |
| Le Mac ne s'endort pas pendant un lot | `powerSaveBlocker` tant qu'il reste du travail (`traitement.veille`) | rien |
| L'interface peut planter sans conséquence | elle est rechargée (trois fois par minute au plus) ; la file vit dans le principal | rien |

## Recettes

- **Ajouter un canal IPC** : signature dans `Requetes` (ou `Evenements`) et dans `REQUETES` (ou `EVENEMENTS`) de `src/commun/contrat.ts` ; implémentation dans `src/main/canaux.ts` avec `gerer("domaine:action", …)` en validant les paramètres (`texte()`, `textes()`, `cheminAbsolu()`) et en levant des `Error` au message utile en français ; appel dans l'interface : `const r = await appeler("domaine:action", …); if (!r) return;` (l'erreur est déjà affichée en toast). Événement : `emettre(…)` dans le principal, `useEvenement(…)` dans un composant.
- **Ajouter un réglage** : un champ dans `SCHEMA_REGLAGES` (libellé, défaut, bornes, aide ; `optionnel` + `actifParDefaut` pour un réglage qu'on peut couper) ; il apparaît dans le dialogue ; le principal le lit avec `services.reglages.lire()` ; le processus de traitement le reçoit dans `env.reglages` à chaque travail.
- **Signaler une erreur claire** : `throw new ErreurTravail(message, "CODE")` ; le code (majuscules, stable) apparaît dans le rapport et le diagnostic ; `{ transitoire: true }` si réessayer a des chances de réussir.
- **Ajouter un champ à `Travail`** : le type dans `src/commun/types.ts`, une valeur par défaut dans `normaliser()` de `travaux.ts` (les `travaux.json` d'une version précédente n'ont pas le champ), le travail factice du catalogue.
- **Embarquer un outil (ex. ffmpeg)** : `npm i ffmpeg-static ffprobe-static` (en `dependencies` : ils ne doivent pas être empaquetés par Vite) ; dans `BINAIRES` : `ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] }`, `ffprobe: { libelle: "ffprobe", embarque: "ffprobe-static", champ: "path", systeme: ["ffprobe"] }` ; décommenter `asarUnpack` dans `electron-builder.yml` (le chemin `app.asar` → `app.asar.unpacked` est corrigé par `binaires.ts`). Licence : ffmpeg est LGPL ou GPL selon le build, à vérifier avant de diffuser l'app.
- **Ajouter une règle de contrôle qualité** : une fonction pure dans `src/main/traitement/controles.ts` qui rend un `Controle` (`ok`, `info`, `attention` exporté mais à vérifier, `erreur` rien exporté), un test, puis l'appeler dans l'étape de vérification. Le pire niveau donne l'état du travail.
- **Ajouter une action de menu** : la valeur dans `ActionMenu` (`src/commun/types.ts`), l'élément dans `src/main/menus.ts` (`action("…")` + raccourci), le cas dans le `switch` de `App.tsx`.
- **Ajouter un composant** : `src/renderer/composants/` + classes dans `composants.css` (jetons seulement) + ligne dans DESIGN.md § 4 + exemple dans `vues/Catalogue.tsx`.
- **Adapter la mise en page** : la barre latérale (⌃⌘S) et l'inspecteur (⌘I) se masquent ; pour 2 à 4 modes fixes, un `<Segment>` dans l'en-tête du centre peut remplacer le sélecteur et la liste des préréglages ; une petite fenêtre se règle dans `src/main/fenetre.ts` (`TAILLE`). Garder les trois réponses visibles : avec quoi, où vont les fichiers, où en est le lot (DESIGN.md § 3).

## Pièges connus

- Le traitement tourne dans un **autre processus** : il ne voit ni Electron ni l'état du principal ; `ctx.travail` est une copie ; tout passe par `ctx` et `env` (`env.sorties.reserver()` est un appel au principal, d'où le `await`). Pour déboguer dans le principal : réglage Avancé › « Processus séparé » désactivé.
- Le point d'entrée du processus de traitement est importé avec `?modulePath` (`lanceur.ts`) : electron-vite le construit à part, dans `out/main/chunks/`. Les types viennent de `electron-vite/node` (`tsconfig.node.json`).
- Ne jamais lancer un outil avec `child_process` directement : sans `executer()`, ni l'annulation, ni le chien de garde, ni le gardien ne le connaissent, et il survit à un arrêt brutal.
- Ne jamais écrire un fichier d'état à la main : `ecrireJson()` (atomique). Un enregistrement regroupé s'écrit au plus une fois par intervalle, au premier changement : ne pas le repousser à chaque changement, il ne s'écrirait jamais pendant un lot.
- Quitter : jamais `app.exit()` (il saute la fermeture des services : processus de traitement orphelins, file non enregistrée) ; `app.quit()` passe par `before-quit`.
- Fichier déposé : `File.path` n'existe plus, utiliser `api.cheminDe(fichier)` (`webUtils.getPathForFile`).
- Le pont tourne dans le bac à sable : il n'importe que `electron` et du code empaqueté, aucun module Node.
- Lancée depuis le Finder, l'app a un PATH réduit : `resoudreBinaire()` cherche aussi dans `/opt/homebrew/bin` et `/usr/local/bin`.
- ffmpeg `-progress pipe:1` : `out_time_ms` est aussi en microsecondes ; mesurer la loudness **après** la préparation des canaux (un mono dupliqué en stéréo mesure 3 dB de plus).
- Le fichier temporaire d'une sortie (`.nom.partiel-1a2b3c4d.wav`) garde l'extension finale : ffmpeg y devine le format ; sinon passer `-f wav`.
- Dossier surveillé : sur un volume réseau (SMB, AFP, NFS…), macOS ne signale pas les changements, d'où la scrutation (`surveillance.scrutation`) ; un fichier n'est lu qu'après `surveillance.stabiliteS` secondes sans changement de taille ; les sorties de l'app sont reconnues par leur nom (modèle + étiquette), leur dossier et la liste des fichiers produits.
- Dépendances du principal : en `devDependencies` (empaquetées par Vite, comme chokidar) sauf les paquets qui livrent un binaire ou un module natif.
- Les modules du principal testés par vitest (`services`, `travaux`, `travailleurs/pool`, `fichiers`, `processus`, `gardien`…) n'importent pas `electron` : garder Electron dans `index.ts`, `canaux.ts`, `ipc.ts`, `fenetre.ts`, `menus.ts`, `systeme.ts`, `secrets.ts`, `diagnostic.ts`, `travailleurs/lanceur.ts`.
- Une capture (`npm run capture`) utilise un dossier de données temporaire : elle ne voit ni les réglages ni les préréglages de l'utilisateur (sauf avec `KIT_DONNEES`).

## Avant de rendre la main

- [ ] `npm run verifier` vert.
- [ ] Capture regardée : état vide, travaux en cours (`--demo`, qui montre aussi une erreur), et le catalogue si un composant a changé.
- [ ] `npm run arret-brutal` vert si le traitement, la file ou le cycle de vie ont changé.
- [ ] `README.md`, ce guide et `DESIGN.md` à jour si l'usage, la structure ou le style changent.
- [ ] Commit en français.
