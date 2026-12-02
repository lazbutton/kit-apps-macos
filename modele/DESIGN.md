# {{NOM}} — design system

Un outil sombre, calme et dense, dans le style de l'app de bureau **opencode** : gris neutres, une seule couleur d'accent (le bleu du focus), aucun décor. **Seuls les résultats sont colorés** : vert pour ce qui est prêt, jaune pour ce qui est à vérifier, rouge pour les erreurs.

- Jetons (seule source des valeurs) : [`src/renderer/styles/jetons.css`](src/renderer/styles/jetons.css), relevés dans opencode (`packages/ui/src/styles/tokens`, thème sombre).
- Feuilles : `base.css` (police, focus, icônes), `composants.css` (§ 4), `disposition.css` (§ 3).
- Composants React : [`src/renderer/composants/`](src/renderer/composants/). Vues de l'app : `src/renderer/vues/`.
- **Catalogue** : chaque composant dans ses états — menu Présentation › Catalogue des composants (⇧⌘K, en développement) ou `npm run capture -- /tmp/c.png --catalogue`.
- Contrôle automatique : `npm run design`.

## 1. Principes

1. **Dire ce qui va se passer, puis ce qui s'est passé.** Avant : avec quel préréglage et où iront les fichiers (en-tête, accueil, fiche du préréglage, exemple de nom). Après : le résultat en un mot (« Prêt », « À vérifier », « Erreur »), sa raison en clair dans la ligne, et l'action utile (afficher les fichiers produits, relancer). Jamais de panneau vide, jamais de détail technique sans intérêt pour l'utilisateur (type MIME, identifiant).
2. **Le résultat d'abord.** Le centre montre ce que l'app produit (la file, un aperçu…). Aucune couleur vive ailleurs : vert, jaune et rouge sont réservés aux états, le bleu au focus, aux interrupteurs actifs et aux barres de progression.
3. **Densité calme.** Texte à 13 px, contrôles de 24 à 28 px, séparateurs à peine visibles (blanc 8 %). On hiérarchise par la couleur du texte (fort, atténué, discret), pas par la taille ni le gras.
4. **Réponse immédiate, jamais de blocage.** Un réglage a un effet visible tout de suite ; un travail long montre son étape et sa progression dans sa ligne ; le reste de l'interface reste utilisable. Jamais de spinner plein écran.
5. **Natif sur Mac.** Feux tricolores intégrés (`hiddenInset`), zones de déplacement dans les en-têtes, menus et raccourcis ⌘ complets, menus contextuels natifs, coup d'œil (Espace), notifications et pastille du Dock.
6. **Français partout** (§ 6).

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
- **Hauteurs** : `--h-petit` 24 px (petit bouton, bouton icône), `--h-champ` et `--h-bouton` 28 px, `--h-ligne` 32 px (liste), `--h-entete` 52 px (aligné sur les feux tricolores).
- **Largeurs** : `--l-barre` 232 px, `--l-inspecteur` 360 px (`--l-inspecteur-etroit` 300 px quand la fenêtre fait moins de 1100 px), `--l-feux` 80 px (place des feux quand la barre est masquée), `--l-dialogue` 560 px, `--l-toast` 340 px.
- **Rayons** : `--r-xs` 2 (étiquette, pouce d'interrupteur), `--r-sm` 4 (petit bouton, interrupteur), `--r-md` 6 (boutons, champs, segments), `--r-lg` 8 (lignes de la file, toasts, groupes), `--r-xl` 10 (aperçu), `--r-2xl` 12 (dialogue, zone de dépôt, boîte de demande), `--r-pilule`.
- **Mouvement** : `--d-rapide` 0,15 s (survols, bascules, apparitions), `--d-normal` 0,25 s (progression), `--d-boucle` / `--d-boucle-lente` pour les attentes. Aucune animation décorative.
- **Plans** : `--z-depot` (voile de dépôt), `--z-voile` (dialogue), `--z-toasts`.

## 3. Mise en page

```
┌ barre 232 ──────────┬──────────── centre (souple) ─────────────────┬─ inspecteur 360 ─────────┐
│ (feux)          [▯] │ ≡ Copie vérifiée ⌄   ▭ Fichiers produits dans │ Préréglage des prochains │
│ Préréglages      +  │   « Traités »            [+ Ajouter des fichiers]│ fichiers : nom, ce qu'il │
│ ▸ Copie vérifiée  … │ ┌ carte du lot ─────────────────────────────┐ │ fait, où vont les        │
│   Archive           │ │ ◌ Traitement en cours  5 sur 7   62 % · reste│ │ fichiers (exemple de     │
│                     │ │ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬░░░░░░    [Pause] [Tout annuler]│ │ nom), paramètres         │
│ Dossier surveillé   │ │ (Tous 7) ● En cours 2 ● Prêt 1 ● À vérifier 3│ │                          │
│ (·) Exports      12 │ └───────────────────────────────────────────┘ │ — ou, un fichier choisi :│
│                     │ (◔) Interview.wav                        42 % │ Rapport : encadré du     │
│                     │     Rendu WAV 1/2 · 48 Mo                     │ résultat, fichiers       │
│                     │ (✓) Live.wav                             Prêt │ produits, contrôles,     │
│ ⚙ Réglages       ⌘, │     −13,9 → −23,0 LUFS · pic −9,8 dBFS       │ informations, journal    │
└─────────────────────┴───────────────────────────────────────────────┴──────────────────────────┘
```

Fenêtre de 1240 × 780 par défaut (position mémorisée), au moins 820 × 560. Trois questions trouvent toujours leur réponse à l'écran : **avec quoi** (le préréglage, dans l'en-tête et la barre latérale), **où** (la destination des fichiers produits, dans l'en-tête et la fiche du préréglage) et **où en est-on** (la carte du lot et chaque ligne). File vide : l'accueil explique le fonctionnement en trois points. La barre latérale (⌃⌘S) et l'inspecteur (⌘I) se masquent ; sans barre, l'en-tête du centre laisse `--l-feux` aux feux tricolores et montre le dossier surveillé. Les dialogues (réglages ⌘,, dossier surveillé ⇧⌘O) passent au-dessus d'un voile.

## 4. Composants

| Composant | React / classe | Règles |
|---|---|---|
| Bouton | `<Bouton>` / `.bouton` | 28 px, fond `--survol` avec `--elevation-bouton`. `variante` : `primaire` (blanc, **un seul par zone**), `fantome` (sans fond), `danger` (texte rouge). `petit` (24 px), `large` (pleine largeur, raccourci à droite), `icone`, `raccourci`. |
| Bouton icône | `<BoutonIcone>` / `.icone` | 24 × 24 (`petite` : 20), icône 16 px, `titre` **obligatoire** (bulle et VoiceOver), `active` pour un panneau ouvert. |
| Raccourci | `kbd` | mono 11 px discret, après le libellé : `⌘O`, `⇧⌘O`, `⌘,`. |
| Icône | `<Icone nom>` / `.ico` | SVG 16 × 16 au trait de 1 px (jeu d'opencode), `currentColor` ; une icône pleine utilise `.plein`. Liste dans le catalogue. |
| Segment | `<Segment>` / `.segment` | choix exclusif de 2 à 4 options courtes ; piste `--couche-1`, option active `--fond` cerclée de `--bord-fort`. `petit`, `plein` ; `compte` sur une option : nombre mono discret après le libellé (filtres). |
| Onglets | `<Onglets>` / `.onglets` | en-tête d'un panneau à plusieurs vues ; onglet actif sur `--couche-1`. (L'inspecteur n'en a pas : son contenu suit la sélection.) |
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
| Liste | `.liste li` | 32 px, icône, nom tronqué, `note` mono à droite ; les `actions` (bouton « … », icône `points`) apparaissent au survol ; élément choisi `--couche-1` ; `.alerte` : icône `--alerte` pour un problème en cours (dossier surveillé introuvable), expliqué dans la bulle. |
| Étiquette | `<Etiquette>` / `.etiquette` | 16 px, 11 px, angles de 2 px, anneau de 0,5 px. Variantes `ok`, `attention`, `erreur`, `info`, `accent`, `mono`. |
| Pastille de niveau | `<PastilleNiveau>` / `.pastille` | icône 16 px d'un niveau de contrôle (conforme, information, à vérifier, erreur). |
| Point | `<Point>` / `.point` | 6 px : état d'une surveillance, d'une catégorie de travaux (`ok`, `attention`, `erreur`, `actif` en `--accent-texte`). |
| Progression | `<Progression>` / `.progression` | barre de 2 px `--accent-texte` ; `null` = indéterminée (va-et-vient) ; `.epaisse` (4 px, bouts ronds) pour le lot, `.en-pause` grise. |
| Zone de dépôt | `<Depot>` / `.zone-depot`, `.recouvrement-depot` | fichiers et dossiers glissés depuis le Finder sur tout le centre ; voile bleu en pointillés pendant le survol ; quand la file est vide, l'accueil encadré en pointillés. |
| Sélecteur de préréglage | `SelecteurPrereglage` / `.selecteur` | en-tête du centre : nom du préréglage des prochains fichiers (14 px, 530) + chevron ; ouvre la liste (menu natif), utile sans barre latérale. |
| Destination | `Destination` / `.destination` | à côté du sélecteur : « Fichiers produits dans « Traités » » (phrase complète dans la bulle) ; un clic ouvre les réglages. |
| Accueil | `Accueil` / `.accueil` | file vide : icône dans un rond de 48 px, titre 20 px (le seul grand texte), « Ils seront traités avec … », trois points dans un encadré léger (originaux intacts, où vont les fichiers avec un exemple de nom, résultats vérifiés), actions, fichiers acceptés. |
| Carte du lot | `CarteLot` / `.carte-lot` | en tête de la file : état du lot (titre + détail), avancement 4 px qui inclut les fichiers en cours, pourcentage et temps restant en mono ; actions du moment (Pause, Tout annuler ; une fois fini : Afficher les fichiers produits) ; compteurs-filtres ; Relancer les échecs, Retirer les terminés. |
| Compteur-filtre | `<Puce>` / `.puce` | pilule de 24 px : point de couleur, libellé, nombre mono ; active : `--couche-2` cerclée ; dans un `radiogroup` ; un compteur à zéro est caché (sauf « Tous » et le filtre en cours) ; ⌘1 à ⌘5. |
| Badge d'état | `<BadgeEtat>` / `.badge-etat` | rond de 28 px teinté par le résultat (`--ok-fond`, `--alerte-fond`, `--danger-fond`, sinon `--couche-1`), icône 16 px ; pendant le calcul, anneau de 2 px `--accent-texte` rempli selon `--avance` (0 à 100), tournant quand la durée est inconnue. |
| Ligne de travail | `<LigneTravail>` / `.travail` | badge, nom (tronqué au milieu) et état en un mot à droite (« 42 % » mono, « Prêt » vert, « À vérifier » jaune, « Erreur » rouge) ; dessous, en clair : l'étape, le résultat (`resume`, mono), **la raison d'un « à vérifier »** (premier contrôle concerné) ou le message d'erreur ; le préréglage seulement si la file en mêle plusieurs ; actions au survol dans une petite barre flottante ; ↑↓ Espace Entrée ⌫ ⌘↑ Échap. 56 px + 2 d'écart, liste **virtuelle** (`.travaux-liste` de hauteur `--total`, lignes placées par `--y`). |
| Rapport | `<Rapport>` / `.rapport-tete`, `.controles`, `.fichiers`, `.infos`, `.journal` | badge, nom, ligne d'état (état coloré, préréglage, heure, durée, essai) ; **encadré** du résultat ; actions ; fichiers produits (noms tronqués au milieu), contrôles, informations, journal (ouvert d'office en cas d'erreur). |
| Encadré | `<Encadre>` / `.encadre` | le résultat en clair : titre (coloré selon le ton), corps, action utile (Relancer, Traiter en premier…) ; fond teinté sans contour (`--ok-fond`, `--alerte-fond`, `--danger-fond`), neutre sinon. |
| Fiche du préréglage | `FichePrereglage` / `.fiche-tete` | inspecteur sans fichier choisi : nom + étiquette « Intégré » ou « Personnel », description, Dupliquer (pour modifier) ; « Fichiers produits » (emplacement, exemple de nom, conflit, lien vers les réglages) ; paramètres construits depuis le schéma (lecture seule pour un intégré). |
| Nom de fichier | `<NomFichier>` / `.nom-fichier` | tronqué au milieu : le début se raccourcit, les 12 derniers caractères (suffixe, extension) restent lisibles. |
| État vide | `<Vide>` / `.vide` | icône, titre, phrase qui dit quoi faire, action, note. |
| Toast | `toast()` / `.toast` | en bas à droite, icône du type (`ok`, `attention`, `erreur`, info) ; erreur 12 s, sinon 4,5 s ; un détail, au plus une action. |
| Dialogue | `<Dialogue>` / `.voile > .dialogue` | 560 px, sections titrées en 11 px, pied : action secondaire à gauche (`.gauche`), Annuler + un bouton primaire ; Échap ferme. |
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
| Travail | En attente (horloge) → Analyse… / 42 % / Vérification… (anneau) → Prêt (vert) / À vérifier (jaune) / Erreur (rouge) / Annulé (gris) ; Nouvel essai (jaune, l'erreur passagère dans la ligne) ; « repris après une interruption » dans la ligne |
| File en pause | carte du lot : titre « En pause », barre grise, bouton Reprendre ; les travaux commencés se terminent |
| Vide | l'accueil explique le fonctionnement et dit quoi faire ; un filtre sans résultat propose « Tout afficher » ; l'inspecteur n'est jamais vide (fiche du préréglage) |
| Erreur | dans le rapport, encadré rouge « Rien n'a été produit » : message utile, code stable (`ENOENT`, `ESPACE`, `INACTIVITE`…), Relancer ; message rouge dans la ligne ; toast pour une action refusée ; bannière dans un formulaire |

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
| Réutiliser un composant de `src/renderer/composants` | Inventer une variante pour un seul écran |
| Ajouter un jeton dans `jetons.css` **et** dans ce document quand une valeur manque | Écrire une couleur, une taille de texte, une graisse ou une durée en dur |
| Hiérarchiser par la couleur du texte | Grossir ou mettre en gras pour attirer l'œil |
| Montrer l'étape et la progression dans la ligne du travail | Bloquer l'interface ou afficher un spinner plein écran |
| Un seul bouton primaire par zone | Plusieurs boutons blancs côte à côte |
| Montrer le nouveau composant dans le catalogue | Laisser un composant sans exemple visible |
| Dire avec quoi, où, et où en est le lot, sans qu'on le demande | Cacher la destination des fichiers dans les réglages, laisser un panneau vide |
| Expliquer un résultat dans sa ligne (la raison d'un « à vérifier ») | Obliger à ouvrir le rapport pour comprendre, afficher un détail technique (type MIME) |
