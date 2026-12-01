# Guide pour les IA qui travaillent sur {{NOM}}

À lire avant toute modification. {{NOM}} est une app de bureau macOS (Electron), sombre et minimaliste, construite sur le kit de PLANTGEN.

## Règles absolues

1. **Français** : interface, documentation, messages, commits. Identifiants de code en ASCII sans accents (`ouvrirReglages`, `lireSecret`).
2. **Le design system s'applique partout** : [`DESIGN.md`](DESIGN.md) d'abord, aucune valeur de style hors de `renderer/jetons.css`.
3. **Sécurité Electron** : l'interface n'a pas accès à Node (`contextIsolation`, `sandbox`) ; tout passe par un canal `gerer()` dans `main.js` exposé par `preload.js`. Pas de style ni de script en ligne (CSP). Les liens externes s'ouvrent par `lien:ouvrir` (https seulement).
4. **Secrets** (clés d'API…) : chiffrés par `safeStorage` dans `main.js`, jamais renvoyés à l'interface (seulement masqués `sk-ant-…a1b2`), jamais écrits dans le dépôt ni dans les journaux.
5. **Vérifier en regardant** : tout changement visible se valide sur une capture de la fenêtre.
6. **Un commit par fonctionnalité**, message en français.

## Carte

| Fichier | Rôle |
|---|---|
| `main.js` | processus principal : fenêtre, menus, réglages, secret, canaux `gerer()` |
| `preload.js` | pont : une fonction par canal, rien d'autre |
| `renderer/index.html` | structure (barre, centre, inspecteur, dialogue, toasts) |
| `renderer/jetons.css` | **seule** source des couleurs, tailles de texte, espacements, rayons, durées |
| `renderer/composants.css` | composants du design system |
| `renderer/app.js` | logique d'interface (le « travail d'exemple » est à remplacer) |
| `outils/verifier-design.js` | contrôle du design system (`npm run design`) |
| `outils/paquet.js` | mise en paquet macOS et icône (`npm run paquet`) |

## Commandes

```sh
npm start                                   # lancer
npm run verifier && npm run design          # syntaxe + design system (doit dire « conforme »)
NOM_CAPTURE=/tmp/c.png npm start            # capture de la fenêtre puis sortie
NOM_CAPTURE=/tmp/c.png NOM_CAPTURE_SCRIPT='document.querySelector("#btn-reglages").click()' npm start
npm run paquet                              # dist/{{NOM}}-darwin-arm64/{{NOM}}.app
```

## Ajouter une fonctionnalité

1. **Processus principal** : déclarer le canal avec `gerer("domaine:action", async (evt, donnees) => ({ … }))`. Erreurs : lever une `Error` au message utile en français ; elle arrive dans l'interface en `{ ok: false, erreur }`. Pour une progression : `evt.sender.send("domaine:progres", { fraction })`.
2. **Pont** : ajouter la fonction dans `preload.js`.
3. **Interface** : réutiliser les composants de `DESIGN.md` § 4 et les outils de `app.js` (`toast`, `segment`, `section`, `champ`, `controleNombre`, `controleCouleur`, `controleListe`). Toujours tester `res.ok` et afficher `res.erreur` en toast.
4. **Style** : une classe nouvelle seulement si aucun composant ne convient ; elle utilise les jetons et rejoint le tableau du § 4. Un jeton manquant s'ajoute dans `jetons.css` et dans le tableau du § 2.
5. **Vérifier** : `npm run verifier`, `npm run design`, capture regardée (alignements, textes tronqués, états vide, calcul, erreur).

## Avant de rendre la main

- [ ] `npm run verifier` et `npm run design` verts.
- [ ] Capture regardée, défauts corrigés.
- [ ] README à jour si l'usage change.
- [ ] Commit en français.
