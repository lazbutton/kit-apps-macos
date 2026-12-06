# Brique « apercus »

Montrer à l'interface **les fichiers du disque** (une image, un son, une vidéo) sans lui ouvrir le disque : le principal donne à chaque fichier une adresse `apercu://f/<chemin encodé>`, que l'interface met dans `<img src>`, `<audio src>` ou `<video src>`. Le protocole ne sert **que les fichiers que l'app déclare connus** (403 pour tout autre), gère les plages d'octets (se déplacer dans un son ou une vidéo sans tout charger) et peut servir un autre fichier à la place (une conversion).

- **Dépend de** : rien (le cœur seulement). La brique `ecoute` s'appuie sur elle.
- Sert à toute app qui montre ou fait entendre des fichiers de l'utilisateur : bibliothèque, visionneuse, préécoute, vignettes.
- **Sans interface ni canal** : seulement des adresses.

## Fichiers

| Où | Quoi |
|---|---|
| `main/adresse.ts` | `SCHEMA_APERCU`, `urlApercu(chemin)` → `apercu://f/…`, `cheminDeUrl(url)` (null si l'adresse n'en est pas une) ; sans Electron |
| `main/protocole.ts` | déclare le schéma au cœur **au chargement du module** (`declarerSchema` de `@principal/protocoles`) ; `brancherApercus({ connu, source? })` inscrit le gestionnaire |
| `main/servir.ts` | `servirFichier(chemin, requete, type)` : réponse 200, 206 (plage) ou 416, en flux |
| `main/types-mime.ts` | `typeMime(chemin)` : images, sons, vidéos (sinon `application/octet-stream`) |

## Brancher

**1. Principal** (`src/app/main/index.ts`, qui doit **importer** `protocole.ts` : le cœur le charge avant que l'app soit prête, seul moment où un schéma peut être déclaré) :

```ts
import { brancherApercus } from "@briques/apercus/main/protocole";
import { urlApercu } from "@briques/apercus/main/adresse";

// dans creerApp
brancherApercus({ connu: (chemin) => service.connu(chemin) });

// chaque élément envoyé à l'interface porte son adresse
const element = { chemin, nom: path.basename(chemin), url: urlApercu(chemin) };
```

**2. Interface.** `<img src={element.url} />`, `<audio src={element.url} />` : rien d'autre. Pour faire entendre des sons, préférer la brique `ecoute` (lecteur, forme d'onde, conversions).

**3. CSP.** `src/renderer/index.html` autorise déjà `apercu:` pour `img-src` et `media-src`. Le schéma n'est pas ouvert à CORS : un `fetch()` de l'interface vers ces adresses échoue, même avec `apercu:` dans `connect-src`. Pour lire des octets dans l'interface (décoder un son…), passer par un canal IPC, comme la forme d'onde de la brique `ecoute`.

**Servir une conversion** (un format que Chromium ne lit pas) : `source: (chemin, adresse, signal) => …` rend le fichier à servir à la place ; `adresse.searchParams` porte la demande de l'interface (`?convertir` pour la brique écoute) ; `signal` (facultatif) est celui de la requête (une erreur levée après son abandon n'est pas journalisée). Attention : Electron 45 ne l'abandonne pas quand une balise `<audio>` lâche la requête (vérifié) ; pour arrêter une conversion devenue inutile, s'appuyer aussi sur ce que fait l'interface (autre son choisi, lecture arrêtée).

## Garanties

- Un fichier que `connu()` refuse n'est jamais lu : l'interface ne peut pas fabriquer une adresse vers `~/.ssh`. Elle n'a pas d'autre chemin vers le disque : le cœur la sert par `app://interface/` (jamais en `file://`), et la CSP ne laisse passer que `apercu:` pour les fichiers.
- Le fichier est lu en flux, par plages : un son d'une heure ne passe pas en mémoire.
- Rien n'est écrit : la brique ne fait que lire.

## Pièges

- **`connu()` est la seule barrière** : y mettre exactement ce que l'app a trouvé ou ce que l'utilisateur a choisi (pas « tout ce qui est sous le dossier personnel »). La même fonction sert d'habitude à `cheminConnu` (Finder) et aux canaux qui reçoivent un chemin.
- Le schéma est déclaré à l'import : un `import` dynamique ou tardif de `protocole.ts` arrive trop tard (erreur `PROTOCOLE_TARDIF` au chargement). Ne jamais appeler `protocol.registerSchemesAsPrivileged` soi-même : un second appel remplace le premier, et le schéma déclaré ainsi perd sans bruit ses privilèges (lecture en flux, `fetch`, contexte sûr) ; passer par `declarerSchema()`.
- Un fichier réécrit sous le même nom garde son adresse : les réponses sont en `Cache-Control: no-store`, mais une `<img>` dont l'adresse ne change pas n'est pas redessinée ; ajouter un paramètre (`${url}?v=${modifie}`), que `cheminDeUrl` ignore.
