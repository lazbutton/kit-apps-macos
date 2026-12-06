# Exemple : bibliothèque audio

Une app complète qui **suit des dossiers et fait écouter ce qu'elle y trouve** : on choisit les dossiers où l'on range ses sons, l'app les parcourt (sous-dossiers compris), les liste avec recherche et tri, et les fait entendre d'un appui sur Espace, avec leur forme d'onde. Rien n'est jamais écrit dans les dossiers suivis.

C'est le modèle à suivre pour une **app de bibliothèque** : des éléments trouvés sur le disque, une liste au clavier, une fiche dans l'inspecteur, un aperçu (ici le son). Remplacez « un son » par « un projet », « une photo », « une vidéo »… : la structure reste la même.

Elle branche deux briques : `apercus` (l'interface lit les fichiers par des adresses `apercu://`, seulement ceux que l'app a trouvés) et `ecoute` (formes d'onde, conversions, lecteur), qui s'appuie sur `outils-externes`.

## L'utiliser

```sh
./nouveau-projet.sh "Mon App" --exemple bibliotheque-audio
npm run demo                 # avec des sons synthétisés, rangés en sous-dossiers
```

## Structure

| Où | Quoi |
|---|---|
| `src/app/commun/types.ts` | `Son` (une `PisteAudio` de la brique écoute, avec taille, date, dossier), `DossierSuivi`, `Bibliotheque` |
| `src/app/commun/contrat.ts` | canaux : `bibliotheque:*` et ceux de la brique écoute ; événement `bibliotheque:maj` |
| `src/app/commun/reglages.ts` | écoute en continu, saut ← →, profondeur de recherche |
| `src/app/main/bibliotheque.ts` | ⚠ `trouverSons()` (ce qu'on cherche et comment) et `ServiceBibliotheque` : dossiers suivis, analyse (une à la fois, relancée si demandée pendant), `connu()` (ce que l'interface a le droit de voir) ; testé sans Electron |
| `src/app/main/index.ts` | `creerApp` : bibliothèque, briques apercus et ecoute, relecture au retour dans l'app, menus, diagnostic, fermeture |
| `src/app/main/demo.ts` | les sons de la démonstration (WAV et AIFF synthétisés dans un dossier temporaire) |
| `src/app/renderer/etat.ts` | bibliothèque, vue, recherche, tri, son choisi ; le lecteur tient le son choisi, prêt à partir (un AIFF n'est converti qu'à la première écoute) |
| `src/app/renderer/vues/` | `Navigation` (dossiers suivis), `Sons` (en-tête, liste, lecteur, accueil), `Fiche` (inspecteur) |
| `src/app/renderer/clavier.ts`, `App.tsx` | Espace, ↑ ↓, ← → même quand rien n'a le focus |

## En faire votre app

1. **Ce qu'on cherche** : `trouverSons()` (extensions, paquets à ne pas ouvrir, ce qu'on lit de chaque fichier) et le type `Son`. Pour des projets d'un logiciel : un élément par dossier ou paquet, ses fichiers audio comme pistes (`PisteAudio[]`).
2. **Ce qu'on en dit** : `resumeSon()` (la ligne de détail), `FicheSon` (chiffres clés, informations).
3. **Ce qu'on en fait** : les actions de la fiche et du menu contextuel (ouvrir dans un autre logiciel : `shell.openPath()` dans le principal, derrière un canal).
4. **`connu()`** : tout chemin que l'interface peut montrer, écouter ou révéler dans le Finder doit y être.

## Pièges

- Le schéma `apercu://` est déclaré au chargement du module de la brique : `src/app/main/index.ts` doit l'importer (il est chargé avant que l'app soit prête).
- Une analyse peut se terminer après qu'un dossier a été retiré : le service filtre ce qui revient (`this.dossiers.includes(...)`).
- Avant de renommer ou déplacer un fichier que le lecteur tient, `lacher()` puis `reprendre()` (brique écoute) : macOS le garderait ouvert.
- Les conversions (AIFF, CAF) se font dans le dossier temporaire, à la première écoute, et y restent jusqu'à 1 Go pour une réécoute : pour une bibliothèque de longues prises, régler `placeConversions` de `new Ecoute(…)` (dans `creerApp`).
- Les dossiers protégés (Bureau, Documents, Téléchargements, disques externes) demandent une autorisation : les phrases `NS…UsageDescription` d'`electron-builder.yml` disent pourquoi ; adaptez-les.
