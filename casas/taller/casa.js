/* Taller — escena vacía para modelar desde cero (Maxi 12/12/2026). No tiene piezas propias: los sólidos los dibuja el usuario con
   motor/modelar.js, que se los pasa al visor como piezas (visor.proveedores). Lo demás es el motor de siempre: vistas, cortes, medir,
   señalar, marcas, inspector y barra derecha, iguales que en las casas. */
import * as THREE from 'three';
import { createVisor } from './visor3d.js';
import { initSenalar } from './senalar.js';
import { initToolbar } from './toolbar.js';
import { initAristas } from './aristas.js';
import { initMedir } from './medir.js';
import { initVistasUI } from './vistasui.js';
import { initVistas } from './vistas.js';
import { initViewCube } from './viewcube.js';
import * as M from './modelo.js';
import * as N from './nombres.js';
import { initModelar } from './modelar.js';
import { initMarcas } from './marcas.js';
import { initRealismo } from './realismo.js';
import { initLuz } from './luz.js';
import { initNoche } from './noche.js';
import { initCalidad } from './calidad.js';
import { initInspector } from './inspector.js';
import { initSidebar } from './sidebar.js';

let MO = null;
const params = [];
function build() {
  const n = MO ? Object.keys(MO.estado.solidos).length : 0, b = MO ? Object.keys(MO.estado.bocetos).length : 0;
  const panes = { ayuda: `<h3>Qué es esto</h3><p>Un taller vacío para <b>modelar desde cero</b>: dibujás un perfil plano, le das volumen y después empujás o tirás sus caras. Cada cosa que extruís es un <b>sólido separado</b>: no se pega a lo que toca.</p>
    <h3>Cómo se usa</h3><ul><li><b>Bocetos (2D)</b>: Línea (L; con A el tramo siguiente es un arco), Spline, Rectángulo (R), por el centro y por 3 puntos, Ranura, Círculo (C), por 2 y por 3 puntos, Elipse, Polígono y Paralelo. Dibujan sobre el piso o sobre la cara plana que tengas debajo del cursor; el perfil cerrado queda como un boceto azul.</li>
    <li><b>Redondear</b> y <b>Chaflán</b>: tocá la esquina de un boceto o la arista saliente de un sólido. El radio está en el panel; otro número + Enter lo cambia.</li>
    <li><b>Escalar</b>: con el filtro del panel (o Tab) elegís sólido, cara o segmento; lo tocás y escribís el factor + Enter (2 es el doble), o lo arrastrás. Una tapa agranda o achica el perfil de su prisma (las dos tapas juntas).</li>
    <li><b>Moldura / bisel entre sólidos</b>: tocá la arista donde un sólido apoya contra otro, o un rincón: nace un sólido aparte con la sección elegida (bisel, cuarto redondo, caveto o un boceto tuyo). No une nada.</li>
    <li><b>Editar lo hecho</b>: con Redondear, Chaflán o Moldura, tocá uno ya hecho: otro número + Enter le cambia la medida, Supr lo saca.</li>
    <li><b>Estirar (P)</b>: arrastrá el boceto para darle volumen. Si el boceto está sobre un sólido, hacia afuera le suma material y hacia adentro le hace un hueco. Arrastrando una cara de un sólido, la movés.</li>
    <li><b>Enganche</b>: al estirar o mover, si apoyás el cursor en un vértice o una arista de cualquier cosa que esté a la vista, llega justo hasta ahí (cruz violeta).</li>
    <li><b>Mover (M)</b>: <b>Tab</b> cambia qué se mueve: sólido, cara (a lo largo de su normal), segmento o vértice (dentro del plano de su perfil). Sólido: tocá uno (o un boceto) para elegirlo y aparece el gizmo. Cada flecha lo mueve por un eje (x roja, alto verde, y de planta azul); cada cuadradito amarillo, en dos ejes a la vez. Arrastrando el cuerpo se mueve sobre el piso, y si lo agarrás de una esquina o una arista (cruz violeta) lo podés apoyar justo en un vértice o una arista de otra cosa. Esc lo suelta.</li>
    <li><b>Tab con una herramienta de boceto</b>: fuera de una cara, cambia el plano: piso, vertical de frente o vertical de costado.</li>
    <li><b>Unir, Restar, Intersección, Recortar, Dividir</b> (en el panel y en la barra): elegís la operación, tocás un sólido y después el otro. Recortar deja al que corta; Dividir deja tres pedazos.</li>
    <li><b>Modo + (tocá Ctrl)</b>: con Estirar, la cara no se mueve: se le agrega una sección nueva con su mismo contorno. Se apaga tocando Ctrl otra vez.</li>
    <li><b>Dibujar sobre una cara</b>: la cara sobre la que va a caer el perfil se tiñe. Si arrancás en una arista, el perfil cae en la cara hacia la que movés el cursor.</li>
    <li><b>Medida exacta</b>: escribí el número (en cm) y Enter. En la línea fija el largo del tramo en curso; en el rectángulo, «120x60»; en el círculo, el radio; después de empujar, corrige la distancia.</li>
    <li><b>Ajuste</b> (en el panel Modelar): a cuánto se redondea lo que marcás con el mouse. El cursor se pega a las esquinas que ya existen y, en la línea, a los ejes del plano (rojo y verde).</li>
    <li><b>Esc</b> cancela lo que estás dibujando; <b>Ctrl/⌘ Z</b> deshace; con «Seleccionar», <b>Supr</b> borra el sólido elegido.</li></ul>
    <h3>Lo que todavía no hace</h3><ul><li>Girar o copiar un sólido; escalar en un solo eje o con conicidad; redondear rincones (aristas entrantes) y la esquina donde se juntan tres redondeos.</li><li>Las curvas de los bocetos van facetadas: todavía no son arcos de verdad ni tienen restricciones. Dibujar sobre caras curvas y perfiles con agujeros adentro, tampoco.</li><li>Pedido y en cola: patrones (lineal, grilla, circular, sobre curva), paralelo del borde de una cara, operaciones de malla de prueba, y modos de render (matcaps, trazado de rayos).</li><li>Llevar un sólido a una casa.</li></ul>` };
  const spec = `<span>v<b>${M.META.version}</b> · ${M.META.fecha}</span><span>${n} ${n === 1 ? 'sólido' : 'sólidos'}</span><span>${b} ${b === 1 ? 'boceto' : 'bocetos'}</span><span>medidas en cm</span>`;
  return { parts: [], panes, spec, joints: [], steps: [], defaultView: 'iso',
    selExtra: pp => `<div class="renrow"><button class="btn" data-hide="${pp.id}">Ocultar pieza</button><button class="btn" data-showall>Mostrar todo</button></div>` + N.editorHTML(pp.id),
    selIntro: '<div class="k">Selección</div><h2>Tocá un sólido</h2><p style="margin:0;color:var(--muted);font-size:13px">Con L, R o C dibujás un perfil; con P lo extruís y empujás caras.</p>',
    views: { iso: { label: 'Iso', p: [420, 330, 480], t: [60, 30, -40] }, frente: { label: 'Frente', p: [60, 120, 800], t: [60, 60, 0] }, lado: { label: 'Lado', p: [800, 120, -40], t: [0, 60, -40] }, planta: { label: 'Planta', p: [60, 900, -39.9], t: [60, 0, -40] } },
    dims: () => {} };
}

