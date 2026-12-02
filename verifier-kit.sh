#!/bin/zsh
# Vérifie le kit de bout en bout après une modification : crée un projet d'essai, l'installe, lance
# les contrôles (types, tests, design system), le mode développement, la construction, l'outil en
# ligne de commande, l'essai d'arrêt brutal et deux captures à regarder.
#   ~/Desktop/kit/verifier-kit.sh [dossier]      (par défaut : un dossier temporaire)
set -euo pipefail

kit="${0:A:h}"
dossier="${1:-$(mktemp -d)/essai-kit}"

"$kit/nouveau-projet.sh" "Essai Kit" "$dossier"
cd "$dossier"

# Electron doit être téléchargé dès l'installation : electron-vite dev ne le fait pas lui-même.
[[ -f node_modules/electron/path.txt ]] || { echo "Electron n'est pas installé (postinstall install-electron)" >&2; exit 1; }

# npm run dev, comme le premier lancement d'un utilisateur : la capture referme l'app, puis electron-vite.
KIT_CAPTURE="$dossier/capture-dev.png" npm run -s dev > "$dossier/dev.log" 2>&1 || { tail -20 "$dossier/dev.log" >&2; exit 1; }
[[ -f "$dossier/capture-dev.png" ]] || { echo "npm run dev n'a pas ouvert la fenêtre (voir dev.log)" >&2; exit 1; }

npm run -s build
print -r -- "Le traitement ne modifie jamais la source." > "$dossier/exemple.txt"
node out/main/cli.js "$dossier/exemple.txt" --donnees "$dossier/.donnees-cli" > /dev/null
npm run -s arret-brutal -- --sans-build
npm run -s capture -- "$dossier/capture-demo.png" --sans-build --demo
npm run -s capture -- "$dossier/capture-catalogue.png" --sans-build --catalogue --taille 1280x1000

echo "Kit vérifié : $dossier"
echo "  à regarder : capture-dev.png, capture-demo.png, capture-catalogue.png"
