# Icône de l'app

`icon.png` (1024 × 1024, fond transparent) devient l'icône de l'app : `npm run paquet` en fait le `.icns`, et `npm run dev` l'affiche dans le Dock pendant le développement. Sans elle, l'app garde l'icône d'Electron.

## La dessiner

`icon.svg` en est la source, dessinée par `npm run icone` (le moteur de l'interface : dégradés, ombres et polices rendus comme à l'écran) :

```sh
npm run icone -- --modele    # crée icon.svg : la forme macOS, fond sombre, l'initiale de l'app
npm run icone                # icon.svg → icon.png
```

- **La forme** : un carré aux coins continus (superellipse) de 824 px centré dans 1024 px, comme les icônes macOS ; le modèle la contient, la garder.
- **Le dessin** : remplacer l'initiale par **un seul** motif simple qui dit ce que fait l'app (une forme, deux couleurs au plus, celles du design system : `#a2bcff`, `#fafafa`), sans texte.
- **Le regarder** : à 1024 px, puis à 32 px (`sips -Z 32 build/icon.png --out /tmp/icone-32.png`) : le motif doit encore se reconnaître.

## L'installer sur ce Mac

```sh
npm run installer            # construit l'app, quitte proprement celle qui tourne, la remplace dans /Applications, la relance
npm run installer -- --dock  # … et l'ajoute au Dock
```

L'ancienne version est gardée dans `dist/precedente/`. Si l'app travaille, elle demande confirmation avant de se fermer ; sans réponse, l'installation s'arrête sans rien remplacer.

L'app installée garde ses données dans `~/Library/Application Support/{{NOM}}/` ; `npm run dev`, `start` et `demo` utilisent `{{NOM}} (dev)` : les deux tournent ensemble sans se gêner, et le code en cours d'écriture ne touche jamais aux données de l'app installée.
