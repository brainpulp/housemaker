#!/usr/bin/env bash
# Arma dist/pages: lo que se publica en GitHub Pages (rama gh-pages → https://brainpulp.github.io/housemaker/). Maxi 14/12/2026.
# Ahí vive el Taller fuera del artifact, porque un artifact no deja bajar el binario de un núcleo de CAD (ver docs/DEUDA.md, 1c).
#   taller/   el Taller, la misma carpeta que arma armar.sh (sin base: lo modelado queda en el navegador; Exportar / Importar)
#   occ/      la página de prueba de OpenCascade
#   --subir   además lo pushea a la rama gh-pages (un solo commit encima del anterior)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=dist/pages; rm -rf "$OUT"; mkdir -p "$OUT"
bash herramientas/armar.sh taller >/dev/null
cp -r dist/taller "$OUT/taller"; rm -f "$OUT/taller/_prueba.html" "$OUT/taller/ARTIFACT.md"; rm -rf "$OUT/taller/_three" "$OUT/taller/_occ" "$OUT/taller/_replicad"
mv "$OUT/taller/taller.html" "$OUT/taller/index.html"
cp -r herramientas/pruebas/occ "$OUT/occ"
touch "$OUT/.nojekyll"     # sin esto Pages no sirve los archivos que empiezan con «_»
printf '<!doctype html><meta charset="utf-8"><title>housemaker</title><meta http-equiv="refresh" content="0;url=taller/"><a href="taller/">Taller</a>\n' > "$OUT/index.html"
echo "listo: $OUT ($(find "$OUT" -type f | wc -l) archivos)"
if [ "${1:-}" = "--subir" ]; then
  C=$(git log -1 --format=%h); T=$(mktemp -d)
  git clone -q --depth 1 --branch gh-pages "$(git remote get-url origin)" "$T"
  find "$T" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
  cp -r "$OUT"/. "$T"/
  (cd "$T" && git add -A && { git diff --cached --quiet && echo "gh-pages: sin cambios" || { git -c user.name="$(git -C "$OLDPWD" config user.name || echo Claude)" -c user.email="$(git -C "$OLDPWD" config user.email || echo noreply@anthropic.com)" commit -q -m "Publicar desde main $C" && git push -q origin gh-pages && echo "gh-pages: subido ($C)"; }; })
  rm -rf "$T"
fi
