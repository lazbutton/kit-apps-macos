# Brique « ecoute »

**Préécouter des fichiers audio** : un lecteur (une seule balise `<audio>` pour toute l'app, Espace pour lire ou mettre en pause, ← → pour se déplacer), la **forme d'onde** de chaque fichier (calculée une fois, gardée sur disque), et la **conversion à la volée** des formats que Chromium refuse (AIFF, CAF, Apple Lossless) en WAV temporaire. Le décodage passe par `afconvert`, fourni avec macOS ; le son PCM d'un MP4 (que Core Audio ne lit pas, comme les aperçus de Logic Pro 12) est lu directement.

- **Dépend de** : `apercus` (les adresses `apercu://` des fichiers), `outils-externes` (lancer `afconvert` sans shell).
- Sert à toute app qui fait entendre des sons : bibliothèque d'échantillons, préécoute de projets, contrôle d'exports, transcription.
- Rien n'est jamais écrit à côté des fichiers de l'utilisateur.

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `PisteAudio` (`chemin`, `url`, `nom`, `format?`, `modifie?`), `FormeOnde` (`duree`, `pics` de 0 à 1) |
| `commun/contrat.ts` | `RequetesEcoute` : `ecoute:forme` |
| `main/formats.ts` | `formatAudio(chemin)` (libellé, type MIME, lu par Chromium ou non), `EXTENSIONS_AUDIO` |
| `main/ecoute.ts` | `Ecoute` : `forme(chemin)`, `lisible(chemin)` (le fichier lui-même ou sa conversion), `source` (pour `brancherApercus`), `nettoyerRestes()`, `nettoyer()` ; `AFCONVERT` |
| `main/pcm.ts`, `main/mp4.ts` | crêtes d'un WAV ou d'un PCM brut ; son PCM d'un MP4 (ISO/IEC 23003-5 : `ipcm`, `fpcm`) |
| `main/temporaires.ts` | `creerTemporaire(prefixe)` (marqué du processus), `nettoyerRestes(prefixes)` (ce qu'un arrêt brutal a laissé) |
| `main/canaux.ts` | `brancherCanauxEcoute(ecoute, { connu })` |
| `renderer/etat.ts` | magasins `lecteur` et `position` ; `charger`, `ecouter`, `basculer`, `arreter`, `chercher`, `decaler`, `lacher` / `reprendre` ; `useForme(piste)`, `useAvancement(cle)` |
| `renderer/LecteurAudio.tsx` | `LecteurAudio` (barre du bas : bouton, titre, forme d'onde cliquable, temps), `BarreLecteur`, `TempsLecteur`, `LecteurVide` |

Composants du cœur utiles avec elle : `FormeOnde` (forme d'onde ; `compacte` dans une fiche), `Badge` avec `progression` (l'anneau d'écoute en tête d'une ligne), `AideClavier` (les touches, quand rien n'est choisi).

## Brancher

**1. Commun.** Le contrat (`src/app/commun/contrat.ts`) :

```ts
import { REQUETES_ECOUTE, type RequetesEcoute } from "@briques/ecoute/commun/contrat";
export interface RequetesApp extends RequetesEcoute { /* … */ }
export const REQUETES_APP = [...REQUETES_ECOUTE, /* … */] as const;
```

Les éléments de l'app qui se font entendre sont des `PisteAudio` (ou en portent) : `{ chemin, url: urlApercu(chemin), nom, format, modifie }`.

**2. Principal** (`creerApp`) :

```ts
import { brancherApercus } from "@briques/apercus/main/protocole";
import { brancherCanauxEcoute } from "@briques/ecoute/main/canaux";
import { Ecoute } from "@briques/ecoute/main/ecoute";

const ecoute = new Ecoute({ cache: ctx.persister ? path.join(ctx.donnees, "formes") : null, prefixe: "mon-app-ecoute-" });
void ecoute.nettoyerRestes();                         // conversions laissées par un arrêt brutal
const connu = (c: string) => service.connu(c);        // ce que l'interface a le droit d'écouter
brancherApercus({ connu, source: ecoute.source });   // les formats refusés sont servis convertis
brancherCanauxEcoute(ecoute, { connu });
// crochets : fermer: () => ecoute.nettoyer()
```

**3. Interface.**

```tsx
import { charger, ecouter, useAvancement, useForme } from "@briques/ecoute/renderer/etat";
import { LecteurAudio } from "@briques/ecoute/renderer/LecteurAudio";

// l'élément choisi : le lecteur le tient, prêt à partir (Espace)
charger(son, { cle: son.chemin });
// le badge d'une ligne : lire ou mettre en pause, l'anneau suit l'écoute
const avancement = useAvancement(son.chemin);
<Badge icone="lecture" actif={avancement !== null} progression={avancement} titre="Écouter (Espace)" onClick={() => ecouter(son, son.chemin)} />
// la barre du bas
<LecteurAudio vide={<AideClavier aides={[{ touches: ["Espace"], libelle: "écouter" }]} />} />
// une forme d'onde ailleurs (une fiche)
const forme = useForme(son);
<FormeOnde pics={forme && forme !== "erreur" ? forme.pics : null} compacte />
```

Les touches (Espace, ← →) sont à l'app (`basculer()`, `decaler(±5)`) : voir `exemples/bibliotheque-audio/src/app/renderer/clavier.ts` et `vues/Sons.tsx` (`BadgeSon`, pause et reprise).

## Garanties

- Une seule écoute à la fois ; la position avance à chaque image dans un magasin à part (seuls ceux qui l'affichent se redessinent).
- Un format refusé par Chromium est redemandé converti (`?convertir`), une fois ; s'il échoue encore, la barre le dit en clair (« macOS ne sait pas lire ce fichier »).
- Formes d'onde : une par fichier, taille et date ; recalculée si le fichier change ; deux décodages au plus en même temps.
- Les conversions vivent dans un dossier temporaire marqué du numéro du processus : effacé à la fermeture, ou au lancement suivant après un arrêt brutal (jamais celui d'une autre instance en vie).

## Pièges

- `connu()` vaut pour les deux portes (protocole et canal) : sans lui, l'interface pourrait faire décoder n'importe quel fichier.
- Avant de renommer, déplacer ou mettre à la corbeille un fichier que le lecteur tient : `const r = lacher(cle)`, l'opération, puis `reprendre(nouvellePiste, r)` — macOS garderait le fichier ouvert.
- `charger()` avec la même piste ne recharge rien (l'écoute continue) : comparer par `chemin` et `modifie`, donc renseigner `modifie` pour qu'un fichier réécrit soit relu.
- `afconvert` n'existe que sur macOS : `diagnostic()` peut dire s'il est présent (`AFCONVERT`).
- Dans une capture (`npm run capture`), aucun son ne sort tant qu'on ne clique pas sur Écouter : laisser ainsi.
