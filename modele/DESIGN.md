# {{NOM}} — design system

Un outil sombre, calme et dense, dans le style de l'app de bureau **opencode** : gris neutres, une seule couleur d'accent (le bleu du focus), aucun décor. **Seuls les résultats sont colorés** : vert pour ce qui est prêt, jaune pour ce qui est à vérifier, rouge pour les erreurs.

- Jetons (seule source des valeurs) : [`src/renderer/styles/jetons.css`](src/renderer/styles/jetons.css), relevés dans opencode (`packages/ui/src/styles/tokens`, thème sombre).
- Feuilles du cœur : `base.css` (police, focus, icônes), `composants.css` (§ 4), `disposition.css` (§ 3). Une brique ou l'app ajoutent leur feuille à côté de leurs composants (ex. `src/briques/file-de-travaux/renderer/file-de-travaux.css`), avec les mêmes jetons.
- Composants React du cœur : [`src/renderer/composants/`](src/renderer/composants/) ; ceux des briques dans `src/briques/<brique>/renderer/` ; ceux de l'app dans `src/app/renderer/`.
- **Catalogue** : chaque composant dans ses états, les gabarits, chaque brique avec des données factices, puis les vues de l'app — menu Présentation › Catalogue des composants et des briques (⇧⌘K, en développement) ou `npm run capture -- /tmp/c.png --catalogue`.
- Contrôle automatique : `npm run design` (cœur, briques et app).

## 1. Principes

1. **Dire ce qui va se passer, puis ce qui s'est passé.** Avant d'agir, l'écran montre ce qui s'applique (le mode, le préréglage, le projet) et où iront les résultats ; après, le résultat en un mot (« Prêt », « À vérifier », « Erreur »), sa raison en clair là où on le voit, et l'action utile. Jamais de panneau vide, jamais de détail technique sans intérêt pour l'utilisateur (type MIME, identifiant).
2. **Le résultat d'abord.** La zone principale montre ce que l'app produit ou ce sur quoi on travaille (une liste, un document, un aperçu, une conversation). Aucune couleur vive ailleurs : vert, jaune et rouge sont réservés aux états, le bleu au focus, aux interrupteurs actifs et aux barres de progression.
3. **Densité calme.** Texte à 13 px, contrôles de 24 à 28 px, séparateurs à peine visibles (blanc 8 %). On hiérarchise par la couleur du texte (fort, atténué, discret), pas par la taille ni le gras.
4. **Réponse immédiate, jamais de blocage.** Un réglage a un effet visible tout de suite ; un travail long montre son étape et sa progression là où il apparaît ; le reste de l'interface reste utilisable. Jamais de spinner plein écran.
5. **Natif sur Mac.** Feux tricolores intégrés (`hiddenInset`), zones de déplacement dans les en-têtes, menus et raccourcis ⌘ complets, menus contextuels natifs, coup d'œil (Espace), notifications et pastille du Dock.
6. **Français partout** (§ 6).

## 2. Jetons

### Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `--fond-profond` | `#080808` | cadre de la fenêtre (barre latérale, autour des panneaux), zone de dépôt, aperçus |
| `--fond` | `#161616` | fond principal, inspecteur, champs de saisie |
| `--couche-1` | `#242424` | élément choisi, dialogue, toast, piste des segments |
| `--couche-2` | `#2e2e2e` | étiquette neutre, piste des barres de progression |
| `--couche-3` | `#3a3a3a` | piste des curseurs, roue d'attente |
| `--couche-4` | `#5c5c5c` | interrupteur éteint, point neutre, raccourci sur bouton primaire |
| `--texte` | `#fafafa` | texte fort, valeurs, bouton primaire (fond) |
| `--texte-attenue` | `#aeaeae` | libellés, éléments non choisis |
| `--texte-discret` | `#808080` | légendes, aides, raccourcis, détails des lignes (contraste 4,6 sur `--fond`) |
| `--texte-inverse` | `#161616` | texte sur fond clair (bouton primaire) |
| `--bord-leger` / `--bord` / `--bord-fort` | blanc 8 / 10 / 20 % | séparateurs / anneaux / anneau du segment actif |
| `--survol` / `--appui` | blanc 6 / 10 % | fond au survol / à l'appui, fond du bouton neutre |
| `--voile` | noir 60 % | derrière un dialogue |
| `--selection` | bleu 40 % | texte sélectionné |
| `--accent` / `--accent-texte` | `#3b5cf6` / `#a2bcff` | interrupteur actif / anneau de focus, barre de progression, voile de dépôt |
| `--ok`, `--ok-fond`, `--ok-bord` | `#6bd586`… | réussite (état OK, contrôle conforme) |
| `--alerte`, `--alerte-fond`, `--alerte-bord` | `#f2cf76`… | à vérifier (état Attention) |
| `--danger`, `--danger-fond`, `--danger-bord` | `#f17471`… | erreur, action destructrice |
| `--info`, `--info-fond`, `--info-bord` | `#7698fd`… | information (contrôle informatif) |
| `--primaire-survol`, `--surface-legere`, `--depot`, `--verre-sombre`, `--defilement*` | | cas particuliers commentés dans `jetons.css` |

