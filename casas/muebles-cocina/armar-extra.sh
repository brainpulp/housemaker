#!/usr/bin/env bash
# Muebles de cocina (Maxi 29/11: «consolidá»): la página de casas/cocinas/explotada (explotada + pedido a iC, hoja del carpintero y despiece
# de Arcos y Carhué) dentro del hub, como un proyecto más. La arma igual que su README, desde los gen.py de cada cocina.
set -euo pipefail
OUT="$(cd "$1" && pwd)"; R="$(pwd)"; D=$(mktemp -d)
cp casas/carhue/cocina-muebles/plantilla.html "$D/"
(cd casas/carhue/cocina-muebles && DESP=$D python3 gen.py >/dev/null && DESP=$D python3 page.py >/dev/null)
(cd casas/arcos/cocina-muebles && python3 gen.py "$D/arcos.json" >/dev/null && python3 armar.py "$D/cocina-carhue-muebles.html" "$D/arcos.json" "$D/plano.html" >/dev/null)
python3 casas/cocinas/explotada/unir.py "$D/plano.html" "$OUT/muebles-cocina.html" >/dev/null
cp casas/cocinas/explotada/data.json casas/cocinas/explotada/render-arcos-2.jpg casas/cocinas/explotada/render-carhue-2.jpg "$OUT/"
rm -rf "$D"
