# Brique « préréglages »

Des « modes » nommés que l'utilisateur choisit, duplique et modifie : un préréglage = une enveloppe commune (id, nom, description, étiquette, intégré, ordre) + des paramètres propres à l'app, décrits par **son** schéma (`SCHEMA_PREREGLAGE`). Les préréglages intégrés (livrés avec l'app, JSON) se lisent seulement : on les duplique pour les modifier ; ceux de l'utilisateur vivent dans `userData/prereglages/<id>.json`. Côté interface : la liste (barre latérale), le sélecteur de l'en-tête et la fiche éditable, construite depuis le schéma et enregistrée toute seule.

- **Dépend de** : rien (le cœur seulement).
- **Utilisée par** : `file-de-travaux` (chaque travail porte un préréglage), `surveillance` (le préréglage du dossier surveillé).
- Sert à toute app où l'utilisateur prépare des « recettes » réutilisables : modes d'export, profils, modèles de document, presets d'effets…

## Fichiers

| Où | Quoi |
|---|---|
| `commun/prereglage.ts` | `Prereglage<P>`, `validerPrereglage(brut, schema)`, `identifiantLibre()`, `nomLibre()` |
| `commun/contrat.ts` | `RequetesPrereglages`, `EvenementsPrereglages` |
| `main/prereglages.ts` | `Prereglages<P>` : intégrés + personnels, lister, lire, enregistrer, dupliquer, supprimer, `surChangement` ; `prereglagesIntegres()` |
| `main/canaux.ts` | `brancherCanauxPrereglages(prereglages, { surSuppression })` |
| `renderer/etat.ts` | magasins `prereglages` et `choixPrereglage` (l'actif, mémorisé) ; `usePrereglageActif()`, `choisirPrereglage()`, `dupliquerPrereglage()`, `supprimerPrereglage()` (avec « Annuler ») |
| `renderer/FichePrereglage.tsx` | fiche de l'inspecteur : en-tête, sections de l'app (`avant`), paramètres (FormulaireSchema) |
| `renderer/SelecteurPrereglage.tsx` | le préréglage actif dans l'en-tête, liste en menu natif |

## Brancher

**1. Commun.** Le schéma des paramètres dans `src/app/commun` (ex. `traitement.ts`) :

```ts
export const SCHEMA_PREREGLAGE = { type: "objet", libelle: "Préréglage", champs: { cible: { type: "nombre", libelle: "Cible", defaut: -23, min: -40, max: -5, unite: "LUFS" } } } as const satisfies SchemaObjet;
export type ParametresPrereglage = Valeur<typeof SCHEMA_PREREGLAGE>;
```

Puis le contrat : `RequetesApp extends RequetesPrereglages`, `EvenementsApp extends EvenementsPrereglages`, et leurs listes.

**2. Principal.** Les préréglages intégrés sont des JSON de `ressources/prereglages/`, embarqués à la construction :

```ts
const INTEGRES = import.meta.glob("../../../ressources/prereglages/*.json", { eager: true, import: "default" }) as Record<string, unknown>;
const prereglages = new Prereglages<ParametresPrereglage>(path.join(ctx.donnees, "prereglages"), { schema: SCHEMA_PREREGLAGE, integres: INTEGRES });
brancherCanauxPrereglages(prereglages);
```

Un test de l'app vérifie que les intégrés sont valides : `expect(prereglagesIntegres({ schema, integres }).erreurs).toEqual([])`.

**3. Interface.** `chargerPrereglages()` et `brancherPrereglages()` dans le `moduleApp` ; la liste dans la barre latérale (`ElementBarre` par préréglage, menu contextuel Dupliquer / Modifier / Supprimer) ; `<SelecteurPrereglage />` dans l'en-tête ; dans l'inspecteur :

```tsx
<FichePrereglage prereglage={usePrereglageActif()} schema={SCHEMA_PREREGLAGE} avant={(brouillon) => <BlocDestination … />} />
```

Pour réagir au changement de préréglage actif (refermer un rapport ouvert…) : `choixPrereglage.abonner(…)` dans `moduleApp.brancher`.

## Pièges

- Un préréglage invalide sur disque est ignoré et signalé dans le journal ; un enregistrement invalide est refusé avec ses erreurs (en français, affichées dans la fiche).
- Changer le schéma : les préréglages personnels existants sont réparés à la lecture (valeurs par défaut pour les champs nouveaux) ; mettre à jour les intégrés.
- L'étiquette (`RADIO`, `WEB`…) sert au nom des fichiers produits (jeton `{etiquette}` de la brique `fichiers`).

Tests : `main/prereglages.test.ts`.
