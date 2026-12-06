# Guide pour les IA qui travaillent sur {{NOM}}

À lire avant toute modification. {{NOM}} est une app de bureau macOS (Electron, TypeScript, React, construite par electron-vite), sombre et minimaliste dans le style graphique d'opencode, créée avec le kit. Le kit lui donne trois couches :

- **le cœur** : fenêtre, menus, réglages, canaux IPC sécurisés, journal, diagnostic, cycle de vie, design system et catalogue des composants. Il est le même pour toutes les apps ;
- **les briques** (`src/briques/`) : des fonctionnalités complètes et testées, prêtes à brancher — file de travaux, préréglages, fichiers, outils externes, processus isolés, dossier surveillé, secrets, aperçus de fichiers, écoute audio ;
- **l'app** (`src/app/`) : ce qui est propre à {{NOM}}. **Vierge au départ** : construire l'app, c'est l'écrire ici en composant les composants du cœur et les briques utiles.

Si `docs/SPEC.md` existe, c'est la spécification du projet. Ce guide et [`DESIGN.md`](DESIGN.md) font foi sur la pile, la structure et le style : signaler un écart avec la spécification plutôt que le trancher en silence. Pour s'inspirer, deux apps complètes (voir « Partir d'un exemple ») : [`exemples/traitement-par-lots`](exemples/traitement-par-lots/LISEZMOI.md) et [`exemples/bibliotheque-audio`](exemples/bibliotheque-audio/LISEZMOI.md).

## Règles absolues

1. **Français** : interface, documentation, messages, commits. Identifiants de code en ASCII sans accents (`ajouterFichiers`, `prereglageId`).
2. **Chaque chose dans sa couche.** Ce qui est propre à l'app va dans `src/app/`. Le cœur et les briques ne changent que pour une raison générale (un défaut, un manque utile à d'autres apps), et alors proprement : tests, catalogue, guides. Une brique n'importe jamais `@app` ; le cœur seulement par ses points de contact (`contrat`, `reglages`, `creerApp`, `moduleApp`).
3. **Design system partout** : `DESIGN.md` d'abord ; aucune valeur de style hors de `src/renderer/styles/jetons.css` ; réutiliser les composants du cœur (`src/renderer/composants/`) et des briques ; tout nouveau composant se montre dans le catalogue.
4. **Sécurité Electron** : interface sans Node (`contextIsolation`, `sandbox`), servie par `app://interface/` (jamais en `file://` : elle ne voit que son propre dossier), CSP stricte ; tout passe par le contrat IPC ; le principal valide chaque paramètre reçu (`texte()`, `textes()`, `cheminAbsolu()`) ; un outil externe se lance **sans shell** (brique `outils-externes`) ; aucun envoi réseau qui ne soit demandé par la fonctionnalité.
5. **Secrets** (clés d'API…) : brique `secrets` (trousseau macOS), jamais renvoyés en clair à l'interface, jamais écrits dans le journal ni dans le dépôt.
6. **Ne rien perdre, ne rien abîmer** : les données de l'utilisateur s'écrivent avec `ecrireJson()` (atomique) dans `ctx.donnees` ; un fichier de l'utilisateur ne se modifie jamais en place (brique `fichiers`) ; une erreur se lève avec un message utile et un code (`ErreurApp`).
7. **Vérifier** : `npm run verifier` vert (types, tests, design system) ; tout changement visible se **regarde** sur une capture (`npm run capture`) ; le travail long ou le cycle de vie se vérifient aussi par un arrêt brutal (voir la brique `file-de-travaux`).
8. **Un commit par fonctionnalité**, message en français.

## Les trois couches

| Couche | Où | Alias | Rôle |
|---|---|---|---|
| Cœur, partagé | `src/commun/` | `@commun` | contrat IPC, schémas (réglages, formulaires), format français, types du cœur ; ni Electron ni Node |
| Cœur, principal | `src/main/` | `@principal` | cycle de vie, fenêtre, menus, canaux du cœur, réglages, mémoire, journal, erreurs, stockage |
| Cœur, interface | `src/renderer/` | `@interface` | racine, composants du design system, magasins du cœur, dialogue des réglages, catalogue, styles |
| Pont | `src/preload/` | | `window.api` (`appeler`, `ecouter`, `cheminDe`) : rien à changer pour ajouter un canal |
| Briques | `src/briques/<brique>/{commun,main,renderer}` | `@briques` | une fonctionnalité réutilisable, avec son contrat, ses réglages, ses composants, ses tests et son `LISEZMOI.md` ; compilée et testée même quand l'app ne la branche pas |
| App | `src/app/{commun,main,renderer}` | `@app` | ⚠ propre à {{NOM}} : son contrat, ses réglages, `creerApp` (principal), `moduleApp` (interface), ses vues |

Le cœur appelle l'app par quatre points de contact, tous dans `src/app/` :

| Point de contact | Fichier | Ce que l'app y met |
|---|---|---|
| Contrat IPC | `commun/contrat.ts` | `RequetesApp`, `EvenementsApp` (les siens et ceux des briques branchées) et leurs listes |
| Réglages | `commun/reglages.ts` | `SCHEMA_REGLAGES` : le dialogue des réglages (⌘,) se construit depuis lui |
| Principal | `main/index.ts` | `creerApp(ctx)` → crochets : menus, activité, diagnostic, fermeture… (`src/main/hote.ts`) |
| Interface | `renderer/index.tsx` | `moduleApp` : `App`, chargement, abonnements, actions de menu, fichiers ouverts, réglages, catalogue (`src/renderer/hote.ts`) |

## Construire l'app (la première chose à faire)

1. **Comprendre** : lire `docs/SPEC.md` ; choisir le gabarit d'écran (DESIGN.md § 3) et les briques utiles (tableau ci-dessous, puis leur `LISEZMOI.md`). Ouvrir le catalogue (Présentation › Catalogue des composants et des briques, ⇧⌘K, ou `npm run capture -- /tmp/c.png --catalogue`) pour voir ce qui existe. **Si l'app ressemble à un exemple, partir de lui** (ci-dessous) plutôt que de l'app vierge.
2. **Données et canaux** : les types partagés dans `src/app/commun/` ; les canaux dans `src/app/commun/contrat.ts` ; les services dans `src/app/main/` (logique pure, **sans Electron** : testable par vitest), assemblés dans `creerApp`, qui inscrit les gestionnaires (`ctx.gerer`) et branche les canaux des briques.
3. **Interface** : `App` compose `Disposition` (barre latérale, `Principal`, inspecteur) ; l'état dans des magasins (`creerMagasin`, `useMagasin`) de `src/app/renderer/etat.ts`, chargés et abonnés par `moduleApp.charger` / `moduleApp.brancher` ; les vues dans `src/app/renderer/vues/`.
4. **Réglages, menus, Dock** : `SCHEMA_REGLAGES` ; les menus de l'app et ses panneaux dans `creerApp` → `menus`, leurs actions dans `moduleApp.surAction` ; ce que fait l'app (`activite` : pastille et barre du Dock, veille, confirmation pour quitter).
5. **Catalogue et tests** : les vues de l'app dans `moduleApp.catalogue` (avec des données factices) ; des tests `*.test.ts` à côté des services ; des captures regardées.

L'app vierge (`src/app/`) montre la forme minimale ; les exemples montrent une app réelle, fichier par fichier.

### Partir d'un exemple

| Exemple | Pour une app qui… | Briques |
|---|---|---|
| [`traitement-par-lots`](exemples/traitement-par-lots/LISEZMOI.md) | transforme des fichiers sans surveillance : file, préréglages, dossier surveillé, rapport | file-de-travaux, prereglages, fichiers, outils-externes, processus-isoles, surveillance |
| [`bibliotheque-audio`](exemples/bibliotheque-audio/LISEZMOI.md) | suit des dossiers et montre ce qu'elle y trouve : liste au clavier, recherche, fiche, préécoute avec forme d'onde (bibliothèque de sons, de projets, de photos…) | apercus, ecoute, outils-externes |

À la création : `nouveau-projet.sh "Nom" --exemple <nom>`. Dans un projet déjà créé (les exemples y sont copiés, noms déjà remplacés) : `rm -rf src/app && cp -R exemples/<nom>/src/app src/app`, plus ses `ressources/` et `outils/` s'il en a, et les scripts de son `scripts.json` dans `package.json` ; puis `npm run verifier`. Ensuite, renommer et retailler : ce qui porte ⚠ est propre à l'exemple.

## Les briques

| Brique | Ce qu'elle apporte | Dépend de |
|---|---|---|
| [`file-de-travaux`](src/briques/file-de-travaux/LISEZMOI.md) | traiter des éléments par lots sans surveillance : file persistante, progression, annulation, pause, priorité, nouvelles tentatives, chien de garde, contrôles qualité, rapport ; carte du lot, file virtuelle, rapport | fichiers, prereglages, outils-externes |
| [`prereglages`](src/briques/prereglages/LISEZMOI.md) | « modes » nommés : intégrés (lecture seule) ou personnels, paramètres décrits par un schéma de l'app ; liste, sélecteur, fiche éditable | — |
| [`fichiers`](src/briques/fichiers/LISEZMOI.md) | entrées (dossiers parcourus, refus motivés) et sorties sûres (modèle de nom, suffixe, écriture atomique, espace disque, temporaires nettoyés) ; où vont les fichiers, dit en clair | — |
| [`outils-externes`](src/briques/outils-externes/LISEZMOI.md) | lancer ffmpeg & co. sans shell (annulation, délai, progression), les trouver (réglages, embarqués, Homebrew), gardien des outils orphelins | — |
| [`processus-isoles`](src/briques/processus-isoles/LISEZMOI.md) | chaque traitement dans un processus à part (`utilityProcess`) : un plantage n'atteint pas l'app | file-de-travaux, fichiers, outils-externes |
| [`surveillance`](src/briques/surveillance/LISEZMOI.md) | dossier surveillé : fichier stable, une seule fois, volumes réseau, reprise après déconnexion et au lancement | prereglages |
| [`secrets`](src/briques/secrets/LISEZMOI.md) | clés d'API chiffrées par le trousseau, saisies dans les réglages, jamais renvoyées en clair | — |
| [`apercus`](src/briques/apercus/LISEZMOI.md) | montrer à l'interface des fichiers du disque (image, son, vidéo) par des adresses `apercu://`, seulement ceux que l'app connaît ; plages d'octets, conversion à la volée | — |
| [`ecoute`](src/briques/ecoute/LISEZMOI.md) | préécouter des sons : lecteur (Espace, ← →), forme d'onde gardée sur disque, formats refusés par Chromium convertis (afconvert), anneau d'écoute ; barre du lecteur | apercus, outils-externes |

**Brancher une brique** (son `LISEZMOI.md` donne le code exact) :

1. **commun** : son contrat dans `src/app/commun/contrat.ts` (`extends RequetesBrique`, `...REQUETES_BRIQUE`) ; sa section de réglages dans `SCHEMA_REGLAGES` ;
2. **principal** : ses services dans `creerApp` (avec `ctx.donnees`, `ctx.reglages`, `ctx.etat`), `brancherCanaux…()`, et ce qu'elle apporte aux crochets (`activite`, `diagnostic`, `fermer`) ;
3. **interface** : `charger…()` dans `moduleApp.charger`, `brancher…()` dans `moduleApp.brancher`, ses composants dans les vues ;
4. `npm run verifier`, une capture, et la brique dans le tableau de `README.md` si l'app l'utilise.

Une brique s'adresse à ses propres canaux avec `gererDe<RequetesBrique>()` / `emettreDe<…>()` (principal) et `appelerDe<…>()` / `ecouterDe<…>()` (interface) : elle compile même quand l'app ne la branche pas.

## Carte du cœur

| Où | Quoi |
|---|---|
| `src/commun/contrat.ts` | contrat IPC du cœur (`app:*`, `reglages:*`, `dialogue:choisir`, `systeme:*`, `journal:montrer` ; événements `reglages:maj`, `fichiers:ouverts`, `menu`), réuni avec celui de l'app |
| `src/commun/schema.ts` | petit système de schémas : défauts, validation (messages en français), types déduits (`Valeur<typeof S>`), formulaires |
| `src/commun/raccourcis.ts` | `symbolesRaccourci("CmdOrCtrl+Shift+O")` → « ⇧⌘O » (palette, aides) |
| `src/commun/format.ts` | nombres, tailles, durées, dates à la française (`−13,9`, `12 Mo`, `32:07`, `~3 min`, `il y a 5 h` avec `depuis()`), `pluriel()`, `cheminCourt()`, `typo()` |
| `src/commun/types.ts` | `InfosApp`, `ElementMenu`, `Niveau` |
| `src/main/index.ts` | cycle de vie : instance unique, fenêtre, menus, fichiers ouverts (Finder, Dock), veille, filets de sécurité, fermeture en deux temps ; appelle `creerApp` |
| `src/main/hote.ts` | `ContexteApp` (ce que l'app reçoit) et `CrochetsApp` (ce qu'elle rend) |
| `src/main/ipc.ts` | `gerer`, `emettre`, `gererDe`, `emettreDe` ; validation des paramètres (`texte`, `textes`, `cheminAbsolu`) ; expéditeur vérifié (origine exacte de l'interface ou du serveur de dev) |
| `src/main/protocoles.ts`, `adresse-interface.ts` | l'interface construite servie par `app://interface/` (seulement les fichiers de `out/renderer`) ; `declarerSchema()` : les protocoles des briques (`apercu://`), inscrits par le cœur en un seul appel |
| `src/main/canaux.ts`, `menus.ts`, `modele-menus.ts`, `fenetre.ts`, `systeme.ts` | canaux du cœur, barre de menus (celle de l'app incluse ; `modele-menus.ts` : la même liste pour la barre et pour la palette ⌘K, conflits de raccourcis signalés au journal), fenêtre (position mémorisée, capture), notification, Dock, menu contextuel (posé sous un bouton ou une ligne) |
| `src/main/reglages.ts`, `etat.ts`, `stockage.ts` | `MagasinReglages` (validé par `SCHEMA_REGLAGES`), `MagasinEtat` (mémoire entre deux lancements), `ecrireJson` / `lireJson` (écriture atomique, fichier abîmé mis de côté) |
| `src/main/erreurs.ts`, `journal.ts`, `diagnostic.ts` | `ErreurApp` (message, code, passagère ou non), `expliquer()` (erreurs système en français) ; journal dans `~/Library/Logs/{{NOM}}/` (`{{NOM}} (dev)` depuis le projet) ; Aide › Copier le diagnostic |
| `src/renderer/Racine.tsx`, `hote.ts` | racine de l'interface : charge le cœur et l'app, actions de menu du cœur, catalogue, réglages, toasts ; `ModuleApp` |
| `src/renderer/api.ts` | `appeler()` (erreur affichée en toast, `null`), `ecouter()`, `useEvenement()`, `appelerDe()`, `ecouterDe()` |
| `src/renderer/etat/` | `magasin.ts` (`creerMagasin`, `creerMagasinMemorise` avec `valider`, `useMagasin`), `coeur.ts` (infos, réglages, vue, panneaux, `ouvrirReglages()`), `toasts.ts` (`toast()`, `fermerToast()`), `confirmations.ts` (`confirmer()`, `demanderConfirmation()` : alerte avant une action destructrice) |
| `src/renderer/composants/` | composants du design system (DESIGN.md § 4) : mise en page (`Disposition.tsx` : panneaux redimensionnables), palette de commandes (`Palette.tsx`), fil d'Ariane, dialogue et confirmation, toasts, champs (`Champs.tsx`, `Cases.tsx`, `Etiquettes.tsx`, `BoutonMenu.tsx`, `liaisonChamp.ts`), listes virtuelles au clavier (`Lignes.tsx`, `Tableau.tsx`, `virtuel.ts`), squelette, recherche, fiche (`Fiche.tsx` : en-tête renommable, `ListeInfos`), chiffres clés, forme d'onde, touches (`Touche.tsx`)… ; leur logique pure est dans des `.ts` testés à côté (`saisieNombre.ts`, `tri.ts`, `commandes.ts`…) |
| `src/renderer/vues/` | `Catalogue.tsx` (composants, gabarits, briques, vues de l'app ; les exemples des composants sont rangés par famille dans `vues/catalogue/`), `DialogueReglages.tsx` |
| `src/renderer/styles/` | `jetons.css` (valeurs), `base.css`, `composants.css`, `disposition.css` ; une brique ou l'app ajoutent leur feuille à côté de leurs composants |
| `outils/` | `capture.mjs`, `verifier-design.mjs`, `icone.mjs` (build/icon.svg → icon.png), `installer.mjs` (l'app dans /Applications) |
| `exemples/` | apps complètes, non compilées ici, pour s'inspirer (`nouveau-projet.sh --exemple` en part) |

## Le contrat entre le cœur et l'app

**Principal** — `creerApp(ctx)` reçoit :

| `ctx.` | |
|---|---|
| `donnees` | dossier des données : `~/Library/Application Support/{{NOM}}/` pour l'app installée, `… /{{NOM}} (dev)/` pour `npm run dev`, `start`, `demo` (jamais les données ni le verrou d'instance de l'app installée), temporaire pour une capture, `KIT_DONNEES` s'il est donné |
| `reglages` | `lire()`, `ecrire(maj)`, `surChangement(fn)` |
| `etat` | mémoire entre deux lancements : `lire<T>(cle)`, `ecrire(cle, valeur)` |
| `gerer`, `emettre` | inscrire une requête de l'interface ; envoyer un événement |
| `fenetre()`, `notifier(titre, corps)`, `signalerActivite()` | la fenêtre ; une notification (fenêtre au second plan) ; relire `activite()` |
| `persister`, `capture`, `demo` | écrire sur disque ou non (capture), outils de développement |

et rend ses crochets, tous facultatifs : `menus` (`fichier`, `menus`, `presentation`, `panneaux`), `surPret`, `activite()` (`enCours` : confirmation pour quitter ; `garderEveille`, `pastille`, `avancement` du Dock), `cheminConnu(chemin)` (ce que l'interface peut montrer dans le Finder), `diagnostic()`, `fermer()` (8 s au plus : au-delà, ou s'il échoue, le cœur consigne et quitte quand même).

**Interface** — `moduleApp` : `App` (obligatoire), `charger`, `brancher`, `surAction(action)`, `surFichiersOuverts(chemins)`, `reglages` (`apres`, `sections`, `outils`), `catalogue`.

## Commandes

```sh
npm run dev                  # développement (rechargement à chaud de l'interface)
npm start                    # l'app construite, comme une fois empaquetée
npm run demo                 # démonstration (KIT_DEMO=1 : l'app décide de ce qu'elle montre)
npm run verifier             # types + tests + design system : doit être vert
npm run capture -- /tmp/c.png                  # capture de la fenêtre (données temporaires)
npm run capture -- /tmp/c.png --demo           # … en démonstration
npm run capture -- /tmp/c.png --catalogue      # … du catalogue des composants et des briques
npm run capture -- /tmp/c.png --script 'document.querySelector(".liste li")?.click()'   # … après un script
npm run paquet               # dist/{{NOM}}-<version>-arm64.dmg (paquet:app : l'app seule, plus rapide)
npm run icone                # build/icon.svg → build/icon.png (-- --modele : un modèle à retoucher)
npm run installer            # construit, quitte proprement l'app ouverte, la remplace dans /Applications, la relance (-- --dock)
```

Options de capture : `--attente ms`, `--taille LxH`, `--sans-build`. `KIT_DONNEES=dossier` impose le dossier de données (même pour une capture). Le `--script` s'exécute dès que la page est chargée, souvent avant les données : l'envelopper dans `setTimeout(() => …, 300)`, et viser les éléments par leurs classes (`document.querySelectorAll(".lignes .ligne")[1]?.click()`).

## Recettes

- **Ajouter un canal IPC** : signature dans `RequetesApp` (ou `EvenementsApp`) et nom dans `REQUETES_APP` (ou `EVENEMENTS_APP`) de `src/app/commun/contrat.ts` ; dans `creerApp` : `ctx.gerer("notes:lister", (_e, filtre) => …)` en validant les paramètres (`texte()`, `textes()`, `cheminAbsolu()` de `@principal/ipc`) et en levant des `Error` au message utile en français ; dans l'interface : `const r = await appeler("notes:lister", …); if (!r) return;` (l'erreur est déjà affichée en toast). Événement : `ctx.emettre(…)` dans le principal, `ecouter(…)` dans `moduleApp.brancher` ou `useEvenement(…)` dans un composant.
- **Ajouter un réglage** : un champ dans `SCHEMA_REGLAGES` (libellé, défaut, bornes, aide ; `optionnel` + `actifParDefaut` pour un réglage qu'on peut couper) ; il apparaît dans le dialogue ; le principal le lit avec `ctx.reglages.lire()`, l'interface avec `useMagasin(reglages)`.
- **Mémoriser entre deux lancements** : dans le principal, `ctx.etat.ecrire("derniereVue", …)` / `ctx.etat.lire<…>("derniereVue")` ; une préférence d'affichage de l'interface : `creerMagasinMemorise("cle", defaut, { valider })` (une valeur relue illisible ou d'une autre forme revient au défaut).
- **Garder des données** (notes, historique…) : un fichier JSON par collection dans `ctx.donnees`, écrit avec `ecrireJson()` (atomique) et relu avec `lireJson()` en réparant ce qui manque ; un enregistrement regroupé au plus une fois par seconde pour ce qui change souvent.
- **Confirmer une action destructrice** : `if (!(await confirmer({ titre: "Supprimer « Radio » ?", message: "Le préréglage sera supprimé. Cette action est définitive.", action: "Supprimer", danger: true }))) return;` (`@interface/etat/confirmations`) ; jamais une confirmation dessinée à la main. Le message dit ce qui va se passer et si c'est réversible ; si ce qu'il annonce change pendant l'attente (un compte), `demanderConfirmation()` et sa poignée (`modifier`, `retirer`). Une même commande demande la même confirmation partout : bouton, menu, palette (« Tout annuler » de la file : `confirmerAnnulerTout()`).
- **Signaler une erreur claire** : `throw new ErreurApp("Le fichier n'est pas un enregistrement audio.", "FORMAT")` ; le code (majuscules, stable) apparaît dans les rapports et le diagnostic ; `{ transitoire: true }` si réessayer a des chances de réussir. Dans l'interface : `toast(message, "erreur")`.
- **Ouvrir un dialogue** : `<Dialogue titre="…" onFermer={…} onValider={enregistrer} pied={…}>` (Entrée valide hors d'une zone de texte, ⌘ Entrée partout ; le focus y reste puis revient ; `data-focus-initial` sur l'élément qui doit le prendre ; `banniere` pour une erreur qui reste visible ; `etroit` pour une alerte). Un raccourci global de l'app (écouteur `keydown` sur `window`) ne fait rien tant que `dialogueOuvert()` est vrai.
- **Un message qui doit rester** : `const id = toast("…", "info", { duree: null })` puis `fermerToast(id)` ; les autres partent seuls (erreur 12 s, sinon 4,5 s, en pause au survol et au focus).
- **Ajouter une action de menu** : dans `creerApp` → `menus.fichier` / `menus.menus` / `menus.presentation` : `{ libelle: "Nouvelle note", raccourci: "CmdOrCtrl+N", action: "nouvelle-note" }` ; dans `moduleApp.surAction` : le cas `"nouvelle-note"`. Les actions du cœur (réglages, catalogue, diagnostic, panneaux, palette) sont déjà traitées. Toute entrée de menu figure aussi dans la palette de commandes (⌘K) ; une commande sans menu s'y ajoute par `moduleApp.commandes = () => [{ id, libelle, groupe, executer }]`. Raccourcis réservés par le cœur : ⌘K, ⌘,, ⌘I, ⌃⌘S, ⇧⌘K, ⌘M (un doublon est signalé au journal) ; `symbolesRaccourci()` les écrit en symboles.
- **Composer la fenêtre** : `<Disposition barre={<BarreLaterale>…</BarreLaterale>} inspecteur={<Inspecteur titre="…">…</Inspecteur>}><Principal titre="…" outils={…}>…</Principal></Disposition>` ; déclarer les panneaux dans `menus.panneaux` (⌃⌘S, ⌘I). La barre et l'inspecteur se redimensionnent seuls (largeur mémorisée) ; une hiérarchie se montre par `<Principal contexte={<FilAriane segments={…} onAller={…} />}>`. Voir DESIGN.md § 3 pour les gabarits.
- **Ajouter un composant** : s'il sert à d'autres apps, dans `src/renderer/composants/` (classes dans `composants.css`, jetons seulement ; ligne dans DESIGN.md § 4 ; exemple dans `vues/Catalogue.tsx`) ; sinon dans `src/app/renderer/` (exemple dans `moduleApp.catalogue`).
- **Ouvrir des fichiers** : `appeler("dialogue:choisir", { nature: "fichiers" })` ; un dépôt : `<Depot onFichiers={…}>` ; le Finder et le Dock : `moduleApp.surFichiersOuverts` (et `CFBundleDocumentTypes` dans `electron-builder.yml`).
- **Un travail long** (traitement, import, calcul) : brique `file-de-travaux` (et `processus-isoles` si le travail peut planter ou bloquer) ; sinon au moins `ctx.signalerActivite()` + `activite().enCours` pour que quitter demande confirmation.
- **Une liste au clavier** : `<ListeLignes etiquette="Notes" elements={…} cle={(x) => x.id} choisi={id} onChoisir={…} onActiver={…} onEspace={…} onMenu={…} rendu={(x) => <Ligne debut={<Badge …/>} titre=… detail=… fin={depuis(x.modifie)} />} />` (↑ ↓, Entrée ou double-clic, Espace, clic droit ; la ligne choisie reste visible) ; `ChampRecherche` dans les outils de `Principal` (⌘F par une action de menu) ; recherche sans accents et tri dans un magasin (voir `exemples/bibliotheque-audio/src/app/renderer/etat.ts`). La liste est virtuelle : donner à son conteneur une hauteur bornée (zone principale en flex, `.encart.encart-liste` dans un encart) ; si `rendu` lit un état extérieur (son en cours, cases cochées), le passer dans `version` (les lignes sont mémoïsées) ; `onMenu={(x, position) => void ouvrirMenu(elementsDe(x), position)}` pose le menu sous la ligne au clavier ; `<ChampRecherche onSuivant={() => refListe.current?.focus()} />` passe à la liste par ↓ ou Entrée.
- **Une vue en colonnes** (comparer des durées, tailles, dates) : `<Tableau colonnes={[{ cle, titre, largeur: "courte", alignement: "nombre", tri: (x) => x.duree, rendu }]} memoriser="pistes" … />` (mêmes props de choix que `ListeLignes`, tri par un clic sur le titre ; `tri` rend la valeur brute, pas le texte affiché ; largeurs par les classes `col-*`, jamais en px). Premier chargement de plus d'une demi-seconde : `<Squelette forme="ligne" />` (ou `"tableau"` avec les mêmes `colonnes`) au lieu d'une roue, jamais à la place d'un état vide.
- **Un champ** : `<Champ libelle="…" aide="…" erreur={…}>` autour du contrôle, qui se relie seul (libellé, aide, erreur ; ne pas lui passer `etiquette`, obligatoire hors d'un Champ). Choisir : 2 à 4 options courtes → `Segment` ; 2 à 6 à expliquer → `GroupeRadio` ; plus → `ChampChoix` ; oui/non appliqué aussitôt → `Interrupteur`, validé par un bouton ou dans une liste → `CaseACocher` (plusieurs : `GroupeCases`) ; mots-clés → `ChampEtiquettes` ; tri, affichage ou actions dans une barre → `BoutonMenu` (menu natif sous le bouton). Un nombre sur une plage large : `usuelle` rend le curseur logarithmique. Un contrôle fait main : `{...useLiaisonChamp("saisie" | "groupe")}`. Les éléments d'une liste sans identifiant : `reconcilierCles` (`clesListe.ts`), jamais `key={i}`.
- **Une fiche dans l'inspecteur** : `EnTeteFiche` (titre, détail, `onRenommer` pour renommer sur place : un refus levé s'affiche dessous), `Chiffres` (trois valeurs clés), une rangée de `Bouton`, des `Section` avec `ListeInfos` ; une section qui doit s'ouvrir d'office (journal d'un élément en erreur) : `<Section key={id} cle="…" ouverte={false} ouvrirSi={enErreur}>`.
- **Montrer ou faire entendre un fichier du disque** : brique `apercus` (adresse `apercu://` donnée par le principal, `connu()` pour ne servir que ce que l'app a trouvé), et `ecoute` pour le son (lecteur, forme d'onde).
- **Ouvrir un fichier dans un autre logiciel** : un canal de l'app qui vérifie le chemin (`cheminAbsolu` + `connu()`) puis `shell.openPath()` dans le principal ; `systeme:montrer` pour le Finder.
- **Relire le disque au retour dans l'app** (un export fait ailleurs) : `app.on("browser-window-focus", …)` dans `creerApp`, au plus toutes les quelques secondes, et `app.off` dans `fermer()` (voir l'exemple bibliothèque).
- **L'icône** : un projet neuf a déjà `build/icon.svg` (l'initiale de l'app sur la forme macOS ; sinon `npm run icone -- --modele`). Y remplacer l'initiale par un seul motif simple qui dit ce que fait l'app, puis `npm run icone`, et la **regarder** à 1024 et à 32 px (`build/LISEZMOI.md`).
- **Installer sur ce Mac** : `npm run installer` (l'ancienne version gardée dans `dist/precedente/`) ; jamais en tuant l'app : elle se ferme en deux temps et peut demander confirmation.
- **Regarder avec de vraies données** : `KIT_DONNEES=/tmp/donnees npm run capture -- /tmp/c.png` après y avoir mis un `etat.json` ou des fichiers de l'app (ce que `ctx.etat` relirait), jamais le dossier de l'utilisateur.

## Créer une brique

Quand une fonctionnalité de l'app servirait à d'autres apps (et seulement alors) :

1. `src/briques/<nom>/` avec `commun/` (types, `contrat.ts` avec `RequetesNom` et `REQUETES_NOM`, `reglages.ts` avec sa section), `main/` (services sans Electron + `canaux.ts` avec `brancherCanauxNom(…)` utilisant `gererDe` / `emettreDe`), `renderer/` (`etat.ts` avec `appelerDe` / `ecouterDe`, composants, feuille de styles éventuelle, `catalogue.tsx`).
2. Elle n'importe que le cœur (`@commun`, `@principal`, `@interface`) et d'autres briques, jamais `@app` : tout ce qui dépend de l'app (schéma, déclarations, fonctions) lui est **passé en paramètre**.
3. Tests `*.test.ts` dans `main/` (sans Electron), section dans `src/briques/catalogue.tsx`, `LISEZMOI.md` (ce qu'elle fait, dépendances, fichiers, comment brancher, garanties, pièges), ligne dans le tableau des briques ci-dessus.
4. L'app la branche comme les autres.

## Pièges connus

- Ne jamais écrire un fichier d'état à la main : `ecrireJson()` (atomique, droits 600).
- Quitter : jamais `app.exit()` (il saute `fermer()` : données non enregistrées, processus orphelins) ; `app.quit()` passe par la fermeture en deux temps.
- Le pont tourne dans le bac à sable : il n'importe que `electron` et du code empaqueté, aucun module Node.
- Ce que l'interface garde dans `localStorage` (`creerMagasinMemorise` : panneaux, sections ouvertes, préréglage choisi…) dépend de son origine (`app://interface`) : une app créée avant ce changement (interface en `file://`) le perd une fois, à la mise à jour. Ce qui doit survivre à tout se garde dans le principal (`ctx.etat`, réglages).
- Les modules du principal testés par vitest n'importent pas `electron` : le garder dans `src/main/index.ts`, `ipc.ts`, `fenetre.ts`, `menus.ts`, `systeme.ts`, `canaux.ts`, `diagnostic.ts`, `protocoles.ts` et les fichiers des briques qui en ont besoin (`secrets.ts`, `lanceur.ts`, `protocole.ts`).
- Dépendances du principal : en `devDependencies` (empaquetées par Vite, comme chokidar) sauf les paquets qui livrent un binaire ou un module natif (`dependencies`, et `asarUnpack`).
- Une capture (`npm run capture`) utilise un dossier de données temporaire : elle ne voit ni les réglages ni les données de l'utilisateur (sauf avec `KIT_DONNEES`). `npm run dev`, `start` et `demo` ont leur propre dossier, `{{NOM}} (dev)` : ils tournent à côté de l'app installée sans toucher à ses données ; pour y retrouver un état, le copier depuis `{{NOM}}/`.
- La CSP interdit les styles en ligne : seules les propriétés `--x` passent par `style` (DESIGN.md § 7).
- Le disque de macOS ignore la casse : un fichier de logique ne porte pas le nom de son composant à la casse près (`Palette.tsx` et `palette.ts` se confondent à l'import, le build échoue). Nommer la logique autrement : `commandes.ts`, `tri.ts`, `saisieEtiquettes.ts`.
- Un composant qui se sert d'Échap ou de Tab dans un dialogue (rétablir une saisie, fermer des suggestions) appelle `preventDefault()` : sinon le dialogue se ferme ou reprend le focus. Un calque posé sur `body` hors d'un `Dialogue` qui doit rester utilisable pendant un dialogue porte `data-hors-dialogue`.
- Un `role="listbox"` (ou `grid`) se pose sur l'élément qui a le focus (`tabIndex={0}`, `aria-activedescendant`) ; les boutons dans ses lignes sortent de la tabulation : le clavier passe par la liste (Espace, Entrée, menu).
- Sur `--couche-2` et au-dessus (puce active, élément choisi survolé), `--texte-discret` passe sous 4,5:1 : y écrire une information en `--texte-attenue` (`contraste.test.ts`).
- Le contrôle du design lit chaque chaîne d'un `cx()` comme une classe (`cx(l["aria-invalid"] && "invalide")` signale « aria-invalid ») ; avant de créer une classe courte, chercher si elle existe (`.rond` est le bouton rond) et préfixer par le composant.
- La fenêtre de `npm run capture` n'a pas le focus : ni `:focus-visible`, ni événements `focus`/`blur`, ni menus natifs (invisibles, `capturePage` ne voit que la page). Pour essayer : `el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))`, une règle d'essai ajoutée par CSSOM (`document.styleSheets[0].insertRule`, une balise `<style>` est bloquée par la CSP) ; le reste (glissé de séparateur, ⌘K, position des menus) se regarde dans `npm run dev`.
- Curseur : la main sur tout ce qui se clique. Un `<button>` l'a d'office ; un autre élément cliquable (ligne, carte, élément de liste) prend la classe `.cliquable` (`ElementBarre` la pose seul) ; un texte sélectionnable prend `.selectionnable` (barre de texte). Règles dans `base.css`, DESIGN.md § 5.
- `appeler()` d'un canal absent du contrat : le pont le refuse (« canal inconnu ») ; une brique non branchée n'a pas ses canaux.
- Un protocole (`apercu://`…) se déclare **avant** que l'app soit prête : `declarerSchema()` de `@principal/protocoles` au chargement du module, importé par `src/app/main/index.ts` (que le cœur charge tôt) ; un import dynamique arrive trop tard (`PROTOCOLE_TARDIF`). Jamais `protocol.registerSchemesAsPrivileged` directement : un second appel remplace le premier, et le schéma déclaré ainsi perd sans bruit ses privilèges (lecture en flux, `fetch`, contexte sûr). Une source nouvelle d'images, de sons ou de requêtes s'ajoute à la CSP de `src/renderer/index.html` (`img-src`, `media-src`, `connect-src`), sinon elle est bloquée sans bruit (voir la console).
- Réponse et événement : quand un canal **rend** le nouvel état, l'interface l'écrit dans son magasin ; si le service émet aussi un événement pour la même modification, un événement plus ancien peut arriver après et écraser la réponse. Un seul chemin par modification (la réponse, ou l'événement), ou un numéro de version que l'interface compare.
- Un fichier ouvert par l'interface (un son en lecture, une vidéo) reste tenu par macOS : le lâcher avant de le renommer, le déplacer ou le mettre à la corbeille (`lacher()` / `reprendre()` de la brique écoute).
- Un nom de fichier venant de l'utilisateur (renommer) : refuser `/`, `:` et les noms vides ou cachés ; ne jamais écraser un fichier existant (vérifier, puis `ErreurApp` claire).
- Une analyse longue peut finir après un changement (dossier retiré, nouvelle demande) : ne garder son résultat que s'il correspond encore à l'état courant, et relancer une analyse demandée pendant qu'une autre tourne.

## Avant de rendre la main

- [ ] `npm run verifier` vert.
- [ ] Captures regardées : l'état vide, l'état rempli (`--demo` si l'app en a une), et le catalogue si un composant a changé.
- [ ] Arrêt brutal vérifié si le travail long, les données ou le cycle de vie ont changé.
- [ ] `README.md`, ce guide, `DESIGN.md` et les `LISEZMOI.md` des briques touchées à jour.
- [ ] Commit en français.
