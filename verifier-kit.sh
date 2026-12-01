#!/bin/zsh
# Vérifie le kit de bout en bout après une modification : crée un projet d'essai, l'installe, lance
# les contrôles (types, tests, design system), la construction, l'outil en ligne de commande et deux
# captures à regarder.
#   ~/Desktop/kit/verifier-kit.sh [dossier]      (par défaut : un dossier temporaire)
set -euo pipefail

kit="${0:A:h}"
dossier="${1:-$(mktemp -d)/essai-kit}"

"$kit/nouveau-projet.sh" "Essai Kit" "$dossier"
cd "$dossier"
npm run -s build
print -r -- "Le traitement ne modifie jamais la source." > "$dossier/exemple.txt"
node out/main/cli.js "$dossier/exemple.txt" --donnees "$dossier/.donnees-cli" > /dev/null
npm run -s capture -- "$dossier/capture-demo.png" --sans-build --demo
npm run -s capture -- "$dossier/capture-catalogue.png" --sans-build --catalogue --taille 1280x1000

echo "Kit vérifié : $dossier"
echo "  à regarder : capture-demo.png, capture-catalogue.png"
