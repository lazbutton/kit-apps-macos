# Brique « secrets »

Garder des clés d'API, jetons et mots de passe **chiffrés par le trousseau macOS** (`safeStorage`) dans `userData/secrets.json` (droits 600). L'utilisateur les saisit dans les réglages ; ils ne repartent jamais vers l'interface (seulement masqués : `sk-ant-…a1b2`) et ne s'écrivent jamais dans le journal ni dans le diagnostic.

- **Dépend de** : rien (le cœur seulement).
- Sert à toute app qui appelle un service en ligne (une IA, une API, un stockage…).

## Fichiers

| Où | Quoi |
|---|---|
| `commun/types.ts` | `DeclarationSecret` (nom, libellé, aide), `EtatSecret` (présent, masqué) |
| `commun/contrat.ts` | `RequetesSecrets` (`secrets:lire`, `secret:enregistrer`, `secret:effacer`) |
| `main/secrets.ts` | `Secrets` : `lire(nom)` (en clair, dans le principal seulement), `etats()`, `enregistrer()`, `effacer()` |
| `main/canaux.ts` | `brancherCanauxSecrets(secrets)` |
| `renderer/SectionSecrets.tsx` | `SectionSecrets` (section « Comptes » des réglages), `ChampSecret` |

## Brancher

**1. Commun.** Déclarer les secrets (dans `src/app/commun`) et ajouter `RequetesSecrets` au contrat :

```ts
export const SECRETS: readonly DeclarationSecret[] = [{ nom: "cle_api", libelle: "Clé d'API", aide: "Créée dans la console du service." }];
```

**2. Principal.**

```ts
const secrets = new Secrets(path.join(ctx.donnees, "secrets.json"), SECRETS);
brancherCanauxSecrets(secrets);
const cle = await secrets.lire("cle_api");    // null si absente : le dire clairement à l'utilisateur
```

**3. Interface.** `reglages: { sections: <SectionSecrets declarations={SECRETS} /> }` dans le `moduleApp`.

## Pièges

- Un secret ne passe jamais par un canal vers l'interface, ni par `ctx.journal()`, ni par une erreur affichée : l'appel réseau se fait dans le principal.
- Aucun envoi réseau qui ne soit demandé par la fonctionnalité ; dire à l'utilisateur ce qui part et où.
