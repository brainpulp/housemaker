# Deuda: lo que falta para que el motor sea de cualquier casa

Hoy una casa nueva se arma copiando `casas/carhue` y reescribiendo `modelo.js` y `casa.js`. Para que alcance con escribir `modelo.js`, hay que resolver lo siguiente, en este orden:

1. **Sacar los datos de la casa que viven en el motor y pasarlos a `casas/<casa>/`:**
   - `equipamiento.js`: `AMB` (ambientes, vistas y escenarios de muebles) y `AMB_ORDEN`.
   - `luminarias.js`: `escLuces`, los escenarios de luz por ambiente.
   - `calefaccion.js`: `escCal`, los escenarios de calor por ambiente.
   - `noche.js`: el lugar por defecto (Ing. Maschwitz) y la tabla de lugares.
   - `termica.js`: `CLIMA` (medias mensuales del lugar) y los valores U por defecto.
   - `tours.js`: los recorridos y vuelos (puntos fijos de Carhué).
   - `equipamiento.js`: las migraciones `MIG` y `MUT`, que son de Carhué.

   Lo más simple es que cada módulo reciba sus datos en el `init(visor, datos)` y que `casa.js` se los pase.
2. **Separar `casa.js` en armador genérico + piezas especiales:** muros, aberturas, losas, techos por polígono, cabios y escalera, todo a partir de tablas.
3. **Piezas especiales como catálogo configurable por datos:** lucarna (4 tipos), dormer (simple, corrido o de una agua), corrediza tipo granero, proyectante, barn door M-43 con poleas, cercha vidriada, deck elevado con trampolín. Hoy están escritas a mano para sus ids.
4. **Importar un calco:** cargar un .glb, .dae u .obj de SketchUp u Onshape como referencia (hoy `calco-glb.js` es de Carhué) y herramientas para tomar medidas del calco.
5. **Quitar prefijos `carhue-`** de las claves de `localStorage`. No molestan, porque cada artifact tiene su propio origen, pero confunden.
6. **Cortes, vistas y aislar ambientes al motor:** hoy viven en `casas/carhue/casa.js`; tienen que pasar a un módulo del motor que reciba los locales de la casa.

## Modelado libre (desde el 12/12/2026)

Primera entrega en `casas/taller`. Falta, en el orden en que conviene hacerlo:

