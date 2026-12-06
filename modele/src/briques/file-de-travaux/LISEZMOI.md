# Brique « file de travaux »

Traiter des éléments (fichiers, en général) un par un ou par lots, **sans surveillance** : file persistante, travaux simultanés, progression et étape, annulation, pause, priorité, nouvelles tentatives des erreurs passagères, chien de garde d'inactivité, contrôles qualité et rapport par élément, bilan de lot. Côté interface : carte du lot (avancement, temps restant, compteurs qui filtrent), file virtuelle (des milliers de lignes restent fluides), rapport dans l'inspecteur.

- **Dépend de** : `fichiers` (type `Refus`), `prereglages` (chaque travail porte un préréglage ; « Relancer avec »), `outils-externes` (reconnaître une annulation).
- **Souvent avec** : `processus-isoles` (chaque traitement dans son processus), `surveillance` (un dossier qui alimente la file).
- **Exemple complet** : `exemples/traitement-par-lots`.

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `Travail` (état, étape, progression, infos, résumé, sorties, contrôles, erreur et code, journal, essai, reprise…), `EtatFile`, `BilanLot`, `Controle`, `LIBELLES_ETATS` |
| `commun/contrat.ts` | `RequetesTravaux`, `EvenementsTravaux` et leurs listes, à réunir dans le contrat de l'app |
| `commun/reglages.ts` | `SECTION_TRAITEMENT` (simultanés, tentatives, inactivité, veille, notification), `CHAMPS_FILE_AVANCES` (reprise au lancement, historique) |
| `commun/rapport.ts` | `texteRapport()` (Copier le rapport), `texteBilan()` (notification de fin de lot), `niveauGlobal()` |
| `main/travaux.ts` | `FileTravaux` : la file elle-même, sans Electron (testée) ; `ContexteTravail` reçu par la fonction de traitement |
| `main/canaux.ts` | `envoisTravaux()` (mises à jour regroupées vers l'interface), `brancherCanauxTravaux(file, …)` |
| `renderer/etat.ts` | magasins `travaux`, `etatFile`, `dernierBilan`, `selection`, filtre ; `chargerTravaux()`, `brancherTravaux()`, `ajouterTravaux()`, pause, relance des échecs, fichiers produits |
| `renderer/CarteLot.tsx`, `ListeTravaux.tsx`, `LigneTravail.tsx`, `Rapport.tsx`, `BadgeTravail.tsx`, `actions.ts` | l'interface de la file ; styles dans `file-de-travaux.css` |
| `renderer/confirmations.ts`, `annulation.ts` | `confirmerAnnulerTout()` : « Tout annuler » après une alerte qui dit combien de travaux sont en cours et en attente et suit le lot ; le texte de l'alerte (logique pure, `annulation.test.ts`) |

## Brancher

**1. Commun.** Dans `src/app/commun/contrat.ts` : `RequetesApp extends RequetesTravaux`, `EvenementsApp extends EvenementsTravaux`, `...REQUETES_TRAVAUX`, `...EVENEMENTS_TRAVAUX`. Dans `src/app/commun/reglages.ts` : `traitement: SECTION_TRAITEMENT`, et `...CHAMPS_FILE_AVANCES` dans une section « Avancé ».

**2. Principal** (`src/app/main`) : une fonction de traitement, la file, ses canaux, et les crochets qui en dépendent.

```ts
const envois = envoisTravaux();
const r = () => ctx.reglages.lire();
const fichierFile = path.join(ctx.donnees, "travaux.json");
const file = new FileTravaux({
  simultanes: () => r().traitement.simultanes,
  tentatives: () => r().traitement.tentatives,
  inactivite: () => (r().traitement.inactiviteMin ?? 0) * 60_000,
  historique: () => r().avance.historique,
  reprendre: () => r().avance.reprendre,
  stockage: ctx.persister ? { charger: () => lireJson(fichierFile) as DonneesFile | undefined, enregistrer: (d) => ecrireJson(fichierFile, d) } : undefined,
  executer: (c) => traiter(c, …),            // voir « La fonction de traitement »
  surMaj: (t) => (envois.surMaj(t), ctx.signalerActivite()),
  surRetrait: (ids) => (envois.surRetrait(ids), ctx.signalerActivite()),
  surEtat: (e) => (envois.surEtat(e), ctx.signalerActivite()),
  surFinDeLot: (b) => (envois.surFinDeLot(b), ctx.notifier("Lot terminé", texteBilan(b))),
});
brancherCanauxTravaux(file, { ajouter: …, prereglage: (id) => … });
return {
  activite: () => ({ enCours: file.enCours() ? "Des fichiers sont en cours de traitement…" : null, garderEveille: …, pastille: …, avancement: file.avancementLot() }),
  fermer: () => file.fermer(),
};
```

Ajouter : `file.ajouter({ entree, taille, prereglageId, prereglageNom, origine })` (renvoie le travail, ou `null` s'il est déjà dans la file avec ce préréglage). La lecture des dossiers déposés et les refus motivés viennent de la brique `fichiers` (`developper()`).

**3. Interface** (`src/app/renderer`) : `chargerTravaux()` dans `moduleApp.charger`, `brancherTravaux()` dans `moduleApp.brancher` ; dans le centre, `<CarteLot />` puis `<ListeTravaux />` (une `Depot` autour pour déposer) ; dans l'inspecteur, `<Rapport travail={…} />` du travail `selection`. Les actions de menu (pause, relancer les échecs, filtres ⌘1 à ⌘5…) appellent les fonctions de `renderer/etat.ts`, sauf « Tout annuler » (⌘.) : `void confirmerAnnulerTout()` de `renderer/confirmations.ts`, comme le bouton de la carte du lot, jamais `annulerTout()` directement (une commande destructrice confirme partout pareil). L'alerte suit le lot pendant qu'elle attend et se retire seule quand il n'y a plus rien à annuler ; demandée deux fois, elle ne s'affiche qu'une fois.

## La fonction de traitement

Elle reçoit un `ContexteTravail` et rend `{ sorties, controles, resume }` :

```ts
ctx.etape("analyse", "Mesure");                     // En attente → Analyse… (barre indéterminée)
ctx.info("Durée", "32:07", { ligne: true });         // rapport + ligne de la file
ctx.etape("traitement", "Rendu WAV 1/2");            // Traitement 42 % (ctx.progression(0.42))
ctx.journal("limiteur appliqué : −0,8 dB");          // une décision, gardée dans le rapport
ctx.siEchec(() => …);                                // nettoyage si le travail échoue ou est annulé
ctx.etape("verification");                           // re-mesurer ce qui a été produit
return { sorties, controles: [controleNiveau(…)], resume: "−13,9 → −23,0 LUFS" };
```

| Le traitement fournit | L'utilisateur le voit |
|---|---|
| `ctx.etape(…, "Rendu WAV 1/2")` | sous le nom pendant le calcul, et dans l'encadré du rapport |
| `ctx.info(libelle, valeur, { ligne: true })` | après la taille, sous le nom (une ou deux valeurs courtes au plus) ; sans `ligne` : dans le rapport seulement |
| `resume` | sous le nom d'un élément prêt (mono) et dans l'encadré vert |
| premier contrôle `attention` (`libelle`, `mesure`, `detail`) | sous le nom d'un élément à vérifier ; tous dans l'encadré jaune |
| message d'une `ErreurApp` | sous le nom, en rouge, et dans l'encadré « Rien n'a été produit » : ce qui s'est passé, puis quoi faire |

Le pire niveau des contrôles donne l'état final : `ok` et `info` → Prêt, `attention` → À vérifier (produit), `erreur` → Erreur (« rien n'a été produit » : le traitement doit alors supprimer ce qu'il a écrit).

## Ce qu'elle garantit

| Garantie | Comment | À respecter dans le traitement |
|---|---|---|
| Rien n'est perdu à la fermeture ni à un plantage | file écrite dans `travaux.json` (au plus une fois par seconde, au premier changement), travaux interrompus remis en attente et repris au lancement (« repris ») | un travail repris recommence du début : il doit être rejouable |
| Annuler arrête vraiment | `ctx.signal` ; avec `processus-isoles`, le processus est tué s'il ne répond pas | passer `signal: ctx.signal` aux outils (`executer()`), le vérifier dans les boucles longues |
| Un travail bloqué ne bloque pas la file | chien de garde : sans signe de vie pendant `traitement.inactiviteMin`, erreur `INACTIVITE` ; étape, progression, journal, info comptent | dans un long calcul silencieux, appeler `ctx.battement()` |
| Les erreurs passagères se réparent seules | erreur passagère (`EBUSY`, `ETIMEDOUT`, `ECONNRESET`, `ESTALE`, `EIO`…, ou `ErreurApp` `{ transitoire: true }`) retentée après 2 s, 4 s, 8 s… ; « Nouvel essai » dans la file | `throw new ErreurApp("Serveur indisponible.", "RESEAU", { transitoire: true })` |
| Chaque erreur se comprend | message en français, code stable, journal du travail dans le rapport | `throw new ErreurApp(message, "CODE")` plutôt qu'une `Error` anonyme ; `ctx.journal()` pour ce qui aide à comprendre |
| Le bilan d'un lot est exact et ses échecs restent relançables, même plus grand que l'historique | les travaux terminés du lot en cours ne sont jamais élagués (liste, compteur, « Relancer les échecs », `travaux.json`) ; l'historique réglé (`avance.historique`) s'applique à la fin du lot, une fois le bilan donné, et au lancement, en retirant les plus anciens et les erreurs en dernier : elles restent à voir et à relancer | rien |
| L'interface reste fluide | mises à jour regroupées (20 par seconde au plus), liste virtuelle | rien |

## Pièges

- Ajouter un champ à `Travail` : le type, une valeur par défaut dans `normaliser()` de `main/travaux.ts` (les `travaux.json` d'une version précédente ne l'ont pas) et le travail factice de `renderer/catalogue.tsx`.
- Un enregistrement regroupé s'écrit au plus une fois par intervalle, au premier changement : ne pas le repousser à chaque changement, il ne s'écrirait jamais pendant un lot.
- Après un changement de la file, du traitement ou du cycle de vie : l'essai d'arrêt brutal de l'exemple (`outils/arret-brutal.mjs`) tue l'app en plein lot, la relance et vérifie que rien n'est perdu ni ne traîne ; l'adapter à l'app.

Tests : `main/travaux.test.ts`, `renderer/annulation.test.ts`.
