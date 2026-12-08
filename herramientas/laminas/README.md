# Láminas del documento de carpintería

Scripts que arman las láminas gráficas del despiece de las ventanas corredizas del entrepiso de Carhué (punto 1 bis del documento de carpintería).

1. `desp.js` y `geo.js` (Playwright, con la casa servida en `dist/` y la opción de 4 corredizas): sacan del modelo la lista de piezas y la geometría a `/tmp/desp4.json` y `/tmp/geo4.json`.
2. `ventanas-corredizas.py` (matplotlib, fuente Inter): arma, por ventana, `VJn-marco.png`, `VJn-hoja.png` y `VJn-piezas.png`, y `detalles-A/B/C.png`. Van una por imagen, de 8″ de ancho y letra grande, porque el documento las muestra al ancho de la columna y no se pueden agrandar (Maxi 8/12).
3. Las imágenes se suben como assets al documento y se reemplazan en el punto 1 bis.

Revisar las rutas de entrada y salida al principio de cada script antes de correrlos.