1. **Bocetos con entidades y restricciones** (Maxi 13/12/2026). La caja de bocetos ya está (0.4.0: línea con arcos, spline, rectángulos, ranura, círculos, elipse, polígono, paralelo, redondeo y chaflán 2D), pero todo sale como polígono facetado: no se puede volver a editar «este arco» ni estirar una cara curva entera (salvo el círculo y el redondeo). Falta pasar el boceto a entidades (líneas, arcos, curvas) y el resolvedor de restricciones 2D (horizontal, paralelo, igual, tangente, cota fija), y después ver 3D.
1a. **Pedidos de Maxi del 13/12/2026 todavía sin hacer, en el orden en que llegaron:** (a) «experimento»: operaciones de malla tipo refine y tessellate, en una subherramienta aparte para probar si se quedan (el modelo de prismas no tiene malla editable: hay que decidir si un sólido puede «congelarse» a malla); (b) patrones lineal, grilla, circular y sobre curva, editables y paramétricos (un feat «patrón» que repite a otro); (c) paralelo del perímetro de una cara, hacia adentro o hacia afuera (hoy Paralelo copia bocetos; para una cara: `seccionDeCara` + `paralelo2`); (d) matcaps y tipos de render, incluido trazado de rayos, con librerías existentes (three ya trae MeshMatcapMaterial; para trazado de rayos, three-gpu-pathtracer: hay que ver si carga desde el CDN permitido); (e) escalar caras (pide prismas con conicidad) y escalar en un solo eje.
1b2. **Más pedidos del 13/12/2026, sin hacer:** esculpido (sculpt), y estudiar Clavicula (la aplicación de modelado de Lucian Stanculescu: polígonos, esculpido, modelado SDF, huesos, pintura, trazado de rayos; es un programa cerrado, no una librería que se pueda cargar) para ver qué conviene copiar como idea.
1b3. **Investigación pedida (13/12/2026):** Maxi está en contacto con el autor de Clavicula, que todavía no lo abre. Quiere saber qué se puede imitar del mundo SDF (modelado por campos de distancia: booleanas suaves, redondeos gratis, esculpido) y de su render PBR con trazado de rayos, y cuál es el mejor acercamiento entre CAD exacto y escultura, sabiendo que no son del todo compatibles. Entregable: un estudio, no código.
1b4. **Hecho el 13/12 (0.5.0):** molduras como tercer sólido entre dos separados (`junta`, `moldura`, `remoldurar`), edición de redondeos y chaflanes ya hechos (`editarFilete`, `quitarFeat`), escalar caras y segmentos (`escalarCara`, `escalarSegmento`). Falta: molduras que doblen la esquina (hoy una por arista, sin inglete), y moldura a lo largo de una arista curva.
1c. **Núcleo de CAD de verdad: prueba de OpenCascade (14/12/2026).** Lo que pidió Maxi el 13/12 (flex, taper, twist, sweep y loft «potentes y ajustables», shell «con eliminación de caras y buena resolución matemática», redondear rincones) no sale de prismas + BSP. Probado en node con `replicad-opencascadejs` 1.2.1 (OpenCascade compilado a WASM, LGPL-2.1) y `replicad` 1.2.2 (la capa cómoda encima, MIT):
   - **Peso:** el binario pesa 22,9 MB (7,2 MB comprimido); el código de arranque 60 KB y replicad 710 KB.
   - **Tiempos, en este equipo de prueba:** cargar el núcleo 0,23 s; redondear las 12 aristas de una caja 88 ms; chaflán 23 ms; redondear un rincón (arista entrante) 68 ms; shell de pared 2 sacando la tapa 33 ms; loft de rectángulo a círculo en tres secciones 38 ms; sweep de un círculo por una curva 13 ms; extrusión con giro de 90° y conicidad 21 ms; booleanas (caja − cilindro + esfera) 50 ms y redondear el resultado 29 ms; exportar STEP 66 ms. Los volúmenes dan exactos (caja redondeada r 5: 235 875,4 cm³).
   - **Lo que falta saber:** si carga dentro de un artifact de claude.ai. La página no puede hacer fetch a otros hosts según la guía, y el binario como archivo propio del artifact no lo publica Claude (no puede leer un binario de 23 MB antes de publicarlo). Página de prueba: https://claude.ai/artifact/FGweDuMLveHC5tt3kvadGc (privada): comprueba si compila WebAssembly, si carga el código desde jsdelivr, si baja el binario desde jsdelivr y si redondea y vacía una caja. Hay que abrirla y leer el resultado.
   - **Resultado en el Chrome de Maxi (14/12/2026):** compilar WebAssembly, SÍ; cargar el código del núcleo y replicad desde jsdelivr como módulos, SÍ; bajar el binario con fetch desde jsdelivr, NO («Failed to fetch», lo bloquea la política de la página); pedirlo como módulo WebAssembly (`import.source`), NO (ese Chrome no lo tiene). O sea: dentro de un artifact el núcleo no arranca, y lo único que falta es por dónde entra el binario. No encontré ningún paquete de npm que traiga OpenCascade con el binario metido adentro de un .js (eso sí cargaría).
   - **Si no carga en un artifact:** las salidas son (a) que el Taller viva en un hosting propio (Netlify está conectado), donde el navegador baja el núcleo del CDN sin trabas, y las casas sigan en el artifact; (b) un núcleo en JavaScript puro que sí carga como script (JSCAD: extrusiones, barridos por secciones, booleanas, expandir; es de malla, no exacto, y no redondea aristas sueltas).
   - **Si carga:** `solidos.js` pasa a ser una capa fina sobre replicad (cada sólido = una lista de operaciones que se vuelve a ejecutar), `csg.js` se jubila, y se gana importar y exportar STEP.
1b. **Girar y copiar** un sólido. Mover (13/12) mueve sólidos y bocetos enteros con la tríada de `gizmo.js` (flechas y tres cuadraditos de plano); mover segmentos quedó sin botón a pedido de Maxi (`moverSegmento` sigue en `solidos.js`, sólo para prismas propios).
2. **Prenderlo en las casas** (`initModelar` en cada `casa.js`); Empujar / tirar usa la tecla P (Maxi 13/12), que en las casas es perspectiva / paralela: hay que mudar esa tecla, y unificar Empujar / tirar con «Estirar» (T) del editor de piezas.
3. **Enganches que faltan al dibujar:** puntos medios, sobre una arista, paralelo y perpendicular a otra arista (al estirar y mover ya hay enganche a vértices y aristas a la vista).
4. **Perfiles:** arcos, agujeros adentro de un perfil, y dibujar sobre caras curvas.
5. **Empujar un lado con algo dibujado encima:** lo dibujado sobre una cara va con ella si la cara se mueve entera; si se corre un lado vecino, no se recorta.
6. **Llevar un sólido a una casa** como pieza o mueble (como los modelos de Octet).
7. **Modo + sobre una cara con huecos o salientes:** la sección nueva toma el contorno entero de la cara del prisma, no la parte que se ve (tapa un hueco que hubiera en esa cara).
8. **Cotas que mandan, restricciones y reglas** (nota «To improve SKETCHUP» de Maxi, 2023): la base ya es paramétrica (cada cara sabe de qué prisma salió), falta la interfaz.
