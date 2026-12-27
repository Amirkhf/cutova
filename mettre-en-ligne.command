#!/bin/zsh -il
# Double-cliquez sur ce fichier pour mettre Cutova en ligne.
cd "$(dirname "$0")" || exit 1
node scripts/deploy.mjs || echo "\nLa mise en ligne s'est arrêtée. L'ancien site reste en ligne si l'étape 5 n'est pas finie. Montrez ce texte à Claude."
echo "\nVous pouvez fermer cette fenêtre."
