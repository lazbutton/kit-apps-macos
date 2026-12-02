# {{NOM}} — design system

Un outil sombre, calme et dense, dans le style de l'app de bureau **opencode** : gris neutres, une seule couleur d'accent (le bleu du focus), aucun décor. **Seuls les résultats sont colorés** : vert pour ce qui est prêt, jaune pour ce qui est à vérifier, rouge pour les erreurs.

- Jetons (seule source des valeurs) : [`src/renderer/styles/jetons.css`](src/renderer/styles/jetons.css), relevés dans opencode (`packages/ui/src/styles/tokens`, thème sombre).
- Feuilles : `base.css` (police, focus, icônes), `composants.css` (§ 4), `disposition.css` (§ 3).
- Composants React : [`src/renderer/composants/`](src/renderer/composants/). Vues de l'app : `src/renderer/vues/`.
- **Catalogue** : chaque composant dans ses états — menu Présentation › Catalogue des composants (⇧⌘K, en développement) ou `npm run capture -- /tmp/c.png --catalogue`.
- Contrôle automatique : `npm run design`.

## 1. Principes

1. **Le résultat d'abord.** Le centre montre ce que l'app produit (la file, un aperçu…). Aucune couleur vive ailleurs : vert, jaune et rouge sont réservés aux états, le bleu au focus, aux interrupteurs actifs et aux barres de progression.
2. **Densité calme.** Texte à 13 px, contrôles de 24 à 28 px, séparateurs à peine visibles (blanc 8 %). On hiérarchise par la couleur du texte (fort, atténué, discret), pas par la taille ni le gras.
3. **Réponse immédiate, jamais de blocage.** Un réglage a un effet visible tout de suite ; un travail long montre son étape et sa progression dans sa ligne ; le reste de l'interface reste utilisable. Jamais de spinner plein écran.
4. **Natif sur Mac.** Feux tricolores intégrés (`hiddenInset`), zones de déplacement dans les en-têtes, menus et raccourcis ⌘ complets, menus contextuels natifs, coup d'œil (Espace), notifications et pastille du Dock.
5. **Français partout** (§ 6).

## 2. Jetons

### Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `--fond-profond` | `#080808` | barre latérale, zone de dépôt, aperçus |
| `--fond` | `#161616` | fond principal, inspecteur, champs de saisie |
| `--couche-1` | `#242424` | élément choisi, dialogue, toast, piste des segments |
| `--couche-2` | `#2e2e2e` | étiquette neutre, piste des barres de progression |
| `--couche-3` | `#3a3a3a` | piste des curseurs, roue d'attente |
| `--couche-4` | `#5c5c5c` | interrupteur éteint, point neutre, raccourci sur bouton primaire |
| `--texte` | `#fafafa` | texte fort, valeurs, bouton primaire (fond) |
| `--texte-attenue` | `#aeaeae` | libellés, éléments non choisis |
| `--texte-discret` | `#808080` | légendes, aides, raccourcis, barre d'état (contraste 4,6 sur `--fond`) |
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

Polices : `--sans` (**Inter**, embarquée dans `src/renderer/polices`, licence OFL) pour l'interface ; `--mono` (OpenMono, sinon SF Mono) pour les **valeurs** : nombres mesurés, chemins, étiquettes de nom, barre d'état, raccourcis.

| Jeton | Valeur | Usage |
|---|---|---|
| `--t-xs` | 11 px | titres de groupe, raccourcis, étiquettes, barre d'état |
| `--t-sm` | 12 px | libellés de champ, aides, petits boutons, valeurs mono |
| `--t-base` | 13 px | texte courant, boutons, listes |
| `--t-md` | 14 px | titre de dialogue, nom dans le rapport, titre d'un état vide |
| `--t-xl` | 20 px | titre d'accueil (seul grand texte) |
| `--g-normal` / `--g-moyen` | 440 / 530 | graisses d'Inter comme dans opencode ; 530 pour les titres, les boutons et le nom des sections |
| `--interlettre` | −0,04 px | interlettrage du texte courant |

Pas de gras plus épais, pas d'italique, pas de majuscules entières (sauf les étiquettes de nom de fichier : `RADIO`).

### Espacements, tailles, rayons, mouvement, plans

