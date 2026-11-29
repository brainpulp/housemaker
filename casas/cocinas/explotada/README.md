# Cocinas Arcos y Carhué: vista explotada y control del pedido

Cada placa del pedido a iC Placas está dibujada como una caja en 3D y numerada con el ID de su fila (`A-N4·2` = Arcos, NEGRO LISO, fila 4, segunda pieza; `C-…` = Carhué).

`arma.py` arma la geometría de los muebles con las reglas de construcción de `casas/arcos/cocina-muebles/gen.py` y `casas/carhue/cocina-muebles/gen.py`, saca de cada caja su largo, ancho y espesor, y las cruza con las filas del despiece y de los .xls de iC (hoja LEPTON). Informa lo que falta, lo que sobra y las placas que se pisan.

```bash
python3 arma.py <arcos-cocina-corte-placas.json> <carhue data.json> <carpeta con los IC *.xls | -> salida.json
```

`index.html` muestra la cocina armada y explotada (deslizador), con números, filtros por mueble y color, y la tabla de cada archivo de iC. `hallazgos.json` son las notas del control del 29/11/2026. La página publicada lee `data.json` (salida de `arma.py` más `hallazgos`).
