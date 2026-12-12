# Taller

- **Qué es:** escena vacía para modelar desde cero con sólidos separados (Maxi 12/12/2026): Línea, Rectángulo y Círculo dibujan un perfil sobre el piso o sobre una cara plana; Empujar / tirar lo extruye y mueve caras (`motor/modelar.js`, `motor/solidos.js`, `motor/csg.js`).
- **Dónde se publica:** dentro del artifact único `housemaker` (ver `ARTIFACT.md` en la raíz); se abre con `?casa=taller`. No tiene página propia.
- **Base:** colección `solidos` (en el hub, `taller_solidos`): un documento por sólido (`SO-01`…) o boceto (`BO-01`…), con `tipo`, `nombre`, `ts` y `json` (el objeto entero como texto, porque lleva listas de listas).
- **Pruebas:** `node herramientas/pruebas/solidos.mjs` (el núcleo, sin navegador) y `herramientas/pruebas/modelar.mjs` (con la página servida: dibujar, extruir, hueco, mover una cara, medidas escritas, deshacer, borrar, recargar).
- **Miniatura:** `miniatura.jpg` es un recorte de una captura de la prueba (la escena arranca vacía); `herramientas/miniaturas.mjs taller` la pisaría con el piso vacío.