- **Grille de 2 px** : `--e-*` = 2, 4, 6, 8, 10, 12, 16, 24 px (`--e-1` à `--e-8`). Marges internes usuelles 8 à 16 px, écart entre contrôles 6 à 12 px.
- **Hauteurs** : `--h-petit` 24 px (petit bouton, bouton icône), `--h-champ` et `--h-bouton` 28 px, `--h-ligne` 32 px (liste), `--h-entete` 52 px (aligné sur les feux tricolores), `--h-etat` 28 px (barre d'état).
- **Largeurs** : `--l-barre` 232 px, `--l-inspecteur` 360 px, `--l-feux` 80 px (place des feux quand la barre est masquée), `--l-dialogue` 560 px, `--l-toast` 340 px.
- **Rayons** : `--r-xs` 2 (étiquette, pouce d'interrupteur), `--r-sm` 4 (petit bouton, interrupteur), `--r-md` 6 (boutons, champs, segments), `--r-lg` 8 (lignes de la file, toasts, groupes), `--r-xl` 10 (aperçu), `--r-2xl` 12 (dialogue, zone de dépôt, boîte de demande), `--r-pilule`.
- **Mouvement** : `--d-rapide` 0,15 s (survols, bascules, apparitions), `--d-normal` 0,25 s (progression), `--d-boucle` / `--d-boucle-lente` pour les attentes. Aucune animation décorative.
- **Plans** : `--z-depot` (voile de dépôt), `--z-voile` (dialogue), `--z-toasts`.

## 3. Mise en page

```
┌ barre 232 ────────┬──────────── centre (souple) ──────────────┬─ inspecteur 360 ──┐
│ (feux)        [▯] │ en-tête 52 : Préréglage · description      │ Rapport│Préréglage│
│ Préréglages    +  │      [Tout annuler] [Vider] [+ Ajouter ⌘O] │                   │
│ ▸ Copie    COPIE  │ ┌ zone de dépôt (vide) ou file de travaux ┐│ sections          │
│   Archive  ARCH…  │ │ ○ nom.wav   48 Mo · Rendu   [Interview]  ││ repliables :      │
│                   │ │   ▔▔▔▔▔▔▔▔▔▔▔▔ progression  Traitement 42 %││ contrôles,        │
│ Dossier surveillé │ └──────────────────────────────────────────┘│ fichiers produits,│
│ (·) Exports    12 │ barre d'état : surveillance · compteurs     │ informations      │
│ ⚙ Réglages     ⌘, │                                              │                   │
└───────────────────┴──────────────────────────────────────────────┴───────────────────┘
```

Fenêtre de 1240 × 780 par défaut (position mémorisée), au moins 820 × 560. La barre latérale (⌃⌘S) et l'inspecteur (⌘I) se masquent ; sans barre, l'en-tête du centre laisse `--l-feux` aux feux tricolores. Les dialogues (réglages ⌘,, dossier surveillé ⇧⌘O) passent au-dessus d'un voile.

## 4. Composants

| Composant | React / classe | Règles |
|---|---|---|
| Bouton | `<Bouton>` / `.bouton` | 28 px, fond `--survol` avec `--elevation-bouton`. `variante` : `primaire` (blanc, **un seul par zone**), `fantome` (sans fond), `danger` (texte rouge). `petit` (24 px), `large` (pleine largeur, raccourci à droite), `icone`, `raccourci`. |
| Bouton icône | `<BoutonIcone>` / `.icone` | 24 × 24 (`petite` : 20), icône 16 px, `titre` **obligatoire** (bulle et VoiceOver), `active` pour un panneau ouvert. |
| Raccourci | `kbd` | mono 11 px discret, après le libellé : `⌘O`, `⇧⌘O`, `⌘,`. |
| Icône | `<Icone nom>` / `.ico` | SVG 16 × 16 au trait de 1 px (jeu d'opencode), `currentColor` ; une icône pleine utilise `.plein`. Liste dans le catalogue. |
| Segment | `<Segment>` / `.segment` | choix exclusif de 2 à 4 options courtes ; piste `--couche-1`, option active `--fond` cerclée de `--bord-fort`. `petit`, `plein` ; `compte` sur une option : nombre mono discret après le libellé (filtres). |
| Onglets | `<Onglets>` / `.onglets` | en-tête d'un panneau ; onglet actif sur `--couche-1`. |
| Champ | `<Champ>` / `.champ` | grille libellé 118 px / contrôle (`large` : 170 px, dans un dialogue) ; `bloc` pour un texte long ; `aide` ou `erreur` dessous. |
| Saisie | `<ChampTexte>` / `.saisie` | 28 px, fond `--fond`, `--elevation-champ` ; focus : contour `--accent-texte` ; `.invalide` : contour rouge ; `.mono` pour un modèle ou un chemin. |
| Nombre | `<ChampNombre>` / `.nombre` | curseur de 2 px rempli jusqu'à la valeur (`--p`), échelle logarithmique si la plage est large ; valeur mono éditable (↑↓, Maj ×10) ; unité. |
| Liste déroulante | `<ChampChoix>` | `select.saisie` ; `segment` pour 2 à 4 options. |
| Chemin | `<ChampChemin>` / `.chemin` | valeur mono + effacer + Choisir… (dialogue natif). |
| Interrupteur | `<Interrupteur>` / `input.interrupteur` | 24 × 16, angles de 4 px (opencode), bleu quand actif. |
| Formulaire | `<FormulaireSchema>` | construit depuis un schéma (`src/commun/schema.ts`) : contrôle, bornes, unité, aide, champs optionnels (interrupteur), listes (ajouter, retirer), affichage conditionnel. |
| Section | `<Section>` / `details.section` | titre 530 + chevron, `compte` mono ou `note` ; ouverture mémorisée. |
| Groupe de champs | `<GroupeChamps>` / `details.groupe-champs` | encadré `--bord-leger`, titre 12 px, actions à droite (retirer). |
| Bannière | `<Banniere>` / `.banniere` | information au-dessus d'un formulaire (lecture seule…) ou `.erreur`. |
| Liste | `.liste li` | 32 px, icône, nom tronqué, `note` mono à droite ; les `actions` remplacent la note au survol ; élément choisi `--couche-1` ; `.alerte` : icône `--alerte` pour un problème en cours (dossier surveillé introuvable), expliqué dans la bulle. |
| Étiquette | `<Etiquette>` / `.etiquette` | 16 px, 11 px, angles de 2 px, anneau de 0,5 px. Variantes `ok`, `attention`, `erreur`, `info`, `accent`, `mono`. |
| Pastille | `<PastilleEtat>`, `<PastilleNiveau>` / `.pastille` | icône 16 px d'un état de travail (roue pendant le calcul) ou d'un niveau de contrôle. |
| Point | `<Point>` / `.point` | 6 px : état d'une surveillance, d'une connexion. |
| Progression | `<Progression>` / `.progression` | barre de 2 px `--accent-texte` ; `null` = indéterminée (va-et-vient). |
| Zone de dépôt | `<Depot>` / `.zone-depot`, `.recouvrement-depot` | fichiers et dossiers glissés depuis le Finder ; voile bleu en pointillés pendant le survol ; état vide encadré quand la file est vide. |
| Barre de filtres | `.barre-filtres` | 40 px sous l'en-tête quand la file n'est pas vide : `<Segment petit>` avec comptes (Tous, En cours, À vérifier, Terminés ; ⌘1 à ⌘4), actions fantômes à droite (Relancer les échecs, Vider les terminés). Un filtre vide montre un `<Vide>` avec « Tout afficher ». |
| Ligne de travail | `<LigneTravail>` / `.travail` | pastille, nom, méta mono (taille · étape · résultat ou erreur), étiquette du préréglage, état à droite ; actions au survol ; barre de progression au pied ; menu contextuel natif (dont « Traiter en premier ») ; ↑↓ Espace Entrée ⌫ ⌘↑. Hauteur fixe 52 px + 2 px d'écart : la file est **virtuelle** (`.travaux-liste` de hauteur `--total`, chaque ligne placée par `--y`), seules les lignes visibles existent. |
| Rapport | `<Rapport>` / `.rapport-tete`, `.controles`, `.fichiers`, `.infos`, `.journal` | état et code d'erreur (étiquette mono), essai, reprise, résumé mono, actions ; contrôles (pastille, libellé, détail, mesure et attendu en mono) ; fichiers produits ; informations ; journal du travail (bloc mono 11 px sur `--fond-profond`, ouvert d'office en cas d'erreur). |
| État vide | `<Vide>` / `.vide` | icône, titre, phrase qui dit quoi faire, action, note. |
| Toast | `toast()` / `.toast` | en bas à droite, icône du type (`ok`, `attention`, `erreur`, info) ; erreur 12 s, sinon 4,5 s ; un détail, au plus une action. |
| Dialogue | `<Dialogue>` / `.voile > .dialogue` | 560 px, sections titrées en 11 px, pied : action secondaire à gauche (`.gauche`), Annuler + un bouton primaire ; Échap ferme. |
| Barre d'état | `.barre-etat` | une ligne mono 11 px : surveillance à gauche (point jaune et message si le dossier est introuvable, « scrutation » sur un volume réseau) ; « En pause » en `--alerte` ; à droite l'avancement du lot (« Lot : 4/6 · 47 % · reste ~2 min ») ou les compteurs. |
| Boîte de demande | `.boite` | pour une app qui dialogue avec une IA : zone de texte + pied (mode, modèle, bouton rond ↑), `.suggestions`. |
| Aperçu | `.cadre` | image ou forme d'onde sur `--fond-profond`, rayon 10 ; `.calcul` atténue et montre la barre. |

## 5. États

| État | Rendu |
|---|---|
| Survol | fond `--survol`, texte passe au fort |
| Appui | fond `--appui` |
| Focus clavier | anneau 2 px `--accent-texte` (`:focus-visible`) ; champ : contour `--accent-texte` |
| Désactivé, lecture seule | opacité 0,4 à 0,5, sans interaction |
| Choisi | fond `--couche-1` (liste, ligne), `--fond` cerclé (segment) |
| Travail | En attente (horloge) → Analyse… / Traitement 42 % / Vérification… (roue, barre) → OK (vert) / Attention (jaune) / Erreur (rouge) / Annulé (gris) ; Nouvel essai… (jaune, message de l'erreur passagère en discret) ; « repris » dans la méta après une interruption |
| File en pause | bouton Reprendre (icône lecture) dans l'en-tête, « En pause » jaune dans la barre d'état ; les travaux commencés se terminent |
| Vide | phrase discrète qui dit quoi faire (« Déposez des fichiers ou des dossiers ») |
| Erreur | toast `.erreur` avec le message utile (fin de la sortie de l'outil), bannière dans un formulaire, texte rouge dans la ligne ; dans le rapport : code stable (`ENOENT`, `ESPACE`, `INACTIVITE`…) et journal |

## 6. Rédaction

- Français, phrases courtes, majuscule au premier mot seulement : « Ajouter des fichiers », « Retirer les travaux terminés ».
- Boutons : verbe à l'infinitif (« Ajouter », « Surveiller », « Enregistrer ») ou nom court (« Réglages »).
- Ponctuation : `…` (un caractère), guillemets « », **espace insécable** avant `: ; ? !` et dans les guillemets. Les composants l'appliquent aux aides, erreurs, toasts et états vides (`typo()` de `src/commun/format.ts`) ; dans le JSX, écrire `&nbsp;:`.
- Nombres : `src/commun/format.ts` — `nombre(-13.94)` → « −13,9 » (signe moins typographique), `mesure(-23, "LUFS")`, `taille()` → « 12 Mo », `dureeMedia()` → « 32:07 », `dureeCalcul()` → « 2,4 s », `pluriel()`. Les valeurs mono éditables gardent le point décimal.
- Erreurs : dire ce qui s'est passé puis quoi faire (« ffmpeg introuvable : installez-le (Homebrew) ou indiquez son chemin dans les réglages. »). Ne jamais afficher un secret, seulement `sk-ant-…a1b2`.

## 7. Accessibilité et sécurité

- Contraste du texte le plus faible (`--texte-discret`) ≥ 4,5 sur `--fond` et `--fond-profond`.
- Tout se fait au clavier ; chaque action principale a un raccourci de menu ; chaque bouton icône a un `titre` ; listes en `role="listbox"`, onglets en `role="tablist"`, interrupteurs en `role="switch"`.
- CSP stricte dans `index.html` : ni style ni script en ligne (seules les propriétés `--x` passent par `style`, via le DOM), images locales ou `data:`.

## 8. À faire / à ne pas faire

| À faire | À ne pas faire |
|---|---|
| Réutiliser un composant de `src/renderer/composants` | Inventer une variante pour un seul écran |
| Ajouter un jeton dans `jetons.css` **et** dans ce document quand une valeur manque | Écrire une couleur, une taille de texte, une graisse ou une durée en dur |
| Hiérarchiser par la couleur du texte | Grossir ou mettre en gras pour attirer l'œil |
| Montrer l'étape et la progression dans la ligne du travail | Bloquer l'interface ou afficher un spinner plein écran |
| Un seul bouton primaire par zone | Plusieurs boutons blancs côte à côte |
| Montrer le nouveau composant dans le catalogue | Laisser un composant sans exemple visible |
