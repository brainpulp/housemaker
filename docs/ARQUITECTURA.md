# Arquitectura

## Convenciones

- **Unidades:** cm.
- **Ejes de planta:** `x` y `y`. En Carhué, x apunta al norte y y al este. El desvío respecto del norte verdadero se fija en el asoleamiento.
- **3D:** `X = x`, `Y = altura`, `Z = y`. La altura se mide desde el piso de planta baja (0).
- **Códigos de pieza:** cada pieza tiene uno: `M-xx` muros, `V-`/`P-` aberturas, `L-xx` locales, `T-xx` techos, `CAB-` cabios, `LU-` lucarnas, `DM-` dormers, etc. Son los que se ven en el outliner y los que se usan para hablar de la casa.
- **Idioma:** textos de la interfaz y comentarios en castellano rioplatense.

## Datos de la casa: `casas/<casa>/modelo.js`

Es la única fuente de verdad. Exporta tablas:

`META, NIVELES, EJES, MUROS, ABERTURAS, LOCALES, ESTRUCTURA, ESCALERAS, DECK, TECHOS, CHIMENEAS, IMPLANTACION, DUDAS, VIDEO, CAMBIOS`

- Cada fila lleva `id`, `nombre`, `estado` (existente / nuevo / proyecto), `conf` (medido / modelo / estimado / supuesto) y `nota`.
- `CAMBIOS` es el registro que ve el usuario: se agrega una entrada `{fecha, v, txt}` arriba por cada publicación y se sube `META.version`.

## Armado 3D: `casas/<casa>/casa.js`

Hoy contiene tres cosas:

- **Las piezas.** `Pt(id, nombre, cat, geos, info, {group, tags})` arma cada pieza a partir de las tablas.
- **Las variantes de diseño.** `params` (selects y checks) y `ZONAS` (qué piezas abren qué variantes).
- **El arranque de los módulos del motor.** Van en este orden: marcas, realismo, luz, calidad, personas, equipamiento, árboles, noche, tours, térmica, editor, señalar, medir, vistas, barra, inspector y sidebar. Cada uno va en su `try{}`, así uno roto no tumba a los demás.

En `casa.js` también hay mucho específico de Carhué: lucarnas, dormers, la corrediza M-43, la cercha M-21, la escalera, el quincho. La deuda que hay que resolver para generalizarlo está en [DEUDA.md](DEUDA.md).

## Publicación: un solo artifact

Desde el 8/11/2026 todas las casas van en una página: `herramientas/armar-hub.sh` arma `dist/housemaker/` (cáscara `hub/index.html`, `casas.json`, `motor/` una sola vez y una carpeta por casa con lo propio más su HTML como `pagina.html`). La cáscara lee `?casa=`, define `window.__casa`, separa el `localStorage` por casa, pone `<base>` en la carpeta de la casa y arma un import map que manda `./x.js` del motor a `motor/` y lo que el motor importa de la casa (`modelo.js`, `video.js`, `calco-glb.js`) a la carpeta de la casa. Detalles y cómo publicar: `ARTIFACT.md` en la raíz.

## Motor: `motor/`

