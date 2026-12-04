# Brique « fichiers »

Lire des fichiers et en écrire sans jamais rien abîmer. **Entrées** : fichiers et dossiers déposés (dossiers parcourus en entier), filtrés par extension, avec un refus motivé pour chaque élément écarté. **Sorties** : emplacement et nom réglables (à côté, dans un sous-dossier, dans un dossier choisi ; modèle `{nom}_{etiquette}`), suffixe `-2` plutôt qu'écrasement, jamais le nom d'une source, écriture dans un temporaire caché puis mise en place sans écraser, espace disque vérifié avant d'écrire, temporaires notés sur disque et supprimés après un arrêt brutal. Côté interface : où vont les fichiers, dit en clair (en-tête, fiche, réglages).

- **Dépend de** : rien (le cœur seulement).
- **Utilisée par** : `file-de-travaux`, `processus-isoles`, `surveillance` (reconnaître les sorties de l'app).
- Sert à toute app qui produit des fichiers : conversions, exports, rapports, archives…

## Fichiers

| Où | Quoi |
|---|---|
| `commun/reglages.ts` | `SECTION_SORTIE` (emplacement, sous-dossier, dossier, modèle de nom, conflit) |
| `commun/nommage.ts` | `nomDeSortie()`, `phraseDestination()`, `exempleSortie()`, `nettoyerNom()` : partagés par le principal et l'interface |
| `commun/types.ts` | `Refus` (un élément écarté, et pourquoi) |
| `main/fichiers.ts` | `developper()` (entrées), `dossierDeSortie()`, `Sorties` (réservation des noms, écriture atomique, registre des temporaires), `placerSortie()` (mise en place sans écraser), `verifierEspace()` |
| `renderer/Destination.tsx` | `Destination` (en-tête), `BlocDestination` (section d'une fiche), `ApercuSortie` (réglages) |

## Brancher

**1. Commun.** `sortie: SECTION_SORTIE` dans `SCHEMA_REGLAGES`.

**2. Principal.**

```ts
const sorties = new Sorties(ctx.persister ? path.join(ctx.donnees, "temporaires.json") : undefined);
sorties.nettoyerOrphelins();                 // au lancement : les fichiers partiels d'un arrêt brutal
const { fichiers, refus } = await developper(chemins, { extensions: ["wav", "mp3"], ignorer: (c) => sorties.estProduit(c) });

// dans le traitement
const s = ctx.reglages.lire().sortie;
const chemin = await sorties.reserver(dossierDeSortie(entree, s), nomDeSortie(s.modele, { entree, etiquette, prereglage }), ".wav", s.conflit, [entree]);
const ecriture = await sorties.preparer(chemin, { tailleEstimee: octets });   // ESPACE s'il manque de la place
ctx.siEchec(ecriture.abandonner);            // échec ou annulation : le temporaire est supprimé
await ecrireDans(ecriture.temporaire);
const final = await ecriture.finaliser();    // le nom réservé, ou le suffixe suivant s'il a été pris entre-temps
```

À la fermeture : `sorties.enregistrer(true)`.

**3. Interface.** Avec les réglages du cœur (`reglages` de `@interface/etat/coeur`) : `<Destination sortie={r.sortie} onClick={ouvrirReglages} />` dans l'en-tête ; `<BlocDestination …/>` dans une fiche ; `apres: (r) => ({ sortie: <ApercuSortie … /> })` dans `moduleApp.reglages`.

## Ce qu'elle garantit

| Garantie | À respecter |
|---|---|
| La source n'est jamais modifiée | écrire seulement via `sorties.preparer()` ; donner les sources à `reserver()` : un nom qui en désigne une (casse et forme Unicode ignorées, liens résolus) n'est jamais rendu — `-2` en « suffixe », `EXISTE` en « ne pas traiter », `SOURCE` en « remplacer » |
| Aucun fichier partiel ne reste | le temporaire est noté sur disque **avant** d'être créé, supprimé à l'échec, à l'annulation, et au lancement suivant après un arrêt brutal |
| Jamais d'écrasement silencieux | `reserver()` ajoute `-2`, `-3`… (ou `EXISTE` si le réglage dit « ne pas traiter ») ; deux travaux parallèles ne prennent jamais le même nom, même à la casse ou à la forme Unicode près (`Interview.wav` / `interview.wav` : un seul fichier sur APFS) ; hors « remplacer », `finaliser()` n'écrase pas non plus un fichier apparu depuis la réservation (autre app) : lien physique, qui échoue si le nom est pris, puis suffixe suivant ou `EXISTE` — utiliser le chemin qu'il renvoie |
| Le disque plein est annoncé avant d'écrire | donner `tailleEstimee` à `preparer()` (marge de 50 Mo) |

## Pièges

- Le temporaire (`.nom.partiel-1a2b3c4d.wav`) garde l'extension finale : un outil comme ffmpeg y devine le format.
- Mode « remplacer » : vérifier la sortie (dans le temporaire) **avant** `finaliser()`, qui remplace l'ancien fichier (jamais la source, refusée dès `reserver()`).
- Sur un volume sans liens physiques (exFAT, certains partages réseau), `finaliser()` vérifie l'absence puis renomme : un fichier créé dans l'intervalle, très court, pourrait encore être remplacé.
- `preparer()` sur un chemin qui n'a pas été réservé : rien n'est écrasé, `finaliser()` lève `EXISTE` si le nom est pris.
- Fichier déposé dans l'interface : `File.path` n'existe plus, utiliser `api.cheminDe(fichier)` (le composant `Depot` le fait).

Tests : `main/fichiers.test.ts`.
