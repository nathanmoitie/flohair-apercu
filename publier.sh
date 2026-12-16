#!/bin/bash
# Envoie les modifications du site vers GitHub (et donc vers le lien en ligne).
# Utilisation : bash publier.sh "ce que j'ai changé"
cd "$(dirname "$0")" || exit 1
git add -A
git commit -m "${1:-Mise à jour du site}" || echo "Rien de nouveau à publier."
git push
echo "Terminé. Le site se met à jour d'ici 1 à 2 minutes."
