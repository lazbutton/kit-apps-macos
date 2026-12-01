#!/bin/zsh
# Crée un nouveau projet à partir du kit (app Electron sombre + design system + guide pour les IA).
#   ~/Desktop/kit/nouveau-projet.sh "Mon Projet" [dossier]      dossier par défaut : ~/Desktop/<identifiant>
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage : $0 \"Nom du projet\" [dossier]" >&2
  exit 2
fi
nom="$1"
# identifiant : minuscules, sans accents, tirets
identifiant=$(print -r -- "$nom" | perl -CSD -MUnicode::Normalize -ne 'print lc(NFD($_) =~ s/\pM//gr) =~ s/[^a-z0-9]+/-/gr =~ s/^-+|-+$//gr')
[[ -n "$identifiant" ]] || { echo "Nom invalide" >&2; exit 2; }
cible="${2:-$HOME/Desktop/$identifiant}"
kit="${0:A:h}/modele"

if [[ -e "$cible" ]]; then
  echo "Le dossier existe déjà : $cible" >&2
  exit 1
fi

mkdir -p "$cible"
cp -R "$kit/" "$cible/"
cd "$cible"
# remplace les marques {{NOM}} et {{IDENTIFIANT}} dans tous les fichiers texte
for f in $(grep -rl -e '{{NOM}}' -e '{{IDENTIFIANT}}' . 2>/dev/null); do
  NOM="$nom" IDENT="$identifiant" perl -pi -e 's/\{\{NOM\}\}/$ENV{NOM}/g; s/\{\{IDENTIFIANT\}\}/$ENV{IDENT}/g' "$f"
done
# variables du mode capture : NOM_CAPTURE → MONPROJET_CAPTURE
prefixe=$(print -r -- "$identifiant" | tr '[:lower:]-' '[:upper:]_')
for f in main.js AGENTS.md; do
  perl -pi -e "s/NOM_CAPTURE/${prefixe}_CAPTURE/g" "$f"
done

git init -q
npm install --no-audit --no-fund --silent
npm run -s design
git add -A
git commit -q -m "Projet créé avec le kit PLANTGEN"

echo "Projet « $nom » prêt : $cible"
echo "  cd \"$cible\" && npm start"
