#!/bin/zsh
# Crée un nouveau projet à partir du kit : app macOS Electron + TypeScript + React (style opencode), vierge,
# avec son cœur (fenêtre, menus, réglages, sécurité, design system), ses briques prêtes à brancher et le
# guide pour les IA. Avec --exemple, l'app part d'un exemple complet au lieu d'être vierge.
#   ./nouveau-projet.sh "Mon Projet"                          → ~/Desktop/mon-projet
#   ./nouveau-projet.sh "Mon Projet" ~/Code/projet            dossier au choix
#   ./nouveau-projet.sh "Antenne" --spec ~/Desktop/spec.md   copie la spécification dans docs/SPEC.md
#   ./nouveau-projet.sh "Sons" --exemple bibliotheque-audio  part d'un exemple (modele/exemples/)
#   --sans-installation : ni npm install, ni contrôles, ni icône (plus rapide, hors ligne)
set -euo pipefail

moi="$0"
kit="${0:A:h}/modele"
usage() {
  echo "Usage : $moi \"Nom du projet\" [dossier] [--spec fichier.md] [--exemple nom] [--sans-installation]" >&2
  echo "Exemples disponibles : $(ls "$kit/exemples" 2>/dev/null | tr '\n' ' ')" >&2
  exit 2
}

nom=""
cible=""
spec=""
exemple=""
installer=1
while (( $# )); do
  case "$1" in
    --spec) [[ $# -ge 2 ]] || usage; spec="$2"; shift 2 ;;
    --exemple) [[ $# -ge 2 ]] || usage; exemple="$2"; shift 2 ;;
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

[[ ! -e "$cible" ]] || { echo "Le dossier existe déjà : $cible" >&2; exit 1; }
[[ -z "$spec" || -f "$spec" ]] || { echo "Spécification introuvable : $spec" >&2; exit 1; }
[[ -z "$exemple" || -d "$kit/exemples/$exemple/src/app" ]] || { echo "Exemple inconnu : $exemple" >&2; usage; }

mkdir -p "$cible"
rsync -a --exclude node_modules --exclude out --exclude dist --exclude .tsbuild --exclude .DS_Store "$kit/" "$cible/"
cd "$cible"

# l'app de l'exemple remplace l'app vierge ; ses ressources, ses outils et ses scripts npm s'ajoutent
if [[ -n "$exemple" ]]; then
  source="exemples/$exemple"
  rm -rf src/app
  cp -R "$source/src/app" src/app
  [[ ! -d "$source/ressources" ]] || { mkdir -p ressources && cp -R "$source/ressources/." ressources/; }
  [[ ! -d "$source/outils" ]] || cp -R "$source/outils/." outils/
  if [[ -f "$source/scripts.json" ]]; then
    node -e '
      const fs = require("fs");
      const paquet = JSON.parse(fs.readFileSync("package.json", "utf8"));
      paquet.scripts = { ...paquet.scripts, ...JSON.parse(fs.readFileSync(process.argv[1], "utf8")) };
      fs.writeFileSync("package.json", JSON.stringify(paquet, null, 2) + "\n");
    ' "$source/scripts.json"
  fi
fi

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
  # une première icône (l'initiale de l'app sur la forme macOS), à retoucher : build/LISEZMOI.md
  [[ -f build/icon.png ]] || node outils/icone.mjs --modele >/dev/null || echo "Icône non produite : npm run icone -- --modele" >&2
fi
git add -A
git commit -q -m "Projet créé avec le kit${exemple:+ (exemple $exemple)}"

echo "Projet « $nom » prêt : $cible"
echo "  cd \"$cible\" && npm run dev"