| módulo | qué hace |
|---|---|
| `visor3d.js` | escena, cámara, selección, partes, `setParams`, `fly`, ocultar. Lazo de dibujo con **reposo**: sin actividad por 2,5 s dibuja 2 veces por segundo. Hay que llamar a `window.__despertar()` en toda animación. |
| `equipamiento.js`, `tours.js`, `termica.js` | muebles, luces, calefacción y plantas por escenarios; caminatas y vuelos; simulación térmica por zonas. El motor es el mismo para todas las casas: los datos (ambientes y escenarios, tours y escaleras, zonas y clima) los pasa cada casa (`casas/<casa>/equipamiento-<casa>.js`, `tours-<casa>.js` y las opciones de `initTermica`) |
| `vistas.js` | vistas fijas, ambientes aislados y guardadas, con los seis cortes ajustables que se guardan en cada vista; la usan todas las casas (`initVistas`) |
| `toolbar.js` | barra de herramientas, capas (◐ transparencia), cortes, variantes, chip de alternativas junto a la pieza elegida |
| `sidebar.js` | barra derecha en acordeón. Adopta los paneles por id (`varCard`, `capasPanel`, `eqCard`, `termCard`, `medPanel`, `senPanel`, `edPanel`, `marcasPanel`, el pop del sol, cortes, personas). Un panel nuevo **no** se hace flotante: se le agrega una sección acá. |
| `inspector.js` | selección (ficha, renombrar, nota) y outliner |
| `equipamiento.js` | capas mue/luz/veg/cal con escenarios por ambiente (`AMB`), migraciones `MIG` (agregar) y `MUT` (corregir), y la base del artifact |
| `muebles.js` | catálogo de muebles por parámetros, independiente de la casa (lo usa `equipamiento.js` y la página `casas/catalogo`) |
| `modelos.js`, `mueble-*.js` | muebles hechos con modelos 3D reales (GLB de Objaverse/Sketchfab, CC BY, en base64); se cargan al aparecer y se llevan a la medida L × D × H |
| `luminarias.js` | catálogo de artefactos con sus luces reales; los de techo copian la pendiente del cielorraso y los de pie se acortan |
| `calefaccion.js` | catálogo de calefactores (salamandra, tiro balanceado, fancoil, losa radiante, caldera) |
| `termica.js` | simulación por zonas (un nodo por local, paso de 5 min, sol, vidrios, envolvente) |
| `noche.js` | sol (NOAA) para fecha, hora y lugar, cielo, luces programadas, pool de luces |
| `tours.js` | caminatas y vuelos de dron; recorrido «al abrir» guardado en la base |
| `personas.js`, `personas-*.js` | figuras de 1,70 que caminan sin atravesar muebles |
| `arboles.js`, `eztree/` | vegetación con estaciones |
| `calidad.js` | niveles de gráficos (alto, medio, liviano, mínimo) |
| `visor-planta.js` | planta en SVG navegable |
| `ediciones.js`, `editor3d.js` | ediciones del usuario guardadas encima del modelo |
| `octet.js`, `octet-editor.js`, `octet-modelos.js` | octet truss (retícula FCC): `octet.js` es la retícula, qué conexiones valen, la geometría de nodos (dodecaedro rómbico, full y half) y tubos y la lista de materiales; `octet-editor.js` es la edición en el 3D (agregar con direcciones fantasma, quitar, elegir y mover por pasos de la retícula, bloque semilla, deshacer) con el panel en la barra y los modelos guardados en la colección `octet` de la base; `octet-modelos.js` guarda los modelos que se llevan a las casas como mueble `octet` (`muebles.js`). La escena `casas/octet` es el editor; cualquier casa lo dibuja |
| `csg.js`, `solidos.js`, `modelar.js` | modelado libre con sólidos separados (Maxi 12/12/2026). `csg.js`: unión, resta e intersección por árbol BSP sobre polígonos convexos, sin dependencias; cada polígono lleva un `tag` que sobrevive a los cortes, y `aristas()` saca el contorno de cada región plana (cancela las uniones en T). `solidos.js`: un sólido es una lista de prismas (`feats`: perfil 2D en un plano `{o, n, u}`, de `a` a `b`, `op` base / suma / resta, `sobre` = cara del prisma sobre la que se dibujó); `armar()` los combina, `empujar()` mueve una cara cambiando el prisma del que salió (tapa: `a` o `b`; lado: corre ese lado del perfil; círculo: el radio) y arrastra lo dibujado sobre ella; `extruir()` convierte un boceto en sólido nuevo o en suma / resta del sólido anfitrión; `booleana()` mete un sólido dentro de otro como operando (un feat con `sol`: unión, resta o intersección; sus caras llevan el camino en el tag, `f3/f1|b`); `moverSegmento()` corre un lado o un vértice del perfil por un eje del mundo; `filete()` redondea o achaflana una arista recta saliente con un prisma que corre a lo largo de ella (feat `resta` con `.fil`; su cara curva lleva el tag `|q` y estirarla cambia el radio); `editarFilete()` y `quitarFeat()` lo cambian o lo sacan después; `junta()` + `moldura()` arman un sólido aparte en el encuentro de dos (bisel, cuarto redondo, caveto o la sección de un boceto) y `remoldurar()` lo cambia; `escalar()` es pareja, `escalarCara()` y `escalarSegmento()` escalan una cara o un lado del perfil; formas 2D facetadas (`rectCentro`, `rect3`, `poligono`, `elipse`, `ranura`, `circ3`, `arco3`, `spline`, `esquina2`, `paralelo2`); `recortar()` y `dividir()`; `seccionDeCara()` da el boceto de una cara para el modo + (Ctrl: agrega una sección en vez de mover la cara). `modelar.js`: la interfaz (Línea L, Rectángulo R, Círculo C, Empujar / tirar P con modo + al tocar Ctrl, Mover M (clic para elegir, tríada de `gizmo.js` con `planos:true`: flechas por eje y cuadraditos por plano; el cuerpo se arrastra sobre el piso), Unir / Restar / Intersecar, enganche a vértices y aristas a la vista al arrastrar, Tab para el plano de dibujo fuera de una cara, plano de dibujo que sigue a la cara bajo el cursor mientras contenga los puntos ya puestos, medida escrita + Enter, ajuste, enganche a vértices y ejes, deshacer), el panel «Modelar» de la barra derecha y el guardado (colección `solidos`). Los sólidos entran al visor como piezas por `visor.proveedores` (funciones que devuelven piezas en cada rearme), así la casa no toca su `build`; llevan `opt.color` y `opt.bordes` (aristas ya calculadas). Hoy lo prende sólo `casas/taller`; para prenderlo en una casa: `initModelar(visor, stage, { pref })` antes de `initToolbar`. |
| `occ.js` | segundo núcleo (Maxi 14/12/2026): OpenCascade en WebAssembly por medio de replicad, cargado del CDN sólo cuando hace falta. Rehace un sólido nuestro en OpenCascade, opera allá y devuelve polígonos con tag. Por ahora: vaciar (shell). Dentro de un artifact no carga (queda apagado, sin romper nada); sí en GitHub Pages. |
| `corredizas.js` | hojas corredizas que se abren arrastrándolas o con el deslizador de su ficha; la casa declara las hojas (id, eje, recorrido). La usa Mocoretá; Arcos sigue con su `movibles.js` |
| `params-db.js` | guarda las variantes de diseño (las variables que no son del grupo «Ver») en la base del artifact y las aplica al abrir. La usa Mocoretá; Carhué tiene su propia versión en `casa.js` (pasarla a ésta). |
| `explica.js` | explicaciones animadas tipo «slides en 3D»: pasos con cámara, texto, cortes (`solo`, `fantasma`, `ocultar`), piezas que se arman bajando (`armar`) y corredizas que se mueven (`mover`, `pos`). Las da cada casa (`initExplicaciones(visor, { explicaciones, stage })`); una zona de variantes con `explica: id` muestra el botón «▶ Ver cómo se arma y funciona». Al salir vuelve todo (variantes, cámara, piezas). |
| `aristas.js` | modos de dibujo en Vistas → Dibujo: normal, aristas (el render con las aristas de cada pieza, EdgesGeometry a 20°) y técnico (caras claras sin texturas ni sombras, aristas negras). Se rehace en cada rearme; el modo se guarda en el navegador. Prendido en todas las casas. |
| `arrastre.js` | arrastrar piezas para cambiar un parámetro numérico: `initArrastre(visor, [{ param, piezas: RegExp, activo?, escala?, eje? }])`; arrastre vertical (o horizontal con eje 'x' o 'z') en un plano de frente a la cámara, rearme en vivo (uno por cuadro), mín/máx/paso del deslizador `#q-<param>`. Columna y Mocoretá (subida). |
| `camara.js` | rótulo chico abajo a la izquierda del 3D con la cámara (posición, punto al que mira, rumbo, inclinación y lente, en metros de planta) y su código `hm1 <casa> px py pz tx ty tz f<fov> [h<alto paralela>] [xmin… cortes] [n<corte por nivel>]` (cm, planta: x, y, z altura). Tocar el código lo copia; pegarlo (Ctrl+V sobre la página o Vistas → «ir a un código») vuelve a esa vista; también `#cam=hm1_<casa>_…` en el hub y `?cam=…` en `_prueba.html`. Lo arranca `createVisor` en todas las casas (Maxi 2/12/2026). |
| `nombres.js`, `marcas.js`, `medir.js`, `senalar.js`, `vistasui.js`, `luz.js`, `realismo.js`, `escalera.js`, `icons.js` | utilidades del visor |

