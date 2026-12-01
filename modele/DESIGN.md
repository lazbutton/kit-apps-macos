# {{NOM}} — design system

Un outil sombre, calme et dense, où **le contenu de l'utilisateur est la seule chose colorée**. L'interface s'efface : gris neutres, une seule couleur d'accent (le bleu du focus), aucun décor.

Référence visuelle : l'app de bureau opencode. Les couleurs viennent de ses jetons (`packages/ui/src/styles/tokens`, schéma sombre).

- Source unique des valeurs : [`renderer/jetons.css`](renderer/jetons.css).
- Composants : [`renderer/composants.css`](renderer/composants.css).
- Contrôle automatique : `npm run design`.

## 1. Principes

1. **Le contenu d'abord.** Le centre montre le sujet de l'app, sur fond `--fond-profond`, sans cadre décoratif. Aucune couleur vive ailleurs : rouge pour les erreurs, vert pour les réussites, bleu pour le focus et les interrupteurs actifs.
2. **Densité calme.** Texte à 13 px, contrôles de 24 à 28 px de haut, séparateurs à peine visibles (blanc 8 %). On hiérarchise par la couleur du texte (fort, atténué, discret), pas par la taille ni le gras.
3. **Réponse immédiate.** Tout réglage a un effet visible tout de suite. Pour un travail long, la dernière demande gagne et le résultat précédent reste visible, atténué. On n'utilise jamais de spinner plein écran.
4. **Natif sur Mac.** Feux tricolores intégrés à la barre de titre (`hiddenInset`), zones de déplacement en en-tête, menus et raccourcis ⌘ complets, rien d'autre en barre de menus.
5. **Français partout.** Libellés courts, majuscule au premier mot seulement (modifiable si votre projet est dans une autre langue : adaptez alors § 6 et le vérificateur).

## 2. Jetons

### Couleurs

| Jeton | Valeur | Usage |
|---|---|---|
| `--fond-profond` | `#080808` | barre latérale, fond de le contenu, champs de saisie |
| `--fond` | `#161616` | fond principal, inspecteur |
| `--couche-1` | `#242424` | élément sélectionné, boîte de demande, dialogue, segment |
| `--couche-2` | `#2e2e2e` | vignette vide |
| `--couche-3` | `#3a3a3a` | segment actif, piste de curseur, interrupteur éteint |
| `--couche-4` | `#5c5c5c` | pastille neutre, raccourci sur bouton primaire |
| `--texte` | `#fafafa` | texte fort, valeurs, bouton primaire (fond) |
| `--texte-attenue` | `#aeaeae` | libellés, éléments non sélectionnés |
| `--texte-discret` | `#808080` | légendes, aides, raccourcis, statut (contraste 4,6 sur `--fond`) |
| `--bord-leger` / `--bord` / `--bord-fort` | blanc 8 / 10 / 20 % | séparateurs / contours de champs / focus de la boîte |
| `--survol` / `--appui` | blanc 6 / 10 % | fond au survol / à l'appui |
| `--voile` | noir 60 % | derrière un dialogue |
| `--accent` / `--accent-texte` | `#3b5cf6` / `#a2bcff` | interrupteur actif / anneau de focus, barre de progression |
| `--ok`, `--ok-fond` | `#6bd586`, `#14361d` | réussite |
| `--alerte` | `#f2cf76` | manque (pas de clé) |
| `--danger`, `--danger-fond` | `#f17471`, `#461516` | erreur, action destructrice |
| `--primaire-survol`, `--surface-legere`, `--verre-sombre`, `--defilement*` | | cas particuliers listés dans `jetons.css` |

### Typographie

Polices : `--sans` (Inter, sinon police système) pour l'interface ; `--mono` (OpenMono, sinon SF Mono) pour les **valeurs** (nombres, hex, JSON, modèle, statut, raccourcis).

| Jeton | Taille | Usage |
|---|---|---|
| `--t-xs` | 11 px | titres de groupe de la barre, raccourcis, dates, statut |
| `--t-sm` | 12 px | libellés de champs, aides, petits boutons, valeurs mono |
| `--t-base` | 13 px | texte courant, boutons, listes |
| `--t-md` | 14 px | titre de dialogue |
| `--t-xl` | 20 px | titre de l'accueil (seul grand texte) |

Graisses : 400, et 500 pour les titres de section, de dialogue et le bouton primaire. Pas de gras 700, pas d'italique, pas de majuscules entières.

### Espacements, tailles, rayons, mouvement

- **Grille de 2 px** : `--e-1` à `--e-8` = 2, 4, 6, 8, 10, 12, 16, 24 px. Marges internes usuelles : 8 à 16 px ; écart entre contrôles : 6 à 12 px.
- **Hauteurs** : `--h-petit` 24 px, `--h-champ` 26 px, `--h-bouton` 28 px, `--h-entete` 52 px (aligné sur les feux tricolores).
- **Rayons** : `--r-sm` 4 (puces internes), `--r-md` 6 (boutons, champs), `--r-lg` 8 (groupes, toasts), `--r-xl` 10 (image), 12 px pour la boîte de demande et le dialogue, `--r-pilule` pour les suggestions.
- **Mouvement** : `--d-rapide` 0,15 s (survols, bascules), `--d-normal` 0,25 s (apparition de le contenu, progression), `--d-boucle` / `--d-boucle-lente` pour les attentes. Aucune animation décorative.
- **Ombre** : `--ombre` uniquement pour ce qui flotte (dialogue, toasts).

## 3. Mise en page

