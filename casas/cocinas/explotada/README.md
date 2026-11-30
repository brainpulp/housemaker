# Cocinas de Arcos y Carhué: una sola página (explotada, plano y despiece)

**Desde el 29/11/2026 (Maxi: «consolidá») vive dentro de housemaker**, como el proyecto «Muebles de cocina» (`?casa=muebles-cocina`,
`casas/muebles-cocina/armar-extra.sh` la arma con la receta de abajo). Se publica con el hub como cualquier cambio (`armar-hub.sh`);
la página suelta FwkeafZSrKy2jJ4o2ZonZ7 ya no se actualiza. Desde Carhué, Arcos y Cocinas se llega con «Muebles de cocina» (abajo a la derecha).
Desde el 29/11/2026 (Maxi: «consolidar la documentación») es la única página de los muebles de las dos cocinas. Reemplaza a
«Cocinas de Carhué y Arcos: muebles» (SLXfWvDJuVMAwdyqUZSrTC) y a «Cocina Arcos: corte de placas» (CurWLRA1ALVqAonwFHCPSS).
Lo único aparte son los 5 archivos por color que van a iC Placas (Drive).

Hojas, por cocina (pestañas Arcos / Carhué): **Explotada y pedido a iC**, **Para el carpintero**, **Despiece**.

- `arma.py`: arma cada placa en 3D con las reglas de `casas/*/cocina-muebles/gen.py` y la cruza con el despiece y con los .xls de iC
  (`python3 arma.py <arcos corte.json> <carhue data.json> <carpeta IC *.xls | -> salida.json`); `data.json` = salida + `hallazgos.json`.
- Las placas llevan su número pintado en las dos caras grandes (se tapan con lo que tienen delante, se mueven y se ocultan con la placa).
  Números: Siempre / Al pasar (por defecto) / Nunca.
- `pagina.html` es la plantilla; `unir.py <plano.html> <salida.html>` le suma la hoja del carpintero y el despiece que deja
  `casas/arcos/cocina-muebles/armar.py` (ver su README). Publicar `index.html`, `data.json` y `render-*.jpg`.

```bash
D=/tmp/reg; mkdir -p $D; cp ../carhue/cocina-muebles/plantilla.html $D/
(cd ../carhue/cocina-muebles && DESP=$D python3 gen.py && DESP=$D python3 page.py)
(cd ../arcos/cocina-muebles && python3 gen.py $D/arcos.json && python3 armar.py $D/cocina-carhue-muebles.html $D/arcos.json $D/plano.html)
python3 unir.py $D/plano.html dist/index.html
```
