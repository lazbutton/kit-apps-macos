# Brique « dossier surveillé »

Traiter tout fichier qui arrive dans un dossier (et ses sous-dossiers) **une seule fois, une fois sa copie terminée** : fichier lu après quelques secondes sans changement de taille, mémoire des fichiers déjà vus (`surveillance.json`), sorties de l'app ignorées. Elle tient des semaines : volumes réseau scrutés (macOS n'y signale pas les changements), dossier disparu signalé puis surveillance reprise à son retour, reprise au lancement (même si le volume n'est pas encore monté) avec les fichiers arrivés pendant la fermeture.

- **Dépend de** : `prereglages` (le préréglage appliqué aux fichiers qui arrivent ; choix dans le dialogue).
- **Souvent avec** : `file-de-travaux` (les fichiers arrivés y sont confiés), `fichiers` (reconnaître les sorties).

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `EtatSurveillance` (dossier, préréglage, fichiers confiés, mode natif ou scrutation, problème en cours) |
| `commun/reglages.ts` | `SECTION_SURVEILLANCE` (stabilité, scrutation) |
| `commun/contrat.ts` | `RequetesSurveillance`, `EvenementsSurveillance` |
| `main/surveillance.ts` | `Surveillance` (chokidar), `MemoireTraites` |
| `main/canaux.ts` | `brancherCanauxSurveillance(surveillance, { prereglageExiste })` |
| `renderer/etat.ts` | magasins `surveillance` et `dialogueSurveillance` ; `chargerSurveillance()`, `brancherSurveillance()` |
| `renderer/GroupeSurveillance.tsx` | `GroupeSurveillance` (barre latérale), `PastilleSurveillance` (en-tête sans barre latérale) |
| `renderer/DialogueSurveillance.tsx` | choisir le dossier, le préréglage, traiter ou non les fichiers déjà présents ; arrêter |

## Brancher

**1. Commun.** `surveillance: SECTION_SURVEILLANCE` dans les réglages ; `RequetesSurveillance` et `EvenementsSurveillance` dans le contrat.

**2. Principal.**

```ts
const memoire = new MemoireTraites(ctx.persister ? path.join(ctx.donnees, "surveillance.json") : null);
const surveillance = new Surveillance({
  accepte: (chemin) => estAccepte(chemin, EXTENSIONS),
  ignore: (chemin, racine) => estSortie(chemin, racine),               // fichiers produits, temporaires, sous-dossier de sortie
  stabiliteMs: () => ctx.reglages.lire().surveillance.stabiliteS * 1000,
  scrutation: () => ctx.reglages.lire().surveillance.scrutation,
  surFichier: (chemin, taille, prereglageId) => file.ajouter({ entree: chemin, taille, prereglageId, …, origine: "surveillance" }),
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
// fermer : memoire.enregistrer() ; await surveillance.liberer()
```

**3. Interface.** `chargerSurveillance()` / `brancherSurveillance()` dans le `moduleApp` ; `<GroupeSurveillance />` dans la barre latérale ; `{useMagasin(dialogueSurveillance) && <DialogueSurveillance onFermer={…} />}` dans `App` ; une action de menu « Surveiller un dossier… » (⇧⌘O) qui fait `dialogueSurveillance.ecrire(true)`.

## Pièges

- Ne pas écrire de sorties qui ressemblent à des entrées : le modèle de nom (étiquette) et le sous-dossier de sortie les font reconnaître (`ignore`).
- Sur un volume réseau (SMB, AFP, NFS…), la détection passe par la scrutation (toutes les 2 s) ; `scrutation: "toujours"` la force partout.

Tests : `main/surveillance.test.ts`.
