#!/bin/sh
# Donne à npm le jeton du registre privé Motion+ (CI GitHub, Vercel).
# Le jeton vient de la variable MOTION_TOKEN et va dans la configuration npm de l'utilisateur,
# jamais dans le dépôt. En local, il est déjà dans ~/.npmrc : sans MOTION_TOKEN, rien ne change.
set -eu

if [ -z "${MOTION_TOKEN:-}" ]; then
  if [ -n "${CI:-}" ]; then
    echo "[motion] MOTION_TOKEN manquant : ajoute ce secret dans GitHub Actions et dans Vercel." >&2
    exit 1
  fi
  echo "[motion] MOTION_TOKEN absent : configuration npm inchangée (jeton local dans ~/.npmrc)."
  exit 0
fi

npm config set "//api.motion.dev/npm/:_authToken" "$MOTION_TOKEN" --location=user
echo "[motion] Jeton Motion+ ajouté à la configuration npm de l'utilisateur."
