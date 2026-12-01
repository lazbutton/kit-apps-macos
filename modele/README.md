# {{NOM}}

App de bureau macOS (Electron, TypeScript, React), sombre et minimaliste dans le style d'opencode, créée avec le kit. Elle traite des fichiers par lots : on choisit un préréglage, on dépose des fichiers ou des dossiers (fenêtre, icône du Dock, dossier surveillé), l'app les traite sans jamais modifier la source, vérifie ce qu'elle a produit et en donne le rapport.

```sh
npm install
npm run dev        # développement
npm run demo       # avec des fichiers d'exemple
npm run verifier   # types, tests, design system
npm run paquet     # dist/{{NOM}}-<version>-arm64.dmg
```

- **Guide pour les IA** (structure, règles, recettes) : [`AGENTS.md`](AGENTS.md).
- **Design system** : [`DESIGN.md`](DESIGN.md) — catalogue des composants : Présentation › Catalogue des composants (en développement).
- **Données** : `~/Library/Application Support/{{NOM}}/` (réglages, préréglages personnels), journal dans `~/Library/Logs/{{NOM}}/`.
- **Icône** : déposer `build/icon.png` (1024 × 1024) avant `npm run paquet`.
- **Premier lancement de l'app empaquetée** (signature ad hoc) : clic droit → Ouvrir, ou `xattr -dr com.apple.quarantine "/Applications/{{NOM}}.app"`.
