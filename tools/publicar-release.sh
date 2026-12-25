#!/usr/bin/env bash
# Publica en Releases un .exe que ya pasó las pruebas. Lo usan los flujos de la app y del Creador de Narradores.
# Uso: publicar-release.sh app|creador <versión> <archivo.exe> <notas.md>
# Con BORRADOR=1 lo deja en borrador, para lo que PolKent quiera ver antes.
set -euo pipefail

PROGRAM=$1; VERSION=$2; EXE=$3; NOTES=$4
test -f "$EXE"; test -f "$NOTES"
FILES=("$EXE")
# La lista de trozos con la que la app instalada baja solo lo que cambió (desktop/delta.cjs).
[ ! -f "$EXE.partes.json" ] || FILES+=("$EXE.partes.json")
case "$PROGRAM" in
  app)
    PREFIX=v; TITLE="Arena Live v${VERSION} para Windows"; KIND=(--prerelease=false); LATEST=(--latest)
    SOURCES=(. ':!.github' ':!creador-de-narradores' ':!test' ':!docs' ':!tools/publicar-release.sh' ':!tools/limpiar-releases.mjs') ;;
  creador)
    # Release normal, pero nunca la «última»: de esa se actualiza la app del juego.
    PREFIX=creador-v; TITLE="Creador de Narradores ${VERSION}"; KIND=(--prerelease=false); LATEST=(--latest=false)
    SOURCES=(creador-de-narradores) ;;
  *) echo "Programa desconocido: $PROGRAM" >&2; exit 2 ;;
esac
TAG="${PREFIX}${VERSION}"

# La app instalada mira releases/latest: si el Creador quedara ahí, dejaría de encontrar sus versiones nuevas.
keep_app_latest() {
  [ "$PROGRAM" = creador ] || return 0
  local latest app
  latest=$(gh api "repos/${GITHUB_REPOSITORY}/releases/latest" --jq .tag_name || true)
  [[ "$latest" == creador-v* ]] || return 0
  app=$(jq -r '.[] | select(.draft | not) | .tag_name | select(test("^v[0-9]+[.][0-9]+[.][0-9]+$"))' <<<"$LIST" | sort -V | tail -1)
  [ -z "$app" ] || gh release edit "$app" --latest
}

LIST=$(gh api "repos/${GITHUB_REPOSITORY}/releases?per_page=100")
STATE=$(jq -r --arg t "$TAG" 'map(select(.tag_name == $t))[0] | if . == null then "none" elif .draft then "draft" else "published" end' <<<"$LIST")
if [ "$STATE" = published ]; then
  if jq -e --arg t "$TAG" 'any(.[]; .tag_name == $t and .prerelease)' <<<"$LIST" >/dev/null; then
    gh release edit "$TAG" --prerelease=false "${LATEST[@]}"
    keep_app_latest
    echo "::notice::${TAG} deja de ser preliminar."
  fi
  echo "::notice::${TAG} ya está publicada; no se toca. Para sacar otra, sube la versión."
  exit 0
fi
NEWEST=$(jq -r --arg p "$PREFIX" '.[] | select(.draft | not) | .tag_name | select(startswith($p)) | ltrimstr($p) | select(test("^[0-9]+[.][0-9]+[.][0-9]+$"))' <<<"$LIST" | sort -V | tail -1)
if [ -n "$NEWEST" ] && [ "$(printf '%s\n%s\n' "$NEWEST" "$VERSION" | sort -V | tail -1)" != "$VERSION" ]; then
  echo "::notice::Ya está publicada una versión más nueva (${PREFIX}${NEWEST}); ${TAG} no se publica."
  exit 0
fi

# GitHub responde 403 al permiso de Actions si la Release apunta a un commit cuyos flujos (.github/workflows) no son los
# de main. Pasa cuando main cambia un flujo mientras se arma el .exe. Si el programa es el mismo en los dos commits, la
# Release apunta al de main; si cambió, no se publica un .exe que no corresponde a su etiqueta.
TARGET=$GITHUB_SHA
git fetch --quiet --depth=1 origin main
if ! git diff --quiet "$GITHUB_SHA" FETCH_HEAD -- .github/workflows; then
  if git diff --quiet "$GITHUB_SHA" FETCH_HEAD -- "${SOURCES[@]}"; then
    TARGET=$(git rev-parse FETCH_HEAD)
  else
    echo "::error::main cambió los flujos y también este programa mientras se armaba ${TAG}. Vuelve a lanzar este flujo desde main."
    exit 1
  fi
fi

if [ "$STATE" = none ]; then
  gh release create "$TAG" "${FILES[@]}" --draft "${KIND[@]}" --target "$TARGET" --title "$TITLE" --notes-file "$NOTES"
else
  gh release upload "$TAG" "${FILES[@]}" --clobber
  gh release edit "$TAG" --draft=true "${KIND[@]}" --target "$TARGET" --title "$TITLE" --notes-file "$NOTES"
fi
if [ "${BORRADOR:-0}" = 1 ]; then
  echo "::notice::${TAG} queda en borrador: PolKent quiere verla antes."
  exit 0
fi
# Se publica al final, con el .exe ya completo: nadie ve una Release sin su archivo.
gh release edit "$TAG" --draft=false "${LATEST[@]}"
keep_app_latest
echo "::notice::${TAG} publicada desde ${TARGET::7}."