### Élévations

| Jeton | Usage |
|---|---|
| `--elevation-bouton` | bouton neutre (anneau 0,5 px, reflet en haut, ombre portée) |
| `--elevation-champ` | champ de saisie, boîte de demande |
| `--elevation-flottante` | toast |
| `--ombre` | dialogue |

### Typographie

Polices : `--sans` (**Inter**, embarquée dans `src/renderer/polices`, licence OFL) pour l'interface ; `--mono` (OpenMono, sinon SF Mono) pour les **valeurs** : nombres mesurés, pourcentages, chemins, étiquettes de nom, raccourcis.

| Jeton | Valeur | Usage |
|---|---|---|
| `--t-xs` | 11 px | titres de groupe, raccourcis, étiquettes, comptes, nom du préréglage dans une ligne |
| `--t-sm` | 12 px | libellés de champ, aides, petits boutons, valeurs mono |
| `--t-base` | 13 px | texte courant, boutons, listes |
| `--t-md` | 14 px | titre de dialogue, nom dans le rapport, titre d'un état vide |
| `--t-xl` | 20 px | titre d'accueil (seul grand texte) |
| `--g-normal` / `--g-moyen` | 440 / 530 | graisses d'Inter comme dans opencode ; 530 pour les titres, les boutons et le nom des sections |
| `--interlettre` | −0,04 px | interlettrage du texte courant |

Pas de gras plus épais, pas d'italique, pas de majuscules entières (sauf les étiquettes de nom de fichier : `RADIO`).

### Espacements, tailles, rayons, mouvement, plans

