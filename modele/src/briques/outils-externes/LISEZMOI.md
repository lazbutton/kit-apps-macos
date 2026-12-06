# Brique « outils externes »

Lancer des programmes externes (ffmpeg, ffprobe, ImageMagick, pandoc, git…) **sans shell**, chacun dans son groupe de processus : arguments en tableau, lignes de sortie au fil de l'eau, progression lue dans leur sortie (`cle=valeur`), annulation (SIGTERM puis SIGKILL), délai maximal, signes de vie. Les trouver : chemin des réglages → paquet npm embarqué (déplié hors de l'archive asar) → Homebrew, `/usr/local/bin`, `/usr/bin` → PATH. Et un **gardien** qui les arrête si l'app est tuée brutalement : aucun outil orphelin.

- **Dépend de** : rien (le cœur seulement).
- **Utilisée par** : `file-de-travaux` (annulation), `processus-isoles`, et tout traitement qui appelle un outil.

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `DeclarationBinaire` (où trouver un outil), `EtatBinaire` (trouvé où, ou pourquoi pas) |
| `commun/reglages.ts` | `sectionOutils(BINAIRES)` : un champ de chemin par outil (vide : détection automatique) |
| `commun/contrat.ts` | `RequetesOutils` (`outils:etat`) |
| `main/processus.ts` | `executer()`, `executerOuEchouer()`, `progressionParCle()`, `lireCleValeur()`, `dernierJson()`, `ErreurExecution` (codes `OUTIL`, `DELAI_OUTIL`, `OUTIL_ABSENT`, `LANCEMENT`, `LECTURE`, `ECRITURE`) |
| `main/binaires.ts` | `creerOutils(BINAIRES)` → `outils.chemin(nom, personnalises)`, `outils.etats(…)` |
| `main/gardien.ts` | `GardienOutils` : un petit processus détaché qui tue les groupes d'outils si l'app disparaît |
| `main/canaux.ts` | `brancherCanauxOutils(outils, () => ctx.reglages.lire().binaires)` |
| `renderer/etat.ts` | `etatOutils()` : à donner à `moduleApp.reglages.outils` (état sous chaque champ de chemin) |

## Brancher

**1. Commun.** Déclarer les outils (dans `src/app/commun`), puis `binaires: sectionOutils(BINAIRES)` dans `SCHEMA_REGLAGES` et `RequetesOutils` dans le contrat :

```ts
export const BINAIRES = {
  ffmpeg: { libelle: "ffmpeg", embarque: "ffmpeg-static", systeme: ["ffmpeg"] },
  ffprobe: { libelle: "ffprobe", embarque: "ffprobe-static", champ: "path", systeme: ["ffprobe"] },
} as const satisfies Record<string, DeclarationBinaire>;
```

**2. Principal.**

```ts
const outils = creerOutils(BINAIRES);
const ffmpeg = outils.chemin("ffmpeg", ctx.reglages.lire().binaires);      // ErreurApp OUTIL_ABSENT, en clair, s'il manque
const res = await executerOuEchouer(ffmpeg, {
  args: ["-hide_banner", "-i", entree, "-progress", "pipe:1", "-nostats", sortie],
  signal: ctx.signal,                                                        // annulation : l'outil et ses sous-processus
  surLigne: progressionParCle("out_time_us", duree * 1e6, ctx.progression),  // lignes « cle=valeur »
});
brancherCanauxOutils(outils, () => ctx.reglages.lire().binaires);
const gardien = new GardienOutils();
gardien.demarrer();
observerProcessus((evenement, pid) => (evenement === "lance" ? gardien.ajouter(pid) : evenement === "fini" && gardien.retirer(pid)));
// fermer : gardien.arreter()
```

**3. Interface.** `reglages: { outils: etatOutils }` dans le `moduleApp` : chaque champ de chemin dit « Trouvé sur le système : /opt/homebrew/bin/ffmpeg », ou pourquoi l'outil manque.

## Garanties

- **Aucun outil orphelin** : annulation, délai dépassé ou flux en échec arrêtent l'outil et ses sous-processus (SIGTERM au groupe, puis SIGKILL après 2 s s'il résiste) ; la promesse n'est tenue qu'une fois l'outil vraiment fini, et le gardien n'est prévenu (« fini ») qu'à ce moment.
- **Un flux qui échoue ne bloque pas l'outil** : si `versFlux` échoue (disque plein, volume réseau coupé) ou si le flux `entree` échoue, l'outil est arrêté aussitôt (sinon il resterait bloqué sur sa sortie pleine ou son entrée muette) et `executer()` rejette une `ErreurExecution` `ECRITURE` ou `LECTURE`, au message en français (« gzip : écriture de la sortie impossible. Disque plein… »), **passagère** pour `EIO`, `ENOTCONN`, `ESTALE`, `ETIMEDOUT`… (la file de travaux retente), non passagère pour `ENOSPC`, `EACCES`, `EROFS`. Le flux d'entrée est alors fermé. Une `ErreurApp` levée par le flux de l'appelant passe telle quelle.
- Avec `versFlux`, la promesse attend que le flux ait tout écrit et soit fermé : le fichier peut être renommé aussitôt. Seule l'écriture compte : un Duplex dont la sortie n'est pas lue (`crypto.createHash()`, `PassThrough` lu après coup) ne bloque rien. Une annulation ou le délai (`delaiMs`) concluent aussitôt, même si l'écriture n'aboutit pas (volume bloqué).

## Embarquer un outil (ex. ffmpeg)

`npm i ffmpeg-static ffprobe-static` (en `dependencies` : ils ne doivent pas être empaquetés par Vite) ; les déclarer avec `embarque` (et `champ: "path"` pour ffprobe-static) ; décommenter `asarUnpack` dans `electron-builder.yml` (le chemin `app.asar` → `app.asar.unpacked` est corrigé par `binaires.ts`). Licence : ffmpeg est LGPL ou GPL selon le build, à vérifier avant de diffuser l'app.

## Pièges

- Ne jamais lancer un outil avec `child_process` directement : sans `executer()`, ni l'annulation, ni le délai, ni le gardien ne le connaissent, et il survit à un arrêt brutal.
- Lancée depuis le Finder, l'app a un PATH réduit : la résolution cherche aussi dans `/opt/homebrew/bin` et `/usr/local/bin`.
- ffmpeg `-progress pipe:1` : `out_time_ms` est aussi en microsecondes ; ajouter `-nostats` ; pour une mesure qui ne doit rien écrire, `-f null -` (et `framelog=quiet` pour `ebur128`).
- Un outil qui ne doit jamais durer longtemps : `delaiMs` (erreur `DELAI_OUTIL`).

Tests : `main/processus.test.ts`, `main/gardien.test.ts`.