```
┌ barre 248 px ─┬──────────── centre (souple) ────────────┬─ inspecteur 380 px ─┐
│ (feux)        │ en-tête 52 : titre · segments ·          │ onglets             │
│ + Nouveau     │   [Action principale ⌘↵]                 │                     │
│ Éléments      │            zone principale               │ sections repliables │
│               │ statut (mono, 11 px)                     │   groupes de champs │
│ Réglages · état│ boîte de demande                        │                     │
└───────────────┴──────────────────────────────────────────┴─────────────────────┘
```

Fenêtre minimale de 960 × 640. La zone principale (`.cadre`) est carrée par défaut ; retirez `aspect-ratio` si votre contenu ne l'est pas.

## 4. Composants

| Composant | Classe | Règles |
|---|---|---|
| Bouton | `.bouton` | 28 px, fond `--survol`. Variantes : `.primaire` (blanc, une seule par zone), `.fantome` (sans fond), `.danger` (texte rouge), `.petit` (24 px), `.large` (pleine largeur, raccourci à droite). |
| Bouton icône | `.icone` | 26 × 26, icône 16 px, couleur atténuée, forte au survol ; toujours un `title`. |
| Raccourci | `kbd` | mono 11 px discret, après le libellé : `⌘R`, `⇧⌘R`, `⌘↵`. |
| Segment | `.segment` | choix exclusif de 2 à 4 options, fond `--couche-1`, option active `--couche-3`. |
| Liste | `.liste li` | 32 px, vignette 20 px, nom tronqué, date mono ; l'action de suppression remplace la date au survol. |
| Section | `details.section` | titre 500 + chevron, `compte` mono ou `note` discrète à droite ; ouverture mémorisée. |
| Groupe de champs | `details.groupe-champs` | encadré `--bord-leger`, titre 12 px atténué. |
| Champ | `.champ` | grille libellé 118 px / contrôle ; `.bloc` pour un texte long. |
| Nombre | `input[type=range]` + `.valeur` | piste 2 px remplie jusqu'à la valeur (`--p`), pastille blanche 12 px ; valeur mono éditable, ↑↓ (Maj ×10). |
| Couleur | `.couleur` | pastille 26 px + hex mono éditable. |
| Interrupteur | `input.interrupteur` | 28 × 16, bleu quand actif. |
| Boîte de demande | `.boite` | zone de texte + pied (mode, bizarrerie, modèle, bouton rond ↑) ; Entrée envoie. |
| Zone principale | `.cadre` | carré, rayon 10 ; `.calcul` atténue le contenu et montre la barre de 2 px ; `.indetermine` pour la phase sans pourcentage. |
| Statut | `.statut` | une ligne mono : `Aperçu · 512 px · 2,4 s · nom` ou l'étape en cours. |
| Toast | `.toast` | en bas à droite, `.erreur` / `.ok` marqués d'un liseré de 3 px ; erreur 12 s, sinon 4,5 s ; au plus une action. |
| Dialogue | `.voile > .dialogue` | 560 px, sections titrées en 11 px, lignes libellé 170 px / contrôle, pied avec Annuler + bouton primaire ; Échap ferme. |

**Icônes** : SVG inline 16 × 16, `viewBox="0 0 16 16"`, trait 1,4, extrémités rondes, `currentColor`, aucune icône pleine sauf les points (`.plein`).

## 5. États

| État | Rendu |
|---|---|
| Survol | fond `--survol`, texte passe au fort |
| Appui | fond `--appui` |
| Focus clavier | anneau 2 px `--accent-texte` (`:focus-visible`) ; champ : bordure `--accent-texte` |
| Désactivé | opacité 0,4, sans interaction |
| Sélectionné | fond `--couche-1` (liste) ou `--couche-3` (segment), texte fort |
| Calcul | image atténuée à 82 %, barre 2 px, statut avec `.spin` ; jamais de blocage |
| Vide | phrase discrète qui dit quoi faire (« Ouvrez une création ou un exemple. ») |
| Erreur | toast `.erreur` avec le message utile (sortie du processus, réponse de l'API), statut en rouge |

## 6. Rédaction

- Français, phrases courtes, majuscule au premier mot uniquement : « Nouveau document », « Exporter le résultat ».
- Boutons : verbe à l'infinitif (« Lancer », « Appliquer », « Enregistrer la clé ») ou nom court (« Nouveau », « Réglages »).
- Ponctuation française : `…` (un caractère), guillemets « », espace insécable avant `: ; ? !` dans les phrases ; nombres au format français (`2,4 s`) sauf les valeurs mono éditables.
- Erreurs : dire ce qui s'est passé puis quoi faire (« Renseignez votre clé API dans les réglages. »). Ne jamais afficher la clé d'API, seulement `sk-ant-…a1b2`.

## 7. Accessibilité et sécurité

- Contraste du texte le plus faible (`--texte-discret`) ≥ 4,5 sur les fonds `--fond` et `--fond-profond`.
- Tout est faisable au clavier ; chaque action principale a un raccourci de menu ; chaque bouton icône a un `title`.
- CSP stricte (`index.html`) : pas de style ni de script en ligne, images locales ou `data:` uniquement (ajoutez un protocole dédié, comme `rendu:` dans PLANTGEN, pour servir des fichiers du disque).

## 8. À faire / à ne pas faire

| À faire | À ne pas faire |
|---|---|
| Réutiliser un composant existant | Inventer une variante pour un seul écran |
| Ajouter un jeton dans `jetons.css` et ce tableau quand une valeur manque | Écrire une couleur, une taille de texte ou une durée en dur |
| Hiérarchiser par la couleur du texte | Grossir ou mettre en gras pour attirer l'œil |
| Garder le contenu visible pendant un calcul | Bloquer l'interface ou vider le contenu |
| Un seul bouton primaire par zone | Plusieurs boutons blancs côte à côte |
