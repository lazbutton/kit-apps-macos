#!/bin/zsh
# Vérifie le kit de bout en bout après une modification, sur deux projets d'essai :
#  1. l'app vierge : installation, contrôles (types, tests, design system), mode développement,
#     construction, captures de l'accueil et du catalogue des composants et des briques ;
#  2. l'exemple traitement-par-lots : installation, contrôles, construction, outil en ligne de commande,
#     essai d'arrêt brutal, capture d'un lot en cours ;
#  3. l'exemple bibliotheque-audio : installation, contrôles, icône, construction, captures de la
#     démonstration (liste, puis un son choisi : forme d'onde et fiche).
#   ./verifier-kit.sh [dossier]      (par défaut : un dossier temporaire)
set -euo pipefail

kit="${0:A:h}"
base="${1:-$(mktemp -d)}"
vierge="$base/essai-kit"
exemple="$base/essai-exemple"
audio="$base/essai-audio"

# ------------------------------------------------------------------ 1. app vierge
"$kit/nouveau-projet.sh" "Essai Kit" "$vierge"
cd "$vierge"

# Electron doit être téléchargé dès l'installation : electron-vite dev ne le fait pas lui-même.
[[ -f node_modules/electron/path.txt ]] || { echo "Electron n'est pas installé (postinstall install-electron)" >&2; exit 1; }
# une première icône est dessinée à la création (npm run icone)
[[ -f build/icon.svg && -f build/icon.png ]] || { echo "L'icône de départ n'a pas été produite (outils/icone.mjs)" >&2; exit 1; }

# npm run dev, comme le premier lancement d'un utilisateur : la capture referme l'app, puis electron-vite.
KIT_CAPTURE="$vierge/capture-dev.png" npm run -s dev > "$vierge/dev.log" 2>&1 || { tail -20 "$vierge/dev.log" >&2; exit 1; }
[[ -f "$vierge/capture-dev.png" ]] || { echo "npm run dev n'a pas ouvert la fenêtre (voir dev.log)" >&2; exit 1; }

npm run -s build
npm run -s capture -- "$vierge/capture-catalogue.png" --sans-build --catalogue --taille 1280x1000

# ------------------------------------------------------------------ 2. exemple
"$kit/nouveau-projet.sh" "Essai Exemple" "$exemple" --exemple traitement-par-lots
cd "$exemple"
npm run -s build
print -r -- "Le traitement ne modifie jamais la source." > "$exemple/exemple.txt"
node out/main/cli.js "$exemple/exemple.txt" --donnees "$exemple/.donnees-cli" > /dev/null
npm run -s arret-brutal -- --sans-build
npm run -s capture -- "$exemple/capture-demo.png" --sans-build --demo

# ------------------------------------------------------------------ 3. exemple bibliotheque-audio
"$kit/nouveau-projet.sh" "Essai Audio" "$audio" --exemple bibliotheque-audio
cd "$audio"
npm run -s build
npm run -s capture -- "$audio/capture-demo.png" --sans-build --demo
npm run -s capture -- "$audio/capture-son.png" --sans-build --demo --script 'setTimeout(() => document.querySelectorAll(".lignes .ligne")[1]?.click(), 300)'

echo "Kit vérifié : $base"
echo "  à regarder : essai-kit/capture-dev.png, essai-kit/capture-catalogue.png, essai-kit/build/icon.png,"
echo "               essai-exemple/capture-demo.png, essai-audio/capture-demo.png, essai-audio/capture-son.png"