const COL = { solido: '#d8d2c4' };
const root = document.getElementById('modo-3d');
const visor = createVisor({ model: { params, build }, colors: COL, lift: {}, root, radial: 0, far: 30000 });
{ const l = new THREE.DirectionalLight(0xfff6ec, .35); l.position.set(300, -1000, 500); visor.scene.add(l); }

const VI = initVistas(visor, { M, root, pref: 'taller', rango: { x: [-500, 1000], y: [-1000, 500], z: [-50, 600] }, params: [], dirAmb: [.55, .85] });
const applyClips = () => VI.applyClips();
root.addEventListener('click', e => { const h = e.target.closest('[data-hide]'); if (h) { visor.toggleHidden(h.dataset.hide, true); visor.resetSel(); return; } if (e.target.closest('[data-showall]')) visor.setHidden([]); });
N.bindEditor(root, () => {}); N.onChange(() => { visor.rebuild(); applyClips(); });
visor.velTeclado = [60, 800];

const stage = document.querySelector('#modo-3d .stage');
try { initMarcas(visor, stage); } catch (e) { console.error('marcas', e); }
try { initRealismo(visor, { piedra: [], ladrillo: [], blanco: [], cats: {}, suelo: 'cemento' }); } catch (e) { console.error('realismo', e); }
try { initLuz(visor); } catch (e) { console.error('luz', e); }
try { initCalidad(visor); } catch (e) { console.error('calidad', e); }
try { initNoche(visor, { lugar: 'Ing. Maschwitz', lat: -34.381, lon: -58.741, tz: -3, norte: 0, inicioDia: true, max: 32 }); } catch (e) { console.error('noche', e); }
{ try { const v = JSON.parse(localStorage.getItem('taller-cam') || 'null'); if (v && v.p && v.t) { visor.camera.position.set(...v.p); visor.controls.target.set(...v.t); visor.controls.update(); } } catch (e) {}
  let last = ''; setInterval(() => { const v = visor.getView(); const k = JSON.stringify(v); if (k !== last) { last = k; try { localStorage.setItem('taller-cam', k); } catch (e) {} } }, 1000); }
/* el modelador va antes de la barra de herramientas, que le pone sus botones */
try { MO = initModelar(visor, stage, { pref: 'taller' }); visor.rebuild(); applyClips(); } catch (e) { console.error('modelar', e); }
try { initSenalar(visor, stage); } catch (e) { console.error('senalar', e); }
try { initMedir(visor, stage); } catch (e) { console.error('medir', e); }
{ let vu = null; try { vu = initVistasUI(); } catch (e) { console.error('vistas', e); }
  try { initToolbar(stage, visor, { vistas: vu, zonas: [] }); } catch (e) { console.error('toolbar', e); } }
try { initAristas(visor); } catch (e) { console.error('aristas', e); }
try { initViewCube(visor); } catch (e) { console.error('viewcube', e); }
try { initInspector(visor); } catch (e) { console.error('inspector', e); }
try { initSidebar(visor); } catch (e) { console.error('sidebar', e); }
/* el panel abierto al entrar, que es para lo que está la página */
setTimeout(() => { try { if (MO && !MO.abierto) MO.toggle(true); } catch (e) {} }, 600);
window.__ok3d = true;
