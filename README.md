# Kit de démarrage

Une base pour créer d'autres apps comme celle de PLANTGEN : app de bureau macOS (Electron), sombre et minimaliste façon opencode, avec son design system et son guide pour les IA.

## Créer un projet

```sh
~/Desktop/kit/nouveau-projet.sh "Mon Projet"                 # → ~/Desktop/mon-projet
~/Desktop/kit/nouveau-projet.sh "Mon Projet" ~/Code/projet   # dossier au choix
```

Le script copie le modèle, remplace le nom partout, installe Electron, vérifie le design system et fait le premier commit git. Ensuite : `cd ~/Desktop/mon-projet && npm start`.

## Ce que contient le modèle (`modele/`)

| | |
|---|---|
| Fenêtre macOS | barre de titre intégrée (feux tricolores), menus en français, ⌘, pour les réglages |
| Sécurité | interface isolée sans Node, CSP stricte, canaux `gerer()` qui renvoient `{ ok, erreur }` |
| Réglages | `userData/reglages.json` (droits 600), secret (clé d'API) chiffré par le trousseau |
| Interface | barre latérale, zone principale, boîte de demande, inspecteur de champs, dialogue, toasts — avec une démonstration de chaque composant |
| Design system | `renderer/jetons.css` (56 jetons), `renderer/composants.css`, `DESIGN.md`, `npm run design` |
| Guide pour les IA | `AGENTS.md` : règles, carte, marche à suivre, liste de contrôle |
| Outils | capture de la fenêtre pour vérifier (`<PROJET>_CAPTURE=…`), `npm run paquet` (app + icône) |

## Faire évoluer le kit

Le modèle est la source de vérité des projets *futurs* : une amélioration du design system de PLANTGEN (`~/Desktop/PLANTGEN/app/renderer/jetons.css`, `style.css`, `app/DESIGN.md`) se reporte ici à la main, puis se vérifie en créant un projet d'essai.
