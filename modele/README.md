# {{NOM}}

App de bureau macOS (Electron, TypeScript, React), sombre et minimaliste dans le style d'opencode, créée avec le kit.

> À compléter : ce que fait l'app, pour qui, en deux ou trois phrases.

```sh
npm install
npm run dev            # développement
npm run verifier       # types, tests, design system
npm run capture        # capture de la fenêtre (/tmp/capture.png)
npm run paquet         # dist/{{NOM}}-<version>-arm64.dmg
npm run installer      # l'app dans /Applications (quitte proprement celle qui tourne, la relance)
```

## Structure

| Couche | Où | |
|---|---|---|
| Cœur | `src/commun`, `src/main`, `src/preload`, `src/renderer` | fenêtre, menus, réglages, canaux IPC, journal, design system, catalogue |
| Briques | `src/briques` | fonctionnalités prêtes à brancher (file de travaux, préréglages, fichiers, outils externes, processus isolés, dossier surveillé, secrets, aperçus, écoute) |
| App | `src/app` | ce qui est propre à {{NOM}} |

Briques branchées : aucune pour l'instant.

## Documentation

- **Guide pour les IA** (couches, briques, recettes, pièges) : [`AGENTS.md`](AGENTS.md) ; chaque brique a son `LISEZMOI.md`.
- **Design system** : [`DESIGN.md`](DESIGN.md) — catalogue des composants et des briques : Présentation › Catalogue (⇧⌘K, en développement) ou `npm run capture -- /tmp/c.png --catalogue`.
- **Pour s'inspirer** : deux apps complètes, [`exemples/traitement-par-lots`](exemples/traitement-par-lots/LISEZMOI.md) et [`exemples/bibliotheque-audio`](exemples/bibliotheque-audio/LISEZMOI.md).
- **Données** : `~/Library/Application Support/{{NOM}}/`, journal dans `~/Library/Logs/{{NOM}}/` ; `npm run dev`, `start` et `demo` utilisent `{{NOM}} (dev)` aux mêmes endroits (ils ne touchent pas aux données de l'app installée et tournent à côté d'elle). Un problème : Aide › Copier le diagnostic (sans secret ni contenu de fichier).
- **Icône** : `build/icon.svg`, rendue en `build/icon.png` par `npm run icone` (voir [`build/LISEZMOI.md`](build/LISEZMOI.md)).
- **Éléments de tiers** (police Inter, jetons et icônes d'opencode) : [`AVIS-TIERS.md`](AVIS-TIERS.md).
- **Premier lancement de l'app empaquetée** (signature ad hoc) : clic droit → Ouvrir, ou `xattr -dr com.apple.quarantine "/Applications/{{NOM}}.app"`.