- **Grille de 2 px** : `--e-*` = 2, 4, 6, 8, 10, 12, 16, 24 px (`--e-1` à `--e-8`). Marges internes usuelles 8 à 16 px, écart entre contrôles 6 à 12 px.
- **Hauteurs** : `--h-petit` 24 px (petit bouton, bouton icône), `--h-champ` et `--h-bouton` 28 px, `--h-ligne` 32 px (liste, bouton rond), `--h-ligne-double` 52 px (ligne riche de la zone principale : titre + détail), `--h-onde` 40 px et `--h-onde-compacte` 24 px (forme d'onde), `--h-entete` 60 px (bande des feux tricolores : en-tête de la barre latérale, feux centrés dedans).
- **Largeurs** : `--l-barre` 232 px, `--l-inspecteur` 360 px (`--l-inspecteur-etroit` 300 px quand la fenêtre fait moins de 1100 px), `--l-feux` 80 px (place des feux quand la barre est masquée), `--l-recherche` 220 px (champ de recherche de l'en-tête, il se réduit faute de place), `--l-dialogue` 560 px, `--l-toast` 340 px.
- **Panneaux** : `--marge-panneau` 9 px (hors de la grille, choisie à l'œil : ne pas l'arrondir), la marge qui sépare la zone principale et l'inspecteur du cadre et l'un de l'autre ; leur en-tête mesure `--h-entete` moins deux marges (42 px), pour rester aligné sur les feux tricolores. Le cadre lui-même déplace la fenêtre, comme une barre de titre.
- **Rayons** : `--r-xs` 2 (étiquette, pouce d'interrupteur), `--r-sm` 4 (petit bouton, interrupteur), `--r-md` 6 (boutons, champs, segments), `--r-lg` 8 (lignes de la file, toasts, groupes), `--r-xl` 10 (panneaux, aperçu), `--r-2xl` 12 (dialogue, zone de dépôt, boîte de demande), `--r-pilule`.
- **Mouvement** : `--d-rapide` 0,15 s (survols, bascules, apparitions), `--d-normal` 0,25 s (progression), `--d-boucle` / `--d-boucle-lente` pour les attentes. Aucune animation décorative.
- **Plans** : `--z-depot` (voile de dépôt), `--z-voile` (dialogue), `--z-toasts`.

## 3. Mise en page

```
┌ barre 232 ──────────┬────────────── principal (souple) ───────────────┬─ inspecteur 360 ─────────┐
│ (feux)          [▯] │ Titre  détail, ou contexte ⌄    [outils]   [▯] │ Titre                [×] │
│ Groupe           +  │                                                │ (◉) Titre de la fiche    │
│ ▸ Élément actif   … │   le contenu : liste, file, document, aperçu,  │     état · détail        │
│   Élément        12 │   conversation… ; quand il n'y a rien :        │ ┌ encadré : le résultat ┐│
│                     │   l'accueil, qui dit quoi faire                │ └ en clair, une action ─┘│
│ Groupe              │                                                │ [Action]  [Action]       │
│ ⚠ Élément en alerte │                                                │ ▾ Section                │
│                     │                                                │   Libellé      valeur    │
│ ⚙ Réglages       ⌘, │                                                │ ▸ Section repliée        │
└─────────────────────┴────────────────────────────────────────────────┴──────────────────────────┘
```

La barre latérale fait partie du cadre de la fenêtre (`--fond-profond`) ; la zone principale et l'inspecteur sont des **panneaux posés sur ce cadre, comme des fenêtres dans la fenêtre** : marge très fine tout autour et entre eux (`--marge-panneau`), coins de `--r-xl`, fin contour `--bord-leger`, fond `--fond`.

`<Disposition barre={…} inspecteur={…}>` : barre latérale (`<BarreLaterale>`, groupes `<GroupeBarre>`, listes `<ListeBarre>` d'`<ElementBarre>`, Réglages en pied), zone principale (`<Principal>` : en-tête de 52 px qui sert à déplacer la fenêtre, titre ou contexte, outils), inspecteur (`<Inspecteur>` : ce qui est choisi, en fiche). La barre latérale (⌃⌘S) et l'inspecteur (⌘I) sont facultatifs et se masquent (l'app les déclare dans `menus.panneaux`) ; sans barre, l'en-tête laisse `--l-feux` aux feux tricolores et montre de quoi la rouvrir. Les dialogues (réglages ⌘,) passent au-dessus d'un voile. Fenêtre de 1240 × 780 par défaut (position mémorisée), au moins 820 × 560.

Une app qui agit sur quelque chose répond toujours à l'écran à trois questions : **avec quoi** (ce qui s'applique : mode, préréglage, projet), **où** (où vont les résultats) et **où en est-on** (avancement, résultat de chaque élément). Quand il n'y a rien, l'accueil explique le fonctionnement en quelques points et propose l'action pour commencer.

### Gabarits d'écran

| Gabarit | Barre latérale | Principal | Inspecteur | Briques utiles |
|---|---|---|---|---|
| **Traitement par lots** (`exemples/traitement-par-lots`) | préréglages, dossier surveillé | en-tête (préréglage, destination), carte du lot, file ; accueil encadré en pointillés quand la file est vide | rapport du fichier choisi, sinon fiche du préréglage | file-de-travaux, prereglages, fichiers, outils-externes, processus-isoles, surveillance |
| **Liste et détail** (bibliothèque, notes, contacts, projets ; `exemples/bibliotheque-audio`) | dossiers ou collections et filtres, avec leur nombre | `ListeLignes` au clavier (↑ ↓, Entrée, clic droit), `ChampRecherche` et tri (`Segment`) dans l'en-tête, date en bref (`depuis()`) ; accueil quand c'est vide ; lecteur en bas s'il y a un son | fiche de l'élément choisi : `EnTeteFiche` (renommable), `Chiffres`, actions, sections, `ListeInfos`, `FormulaireSchema` pour l'éditer | apercus, ecoute (préécouter), fichiers (importer, exporter) |
| **Document ou aperçu** (éditeur, visionneuse, générateur) | documents récents, calques ou pages | aperçu (`.cadre`, « calcul » pendant la mise à jour), outils dans l'en-tête | réglages du document (`FormulaireSchema`) | prereglages (modes d'export), fichiers, outils-externes |
| **Assistant** (une app qui dialogue avec une IA) | conversations | fil des messages, boîte de demande (`.boite`) et suggestions | sources, contexte, réglages de la demande | secrets (clé d'API) |
| **Tableau de bord** (synchronisation, surveillance) | sources ou comptes, avec une alerte par problème | cartes d'état (encadrés, puces, progression) | détail d'une source et son journal | surveillance, file-de-travaux |

## 4. Composants

### Du cœur (`src/renderer/composants/`)

| Composant | React / classe | Règles |
|---|---|---|
| Bouton | `<Bouton>` / `.bouton` | 28 px, fond `--survol` avec `--elevation-bouton`. `variante` : `primaire` (blanc, **un seul par zone**), `fantome` (sans fond), `danger` (texte rouge). `petit` (24 px), `large` (pleine largeur, raccourci à droite), `icone`, `raccourci`. |
| Bouton icône | `<BoutonIcone>` / `.icone` | 24 × 24 (`petite` : 20), icône 16 px, `titre` **obligatoire** (bulle et VoiceOver), `active` pour un panneau ouvert. |
| Bouton rond | `<BoutonRond>` / `.rond` | 32 px, l'action principale d'un lecteur (lecture, pause) ; `primaire` (blanc) par défaut, `normal`. `titre` obligatoire. |
| Raccourci | `kbd` | mono 11 px discret, après le libellé : `⌘O`, `⇧⌘O`, `⌘,`. |
| Touche, aide au clavier | `<Touche>`, `<AideClavier>` / `.touche`, `.aide-clavier` | une touche en relief (mono 11 px, `--couche-1`, trait inférieur) ; l'aide : « touches + ce qu'elles font », en ligne, discrète, là où l'on attend (lecteur ou fiche vides). |
| Icône | `<Icone nom>` / `.ico` | SVG 16 × 16 au trait de 1 px (jeu d'opencode), `currentColor` ; une icône pleine utilise `.plein`. Liste dans le catalogue. |
| Disposition | `<Disposition>` / `.app` | grille barre latérale / principal / inspecteur ; panneaux facultatifs, affichage mémorisé ; `.sans-barre` quand la barre est masquée. |
| Barre latérale | `<BarreLaterale>` / `.barre` | 232 px sur `--fond-profond` : tête (bouton pour la masquer, place des feux), groupes, pied (Réglages ⌘, par défaut). |
| Groupe, liste et élément de barre | `<GroupeBarre>`, `<ListeBarre>`, `<ElementBarre>` / `.groupe`, `.liste li` | titre de groupe 11 px discret avec une action à droite (+) ; élément de 32 px : icône, nom tronqué, `note` mono à droite ; les `actions` (bouton « … », icône `points`) apparaissent au survol ; élément choisi `--couche-1` (`actif`, liste à choix) ; `alerte` : icône `--alerte` pour un problème en cours, expliqué dans la bulle ; `vide` : une phrase quand la liste n'a rien. |
| Zone principale | `<Principal>` / `.centre`, `.entete` | panneau arrondi posé sur le cadre ; en-tête (`--h-entete` moins deux `--marge-panneau`, aligné sur les feux) : titre (530) et détail discret, ou `contexte` ; `outils` à droite, puis le bouton de l'inspecteur ; le bouton de la barre latérale quand elle est masquée. |
| Inspecteur | `<Inspecteur>` / `.inspecteur`, `.panneau` | panneau arrondi de 360 px (300 sous 1100 px de fenêtre) ; titre discret de ce qu'il montre, × pour le refermer ; jamais vide. |
| Sélecteur | `<Selecteur>` / `.selecteur` | dans l'en-tête : ce qui s'applique (14 px, 530) + chevron ; ouvre la liste (menu natif) ; utile sans barre latérale. |
| Précision d'en-tête | `<InfoEntete>` / `.info-entete` | pilule discrète à côté du sélecteur (« Fichiers produits dans « Traités » », phrase complète dans la bulle) ; se réduit d'abord faute de place ; un clic mène au réglage. |
| Segment | `<Segment>` / `.segment` | choix exclusif de 2 à 4 options courtes ; piste `--couche-1`, option active `--fond` cerclée de `--bord-fort`. `petit`, `plein` ; `compte` sur une option : nombre mono discret après le libellé. |
| Onglets | `<Onglets>` / `.onglets` | en-tête d'un panneau à plusieurs vues ; onglet actif sur `--couche-1`. (Un inspecteur n'en a pas : son contenu suit la sélection.) |
| Champ | `<Champ>` / `.champ` | grille libellé 118 px / contrôle (`large` : 170 px, dans un dialogue) ; `bloc` pour un texte long ; `aide` ou `erreur` dessous. |
| Saisie | `<ChampTexte>` / `.saisie` | 28 px, fond `--fond`, `--elevation-champ` ; focus : contour `--accent-texte` ; `.invalide` : contour rouge ; `.mono` pour un modèle ou un chemin. |
| Nombre | `<ChampNombre>` / `.nombre` | curseur de 2 px rempli jusqu'à la valeur (`--p`), échelle logarithmique si la plage est large ; valeur mono éditable (↑↓, Maj ×10) ; unité. |
| Liste déroulante | `<ChampChoix>` | `select.saisie` ; `segment` pour 2 à 4 options. |
| Chemin | `<ChampChemin>` / `.chemin` | valeur mono + effacer + Choisir… (dialogue natif). |
| Interrupteur | `<Interrupteur>` / `input.interrupteur` | 24 × 16, angles de 4 px (opencode), bleu quand actif. |
| Formulaire | `<FormulaireSchema>` | construit depuis un schéma (`src/commun/schema.ts`) : contrôle, bornes, unité, aide, champs optionnels (interrupteur), listes (ajouter, retirer), affichage conditionnel ; `mise` `inspecteur` (sections repliables) ou `dialogue` (sections titrées). |
| Section | `<Section>` / `details.section` | titre 530 + chevron, `compte` mono ou `note` ; ouverture mémorisée ; `.section-pied` pour une action sous son contenu. |
| Groupe de champs | `<GroupeChamps>` / `details.groupe-champs` | encadré `--bord-leger`, titre 12 px, actions à droite (retirer). |
| Bannière | `<Banniere>` / `.banniere` | information au-dessus d'un formulaire (lecture seule…) ou `.erreur`. |
| Étiquette | `<Etiquette>` / `.etiquette` | 16 px, 11 px, angles de 2 px, anneau de 0,5 px. Variantes `ok`, `attention`, `erreur`, `info`, `accent`, `mono`. |
| Badge | `<Badge>` / `.badge` | rond de 28 px en tête d'une ligne ou d'une fiche, teinté par le `ton` (`--ok-fond`, `--alerte-fond`, `--danger-fond`, sinon `--couche-1`), icône 16 px ; `actif` : anneau de 2 px `--accent-texte` rempli selon `progression` (`--avance` de 0 à 100), tournant quand la durée est inconnue, l'icône (12 px, `--accent-texte`) au centre ; `onClick` en fait un bouton (`.bouton-badge`, survol éclairci) dont le clic ne choisit pas la ligne. |
| Pastille de niveau | `<PastilleNiveau>` / `.pastille` | icône 16 px d'un niveau (conforme, information, à vérifier, erreur). |
| Point | `<Point>` / `.point` | 6 px : état d'une source, d'une catégorie (`ok`, `attention`, `erreur`, `actif` en `--accent-texte`). |
| Progression | `<Progression>` / `.progression` | barre de 2 px `--accent-texte` ; `null` = indéterminée (va-et-vient) ; `epaisse` (4 px, bouts ronds) pour l'avancement d'un ensemble, `enPause` grise. |
| Puce | `<Puce>` / `.puces`, `.puce` | filtre avec un nombre : pilule de 24 px, point de couleur, libellé, nombre mono ; active : `--couche-2` cerclée ; dans un `radiogroup`. |
| Chiffres clés | `<Chiffres>` / `.chiffres`, `.chiffre` | 2 à 4 valeurs d'un coup d'œil (tempo, tonalité…) : cases `--surface-legere` cerclées de `--bord-leger`, côte à côte ; libellé 11 px discret, valeur 530, `unite` discrète ; une valeur absente n'a pas de case. |
| Encadré | `<Encadre>` / `.encadre` | un résultat en clair : titre (coloré selon le ton), corps, action utile (Relancer…) ; fond teinté sans contour (`--ok-fond`, `--alerte-fond`, `--danger-fond`), neutre sinon. |
| En-tête de fiche | `<EnTeteFiche>` / `.fiche-tete` | haut d'une fiche d'inspecteur : `visuel` facultatif en tête (un `.cadre` : capture, pochette), badge facultatif, titre sélectionnable et étiquettes (avec `renommer` : un crayon au survol ou un double-clic ouvre une saisie à la place du titre, dans sa typographie ; Entrée enregistre, Échap renonce, quitter la saisie enregistre ; nom refusé dit dessous, en rouge ; une aide dit ce que le renommage change), ligne d'informations discrètes séparées par un point médian, description, un contenu (souvent un encadré), une rangée d'actions (petits boutons). |
| Informations | `<ListeInfos>` / `.infos` | libellés discrets de 110 px et valeurs ; `mono` pour un chemin, une mesure. |
| Journal | `pre.journal` | texte mono 11 px sur `--fond-profond`, 240 px au plus, sélectionnable. |
| Liste de lignes | `<ListeLignes>`, `<Ligne>` / `.lignes`, `.ligne` | la liste principale d'une zone : lignes de 52 px (`--h-ligne-double`) — début (badge), titre 530 et détail discret, fin discrète à droite, `actions` au survol à la place de la fin ; ligne choisie `--couche-1` ; un `listbox` qui prend le clavier : ↑↓, Page↑↓, Début/Fin, Entrée ou double-clic (`onActiver`), Espace (`onEspace`), menu contextuel ; `vide` quand il n'y a rien. |
| Recherche | `<ChampRecherche>` / `.recherche` | dans les `outils` de l'en-tête, 220 px (`--l-recherche`) : loupe, saisie, raccourci (⌘F) tant qu'elle est vide, puis × pour l'effacer ; Échap efface, puis rend la main. |
| Forme d'onde | `<FormeOnde>` / `.onde` | barres de 2 px (1 px d'écart) ramenées à la crête la plus forte, 40 px (`compacte` : 24) ; la partie écoutée en `--accent-texte` (`--p`), tête de lecture `--texte`, repère au survol ; un clic ou un glissé déplace l'écoute ; sans crêtes : une ligne à mi-hauteur (`.attente`). |
| Nom de fichier | `<NomFichier>` / `.nom-fichier` | tronqué au milieu : le début se raccourcit, les 12 derniers caractères (suffixe, extension) restent lisibles. |
| Zone de dépôt | `<Depot>`, `<CadreDepot>` / `.depot`, `.zone-depot`, `.recouvrement-depot` | fichiers et dossiers glissés depuis le Finder sur toute la zone ; voile bleu en pointillés pendant le survol ; le cadre en pointillés entoure l'accueil quand il n'y a rien. |
| Accueil | `<Accueil>` / `.accueil` | zone encore vide : icône dans un rond de 48 px, titre 20 px (le seul grand texte), une phrase, quelques points dans un encadré léger (ce que fait l'app, ce qu'elle garantit), les actions pour commencer, une note discrète. |
| État vide | `<Vide>` / `.vide` | icône, titre, phrase qui dit quoi faire, action, note (un filtre sans résultat : « Tout afficher »). |
| Écran d'erreur | `<LimiteErreur>`, `<EcranErreur>`, `<EcranErreurPlein>` / `.ecran-erreur` | une exception de rendu remplace l'app (ou le catalogue, le dialogue des réglages) par cet écran au lieu de vider la fenêtre, de même qu'une exception levée au chargement du code de l'app : un accueil (icône d'erreur, ce qui s'est passé, ce qui n'est pas touché), Recharger l'interface (primaire), Copier le diagnostic, le message de l'erreur en mono discret dessous (`.ecran-erreur-detail`, sélectionnable) ; l'erreur part au journal (`journal:erreur-interface`). Toute la fenêtre la déplace. Le cœur les pose (Racine, `main.tsx`, qui charge Racine à part, après le filet `composants/filet.ts`) : rien à faire dans l'app. |
| Toast | `toast()` / `.toast` | en bas à droite, icône du type (`ok`, `attention`, `erreur`, info) ; erreur 12 s, sinon 4,5 s ; un détail, au plus une action. |
| Dialogue | `<Dialogue>` / `.voile > .dialogue` | 560 px, sections titrées en 11 px, pied : action secondaire à gauche (`.gauche`), Annuler + un bouton primaire ; Échap ferme. |
| Boîte de demande | `.boite` | gabarit pour une app qui dialogue avec une IA : zone de texte + pied (mode, modèle, bouton rond ↑), `.suggestions`. |
| Aperçu | `.cadre` | gabarit : image ou forme d'onde sur `--fond-profond`, rayon 10 ; `.calcul` atténue et montre la barre. |

### Des briques (`src/briques/<brique>/renderer/`)

| Brique | Composant | Règles |
|---|---|---|
| file-de-travaux | `CarteLot` / `.carte-lot` | en tête de la file : état du lot (titre + détail), avancement épais qui inclut les fichiers en cours, pourcentage et temps restant en mono ; actions du moment (Pause, Tout annuler ; une fois fini : Afficher les fichiers produits) ; puces-filtres (un compteur à zéro est caché, sauf « Tous » et le filtre en cours ; ⌘1 à ⌘5) ; Relancer les échecs, Retirer les terminés. |
| file-de-travaux | `ListeTravaux`, `LigneTravail` / `.travaux`, `.travail` | badge, nom (tronqué au milieu) et état en un mot à droite (« 42 % » mono, « Prêt » vert, « À vérifier » jaune, « Erreur » rouge) ; dessous, en clair : l'étape, le résultat (`resume`, mono), **la raison d'un « à vérifier »** (premier contrôle concerné) ou le message d'erreur ; le préréglage seulement si la file en mêle plusieurs ; actions au survol dans une petite barre flottante ; ↑↓ Espace Entrée ⌫ ⌘↑ Échap. 56 px + 2 d'écart, liste **virtuelle** (`.travaux-liste` de hauteur `--total`, lignes placées par `--y`). |
| file-de-travaux | `BadgeTravail`, `Rapport` / `.controles`, `.fichiers` | badge selon l'état (horloge, anneau, ✓, !, ✕, nouvel essai) ; rapport : en-tête de fiche (état coloré, préréglage, heure, durée, essai), **encadré** du résultat, actions, fichiers produits, contrôles, informations, journal (ouvert d'office en cas d'erreur). |
| prereglages | `SelecteurPrereglage`, `FichePrereglage` | le préréglage actif dans l'en-tête ; sa fiche : nom + « Intégré » ou « Personnel », description, Dupliquer (pour modifier), sections de l'app, paramètres construits depuis le schéma (lecture seule pour un intégré), enregistrement automatique. |
| fichiers | `Destination`, `BlocDestination`, `ApercuSortie` | où vont les fichiers produits : précision d'en-tête, section d'une fiche (emplacement, exemple de nom, conflit, lien vers les réglages), exemple recalculé dans les réglages. |
| surveillance | `GroupeSurveillance`, `PastilleSurveillance`, `DialogueSurveillance` | le dossier surveillé dans la barre (nombre de fichiers confiés, alerte s'il a disparu) ou dans l'en-tête sans barre ; dialogue pour le choisir. |
| secrets | `SectionSecrets`, `ChampSecret` | section « Comptes » des réglages : saisie masquée, état « Enregistrée : sk-ant-…a1b2 », Effacer. |

## 5. États

| État | Rendu |
|---|---|
| Survol | fond `--survol`, texte passe au fort |
| Appui | fond `--appui` |
| Focus clavier | anneau 2 px `--accent-texte` (`:focus-visible`) ; champ : contour `--accent-texte` |
| Désactivé, lecture seule | opacité 0,4 à 0,5, sans interaction |
| Choisi | fond `--couche-1` (liste, ligne), `--fond` cerclé (segment) |
| Curseur | la flèche par défaut, comme dans une app Mac ; **la main sur tout ce qui se clique** : boutons, éléments de liste et lignes qui réagissent au clic (classe `.cliquable`, posée par `ElementBarre`), puces, segments, onglets, sections repliables, interrupteurs, curseurs, listes déroulantes ; la barre de texte sur ce qui se saisit ou se sélectionne (`.selectionnable`) ; la flèche sur ce qui est désactivé et dans les zones de déplacement de la fenêtre. Règles dans `base.css` : un nouvel élément cliquable qui n'est pas un bouton prend `.cliquable`. |
| En cours | badge à anneau (progression ou rotation), étape en clair, barre de progression ; le reste de l'interface reste utilisable |
| Résultat | Prêt (vert) / À vérifier (jaune, avec la raison) / Erreur (rouge, avec ce qu'il faut faire) / Annulé (gris) ; un mot d'abord, la raison ensuite |
| Vide | l'accueil explique le fonctionnement et dit quoi faire ; un filtre sans résultat propose « Tout afficher » ; un inspecteur n'est jamais vide |
| Erreur | encadré rouge qui dit ce qui s'est passé et quoi faire, code stable (`ENOENT`, `ESPACE`…), action (Relancer) ; toast pour une action refusée ; bannière dans un formulaire ; exception de l'interface : écran d'erreur (Recharger l'interface), erreur au journal |
| File de travaux (brique) | En attente (horloge) → Analyse… / 42 % / Vérification… (anneau) → résultat ; Nouvel essai (jaune, l'erreur passagère dans la ligne) ; « repris après une interruption » ; en pause : titre « En pause », barre grise, Reprendre |

## 6. Rédaction

- Français, phrases courtes, majuscule au premier mot seulement : « Ajouter des fichiers », « Retirer les travaux terminés ».
- Boutons : verbe à l'infinitif (« Ajouter », « Surveiller », « Enregistrer ») ou nom court (« Réglages »).
- Ponctuation : `…` (un caractère), guillemets « », **espace insécable** avant `: ; ? !` et dans les guillemets. Les composants l'appliquent aux aides, erreurs, toasts et états vides (`typo()` de `src/commun/format.ts`) ; dans le JSX, écrire `&nbsp;:`.
- Nombres : `src/commun/format.ts` — `nombre(-13.94)` → « −13,9 » (signe moins typographique), `mesure(-23, "LUFS")`, `taille()` → « 12 Mo », `dureeMedia()` → « 32:07 », `dureeCalcul()` → « 2,4 s », `pluriel()`. Les valeurs mono éditables gardent le point décimal.
- Résultats : un mot d'abord (« Prêt », « À vérifier », « Erreur »), la raison ensuite, en phrase (« Gain de place de l'archive : 0 % — le fichier est sans doute déjà compressé »). Les libellés, mesures et détails des contrôles s'affichent tels quels dans la file : les écrire pour l'utilisateur.
- Erreurs : dire ce qui s'est passé puis quoi faire (« ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages. »). Ne jamais afficher un secret, seulement `sk-ant-…a1b2`.

## 7. Accessibilité et sécurité

- Contraste du texte le plus faible (`--texte-discret`) ≥ 4,5 sur `--fond` et `--fond-profond`.
- Tout se fait au clavier ; chaque action principale a un raccourci de menu ; chaque bouton icône a un `titre` ; listes en `role="listbox"`, onglets en `role="tablist"`, interrupteurs en `role="switch"`.
- CSP stricte dans `index.html` : ni style ni script en ligne (seules les propriétés `--x` passent par `style`, via le DOM), images locales ou `data:`.

## 8. À faire / à ne pas faire

| À faire | À ne pas faire |
|---|---|
| Réutiliser un composant du cœur ou d'une brique | Inventer une variante pour un seul écran |
| Composer la fenêtre avec `Disposition`, `BarreLaterale`, `Principal`, `Inspecteur` | Réécrire la mise en page à la main |
| Ajouter un jeton dans `jetons.css` **et** dans ce document quand une valeur manque | Écrire une couleur, une taille de texte, une graisse ou une durée en dur |
| Hiérarchiser par la couleur du texte | Grossir ou mettre en gras pour attirer l'œil |
| Montrer l'étape et la progression là où l'élément apparaît | Bloquer l'interface ou afficher un spinner plein écran |
| Un seul bouton primaire par zone | Plusieurs boutons blancs côte à côte |
| Montrer le nouveau composant dans le catalogue | Laisser un composant sans exemple visible |
| Dire avec quoi, où, et où en est-on, sans qu'on le demande | Cacher l'essentiel dans les réglages, laisser un panneau vide |
| Expliquer un résultat là où on le voit (la raison d'un « à vérifier ») | Obliger à ouvrir un détail pour comprendre, afficher un détail technique |