## Persistencia

El artifact declara la capacidad `db`. Las colecciones son: `nombres`, `ediciones`, `marcas`, `vistas`, `estado`, `equipamiento`, `iluminacion`, `vegetacion`, `calefaccion`, en la escena octet, `octet` (un documento por modelo) y, donde está prendido el modelado libre, `solidos` (un documento por sólido o boceto). En el artifact único `housemaker` (desde el 8/11/2026) cada casa las tiene con su prefijo (`carhue_vistas`, `arcos_equipamiento`…): lo pone `motor/nombres.js` a partir de `window.__casa`, que define la cáscara `hub/index.html`; el código de las casas y del motor sigue pidiendo `collection('vistas')`. Las preferencias de cada usuario van en `localStorage`, siempre dentro de try/catch.

Al cambiar escenarios de fábrica con datos ya guardados, se agrega una entrada en `MIG` o `MUT` (en `equipamiento.js`) con una bandera única. Así se corrige lo guardado una sola vez sin pisar lo que el usuario cambió.

## Reglas que salieron de Carhué

- **Revisar colisiones antes de publicar.** Correr `pruebas/techos.mjs` (artefactos que atraviesan el techo, en todos los escenarios) y `pruebas/lucarnas-dormers.mjs` con cada configuración de dormers.
- **Mecanismos realizables.** Bisagras, rieles, amortiguadores y alturas libres tienen que ser reales.
- **Nada flotante.** Todo panel va en la barra derecha.
- **Rendimiento.** Respetar el reposo y no dejar lazos que despierten el visor sin necesidad.
- **Exactitud.** Nada de especular: lo que se supone se marca `conf:'supuesto'` y se le pregunta al usuario.
