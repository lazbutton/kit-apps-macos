#!/bin/zsh
# Crée un nouveau projet à partir du kit : app macOS Electron + TypeScript + React (style opencode),
# traitement de fichiers par lots, design system et guide pour les IA.
#   ~/Desktop/kit/nouveau-projet.sh "Mon Projet"                          → ~/Desktop/mon-projet
#   ~/Desktop/kit/nouveau-projet.sh "Mon Projet" ~/Code/projet            dossier au choix
#   ~/Desktop/kit/nouveau-projet.sh "Antenne" --spec ~/Desktop/spec.md   copie la spécification dans docs/SPEC.md
#   --sans-installation : ni npm install ni contrôles (plus rapide, hors ligne)
set -euo pipefail

moi="$0"
usage() {
  echo "Usage : $moi \"Nom du projet\" [dossier] [--spec fichier.md] [--sans-installation]" >&2
  exit 2
}

nom=""
cible=""
spec=""
installer=1
while (( $# )); do
  case "$1" in
    --spec) [[ $# -ge 2 ]] || usage; spec="$2"; shift 2 ;;
    --sans-installation) installer=0; shift ;;
    -h|--aide) usage ;;
    -*) echo "Option inconnue : $1" >&2; usage ;;
    *)
      if [[ -z "$nom" ]]; then nom="$1"
      elif [[ -z "$cible" ]]; then cible="$1"
      else usage
      fi
      shift ;;
  esac
done
[[ -n "$nom" ]] || usage
[[ "$nom" != *'"'* && "$nom" != *'\'* ]] || { echo "Nom invalide : sans guillemet ni barre oblique inverse" >&2; exit 2; }

# identifiant : minuscules, sans accents, tirets
identifiant=$(print -r -- "$nom" | perl -CSD -MUnicode::Normalize -ne 'print lc(NFD($_) =~ s/\pM//gr) =~ s/[^a-z0-9]+/-/gr =~ s/^-+|-+$//gr')
[[ -n "$identifiant" ]] || { echo "Nom invalide" >&2; exit 2; }
cible="${cible:-$HOME/Desktop/$identifiant}"
kit="${0:A:h}/modele"

[[ ! -e "$cible" ]] || { echo "Le dossier existe déjà : $cible" >&2; exit 1; }
[[ -z "$spec" || -f "$spec" ]] || { echo "Spécification introuvable : $spec" >&2; exit 1; }

mkdir -p "$cible"
rsync -a --exclude node_modules --exclude out --exclude dist --exclude .tsbuild --exclude .DS_Store "$kit/" "$cible/"
cd "$cible"

# remplace les marques {{NOM}} et {{IDENTIFIANT}} dans les fichiers texte
grep -rlI -e '{{NOM}}' -e '{{IDENTIFIANT}}' . | while IFS= read -r f; do
  NOM="$nom" IDENT="$identifiant" perl -pi -e 's/\{\{NOM\}\}/$ENV{NOM}/g; s/\{\{IDENTIFIANT\}\}/$ENV{IDENT}/g' "$f"
done
if [[ -n "$spec" ]]; then
  mkdir -p docs
  cp "$spec" docs/SPEC.md
fi

git init -q
if (( installer )); then
  npm install --no-audit --no-fund --loglevel=error
  npm run -s verifier
fi
git add -A
git commit -q -m "Projet créé avec le kit"

echo "Projet « $nom » prêt : $cible"
echo "  cd \"$cible\" && npm run dev"
