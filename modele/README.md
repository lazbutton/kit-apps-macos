# {{NOM}}

App de bureau macOS (Electron, TypeScript, React), sombre et minimaliste dans le style d'opencode, créée avec le kit. Elle traite des fichiers par lots : on choisit un préréglage, on dépose des fichiers ou des dossiers (fenêtre, icône du Dock, dossier surveillé), l'app les traite sans jamais modifier la source, vérifie ce qu'elle a produit et en donne le rapport.

Elle est faite pour tourner sans surveillance :

- chaque fichier est traité dans un processus à part : un traitement qui plante ou se bloque n'emporte ni l'app ni les autres fichiers ;
- la file est gardée sur disque : après une fermeture, un plantage ou une coupure, les travaux interrompus reprennent au lancement et les fichiers partiels sont supprimés ;
- les erreurs passagères (volume réseau, fichier occupé) sont retentées seules ; chaque erreur a un message clair, un code et un journal ;
- le dossier surveillé fonctionne aussi sur un volume réseau, attend un volume déconnecté et traite au lancement ce qui est arrivé pendant la fermeture ;
- pendant un lot, le Mac ne se met pas en veille ; pause, priorité, relance des échecs, filtres et estimation du temps restant.

```sh
npm install
npm run dev            # développement
npm run demo           # avec des fichiers d'exemple (dont une erreur)
npm run verifier       # types, tests, design system
npm run arret-brutal   # tue l'app en plein lot, la relance et vérifie que rien n'est perdu
npm run paquet         # dist/{{NOM}}-<version>-arm64.dmg
```

- **Guide pour les IA** (structure, règles, solidité, recettes) : [`AGENTS.md`](AGENTS.md).
- **Design system** : [`DESIGN.md`](DESIGN.md) — catalogue des composants : Présentation › Catalogue des composants (en développement).
- **Données** : `~/Library/Application Support/{{NOM}}/` (réglages, préréglages personnels, file `travaux.json`), journal dans `~/Library/Logs/{{NOM}}/`. Un problème : Aide › Copier le diagnostic (sans secret ni contenu de fichier).
- **Icône** : déposer `build/icon.png` (1024 × 1024) avant `npm run paquet`.
- **Premier lancement de l'app empaquetée** (signature ad hoc) : clic droit → Ouvrir, ou `xattr -dr com.apple.quarantine "/Applications/{{NOM}}.app"`.
