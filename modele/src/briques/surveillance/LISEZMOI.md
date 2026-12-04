# Brique « dossier surveillé »

Traiter tout fichier qui arrive dans un dossier (et ses sous-dossiers) **une seule fois, une fois sa copie terminée** : fichier lu après quelques secondes sans changement de taille, mémoire des fichiers déjà vus (`surveillance.json`), sorties de l'app ignorées. Elle tient des semaines : volumes réseau scrutés (macOS n'y signale pas les changements), dossier disparu signalé puis surveillance reprise à son retour, reprise au lancement (même si le volume n'est pas encore monté) avec les fichiers arrivés pendant la fermeture.

- **Dépend de** : `prereglages` (le préréglage appliqué aux fichiers qui arrivent ; choix dans le dialogue).
- **Souvent avec** : `file-de-travaux` (les fichiers arrivés y sont confiés), `fichiers` (reconnaître les sorties).

## Garanties

- **Chaque version d'un fichier est confiée une fois.** Une version, c'est chemin + taille + date de modification. Une copie qui marque une pause plus longue que la stabilité (SMB, Wi-Fi) est d'abord lue partielle, puis sa version complète arrive par un changement (`change`) et est confiée à son tour : à l'app de remplacer la version partielle (voir « Ce que la brique demande à l'app »). Un changement sans modification (même taille, même date) ne redéclenche rien.
- **Copie du Finder en cours ignorée.** Tant qu'il copie, le Finder donne au fichier une date de création au 24/01/1984 (`copieFinderEnCours()`) : le fichier n'est ni confié ni noté ; il l'est quand la copie se termine.
- **Sorties de l'app ignorées**, qu'elles apparaissent ou changent (`ignore`) : pas de boucle quand la sortie est dans le dossier surveillé.
- **Rien de perdu après un arrêt brutal.** Un fichier est d'abord confié à l'app (`surFichier`), ensuite seulement noté comme vu ; la mémoire n'est écrite sur disque qu'après `avantEnregistrement`. Si `surFichier` lève (ou rejette), le fichier n'est pas noté : il sera repris à son prochain changement ou au prochain démarrage. Au pire, un arrêt brutal fait retraiter un fichier, jamais l'oublier.

## Ce que la brique demande à l'app

- `surFichier(chemin, taille, prereglageId, modifieLe)` prend le fichier en charge (le met dans sa file) ; il peut être asynchrone : le fichier est noté quand la promesse est tenue. Il est rappelé pour chaque nouvelle version : si une version précédente attend ou tourne encore, l'annuler et la remplacer (l'exemple le fait dans `confierFichierSurveille`). Pour reconnaître une version déjà confiée (reprise au lancement), comparer la taille **et** `modifieLe` (date de modification, ms) : un ré-export de même durée ou une copie qui préalloue le fichier (Explorateur Windows sur SMB) garde la même taille ; s'en tenir à la taille oublierait la nouvelle version.
- `avantEnregistrement` (option de `MemoireTraites`) écrit sur disque ce que l'app a fait des fichiers confiés, avant la mémoire : avec la file de travaux, `file.enregistrerMaintenant()`. Sans lui, un arrêt brutal entre l'écriture de la mémoire et celle de la file perd le fichier (« déjà vu », mais absent de la file).

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `EtatSurveillance` (dossier, préréglage, fichiers confiés, mode natif ou scrutation, problème en cours) |
| `commun/reglages.ts` | `SECTION_SURVEILLANCE` (stabilité, scrutation) |
| `commun/contrat.ts` | `RequetesSurveillance`, `EvenementsSurveillance` |
| `main/surveillance.ts` | `Surveillance` (chokidar), `MemoireTraites` (option `avantEnregistrement`), `copieFinderEnCours()` |
| `main/canaux.ts` | `brancherCanauxSurveillance(surveillance, { prereglageExiste })` |
| `renderer/etat.ts` | magasins `surveillance` et `dialogueSurveillance` ; `chargerSurveillance()`, `brancherSurveillance()` |
| `renderer/GroupeSurveillance.tsx` | `GroupeSurveillance` (barre latérale), `PastilleSurveillance` (en-tête sans barre latérale) |
| `renderer/DialogueSurveillance.tsx` | choisir le dossier, le préréglage, traiter ou non les fichiers déjà présents ; arrêter |

## Brancher

**1. Commun.** `surveillance: SECTION_SURVEILLANCE` dans les réglages ; `RequetesSurveillance` et `EvenementsSurveillance` dans le contrat.

**2. Principal.**

```ts
// la file (travaux.json) est écrite juste avant la mémoire : un fichier « déjà vu » est toujours dans la file
const memoire = new MemoireTraites(ctx.persister ? path.join(ctx.donnees, "surveillance.json") : null, {
  avantEnregistrement: () => file.enregistrerMaintenant(),
});
const surveillance = new Surveillance({
  accepte: (chemin) => estAccepte(chemin, EXTENSIONS),
  ignore: (chemin, racine) => estSortie(chemin, racine),               // fichiers produits, temporaires, sous-dossier de sortie
  stabiliteMs: () => ctx.reglages.lire().surveillance.stabiliteS * 1000,
  scrutation: () => ctx.reglages.lire().surveillance.scrutation,
  // nouvelle version d'un fichier encore dans la file : annuler l'ancienne, attendre son arrêt, puis ajouter
  // (voir confierFichierSurveille dans exemples/traitement-par-lots/src/app/main/services.ts)
  surFichier: (chemin, taille, prereglageId, modifieLe) => {
    file.ajouter({ entree: chemin, taille, prereglageId, …, origine: "surveillance" });
  },
  surEtat: (e) => {
    ctx.etat.ecrire("surveillance", e.active ? { dossier: e.dossier, prereglageId: e.prereglageId } : null);   // pour reprendre au lancement
    emettreDe<EvenementsSurveillance>()("surveillance:etat", e);
  },
  memoire,
});
brancherCanauxSurveillance(surveillance, { prereglageExiste: (id) => !!prereglages.lire(id) });
// au lancement (pas pendant une capture) : reprendre
const s = ctx.etat.lire<{ dossier: string; prereglageId: string } | null>("surveillance");
if (s) await surveillance.demarrer(s.dossier, s.prereglageId, { existants: "traiter", attendre: true });
// fermer : await surveillance.liberer() (plus rien n'arrive) ; await file.fermer() ; memoire.enregistrer()
```

**3. Interface.** `chargerSurveillance()` / `brancherSurveillance()` dans le `moduleApp` ; `<GroupeSurveillance />` dans la barre latérale ; `{useMagasin(dialogueSurveillance) && <DialogueSurveillance onFermer={…} />}` dans `App` ; une action de menu « Surveiller un dossier… » (⇧⌘O) qui fait `dialogueSurveillance.ecrire(true)`.

## Pièges

- Ne pas écrire de sorties qui ressemblent à des entrées : le modèle de nom (étiquette) et le sous-dossier de sortie les font reconnaître (`ignore`).
- Sur un volume réseau (SMB, AFP, NFS…), la détection passe par la scrutation (toutes les 2 s) ; `scrutation: "toujours"` la force partout.
- Une copie qui s'interrompt plus longtemps que la stabilité donne une version partielle traitée pour rien (et sa sortie) avant la version complète : allonger « Attendre la fin de la copie » sur un réseau lent.
- La fin d'une copie du Finder n'est vue que si la date de modification change (le Finder y remet celle de l'original) : c'est le cas en pratique.

Tests : `main/surveillance.test.ts`.
