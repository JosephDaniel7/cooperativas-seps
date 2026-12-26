#!/usr/bin/env bash
# Descarga los datos nuevos de la SEPS, los contrasta con el boletín oficial y los sube.
# Se ejecuta desde Ecuador: el portal de la SEPS no responde desde otros países.
set -euo pipefail
cd "$(dirname "$0")"

datos=(docs/contraste.md web/public/datos)

git pull --ff-only

# Se detiene aquí si un archivo no es válido o si algo no coincide con el boletín oficial.
env UID="$(id -u)" GID="$(id -g)" docker compose run --rm --build carga

if [[ -z "$(git status --porcelain -- "${datos[@]}")" ]]; then
  echo 'La SEPS no ha publicado datos nuevos.'
  exit
fi

corte="$(sed -E 's/.*"corte": *"([^"]+)".*/\1/' web/public/datos/corte.json)"
git add -- "${datos[@]}"
git commit --message "Datos a $corte" -- "${datos[@]}"
git push
echo 'Datos subidos. GitHub pasa las pruebas y, si van bien, publica la web.'
