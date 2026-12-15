/* Modelar (Maxi 12/12/2026): la herramienta para crear geometría desde la pantalla, al estilo SketchUp pero con sólidos separados.
   · Línea, Rectángulo y Círculo dibujan un perfil cerrado («boceto») sobre el piso o sobre cualquier cara plana que esté bajo el cursor.
   · Empujar / tirar (P): arrastrar un boceto lo extruye (suelto: nace un sólido; sobre la cara de un sólido: hacia afuera le suma, hacia adentro
     le hace un hueco), y arrastrar una cara de un sólido la mueve. Con Ctrl (modo «+») no la mueve: le apoya una sección nueva.
   · Medida exacta: mientras dibujás o después de empujar, escribí el número (cm) y Enter. Rectángulo: «120x60».
   · Nada se pega: cada sólido es una pieza del visor, con su código (SO-01…), su ficha, y se esconde, se corta y se mide como las demás.
   Los datos y la geometría están en solidos.js; acá va la interfaz. Todo queda en la colección «solidos» de la base (un documento por sólido
   o boceto). El panel va en la barra derecha (sección «Modelar»).
   Uso: const MO = initModelar(visor, stage, { pref: 'taller' }); antes de initToolbar, para que la barra de herramientas muestre los botones. */
import * as S from './solidos.js';
import * as N from './nombres.js';
import * as OCC from './occ.js';
import { triada } from './gizmo.js';

export function initModelar(visor, stage, { pref = 'modelar', color = '#d8d2c4', atajos = true } = {}) {
  const { THREE } = visor, dom = visor.renderer.domElement;
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const fl = v => { const r = Math.round(v * 10) / 10; return (Object.is(r, -0) ? 0 : r).toFixed(1).replace('.', ',').replace(/,0$/, ''); };
  const despertar = () => { window.__despertar && window.__despertar(); };
  const V3 = a => new THREE.Vector3(a[0], a[1], a[2]);

  /* ---------- estado ---------- */
  let E = LS.get(pref + '-solidos', null) || { solidos: {}, bocetos: {} }; E.solidos = E.solidos || {}; E.bocetos = E.bocetos || {};
  let hist = [], tool = '', snap = LS.get(pref + '-ajuste', 1), db = null, saveT = 0, guardado = null, msgT = 0;
  let lados = LS.get(pref + '-lados', 6), radio = LS.get(pref + '-radio', 2);   /* lados del polígono; radio de redondear, distancia de chaflán y de paralelo */
  let dib = null;        /* dibujo en curso: { pl, host, sobre, pts: [[x,y]…] } */
  let cur = null;        /* cursor: { pl, host, sobre, p: [x,y], eje, vert } */
  let tecleo = '';       /* lo que se va escribiendo como medida */
  let arr = null;        /* arrastre de empujar / tirar en curso */
  let ultimo = null;     /* el último empuje, para corregirlo con una medida escrita */
  let mas = false;       /* modo «+» de empujar / tirar: agrega una sección en vez de mover la cara (se cambia tocando Ctrl) */
  const cache = new Map();   /* id → { key, ps } : el sólido ya armado */
  const armado = sol => { const key = JSON.stringify(sol.feats); let c = cache.get(sol.id); if (!c || c.key !== key) { c = { key, ps: S.armar(sol) }; cache.set(sol.id, c); } return c.ps; };
  const libre = (pre, o) => { let n = 1; while (o[`${pre}-${String(n).padStart(2, '0')}`]) n++; return `${pre}-${String(n).padStart(2, '0')}`; };

  /* ---------- piezas para el visor ---------- */
  visor.proveedores.push(() => Object.values(E.solidos).map(sol => {
    const ps = armado(sol), m = S.medidas(ps), { geo, bordes } = S.geometria(THREE, ps); geo.userData.sol = sol.id;
    const al = N.alias(sol.id), nota = N.nota(sol.id);
    return { id: sol.id, name: al ? `${sol.id} · ${al}` : sol.nombre || sol.id, alias: al, cat: 'solido', geos: [geo], group: 'Sólidos', opt: { color, bordes },
      info: { tipo: 'sólido', sec: (n => `${n} ${n === 1 ? 'prisma' : 'prismas'}`)(S.prismasDe(sol).length), med: m ? `${fl(m.x)} × ${fl(m.z)} × ${fl(m.y)} alto` : '', fn: (nota ? `<b>Tu nota:</b> ${esc(nota)}<br>` : '') + (m ? `Volumen ${fl(m.vol / 1000)} litros. De ${fl(m.lo[1])} a ${fl(m.hi[1])} de altura. Medidas en cm.` : '') } };
  }));
  const rearmar = () => { visor.rebuild(); pintarBocetos(); lista(); if (typeof despuesDeRearmar === 'function') despuesDeRearmar(); despertar(); };

  /* ---------- guardar ---------- */
  const docs = () => { const o = {}; for (const s of Object.values(E.solidos)) o[s.id] = { tipo: 'solido', nombre: s.nombre || s.id, json: JSON.stringify(s) }; for (const b of Object.values(E.bocetos)) o[b.id] = { tipo: 'boceto', nombre: b.id, json: JSON.stringify(b) }; return o; };
  const mios = () => Object.fromEntries(Object.entries(docs()).map(([k, d]) => [k, d.json]));
  const iguales = (A, B) => { const ka = Object.keys(A).sort(), kb = Object.keys(B).sort(); return ka.length === kb.length && ka.every((k, i) => k === kb[i] && A[k] === B[k]); };
  let guardando = false;
  async function guardarYa() { clearTimeout(saveT); saveT = 0; LS.set(pref + '-solidos', E); if (!db) return; const D = docs(), G = guardado || {}; guardando = true;
    try { for (const [id, d] of Object.entries(D)) if (G[id] !== d.json) await db.collection('solidos').doc(id).set({ ...d, ts: new Date().toISOString() });
      for (const id of Object.keys(G)) if (!D[id]) await db.collection('solidos').doc(id).delete();
      guardado = Object.fromEntries(Object.entries(D).map(([k, d]) => [k, d.json])); } catch (e) { console.error('modelar guardar', e); msg('No pude guardar en la base: queda en este navegador.'); }
    guardando = false; if (!iguales(mios(), guardado || {})) persistir(); /* cambió algo mientras se guardaba */ }
  const persistir = () => { clearTimeout(saveT); saveT = setTimeout(guardarYa, 500); };
  N.getDb().then(d => { db = d; if (!d) { lista(); return; } d.collection('solidos').onSnapshot(snap => {
    if (guardando) return; /* el aviso de mi propio guardado, a medio camino */
    const R = { solidos: {}, bocetos: {} }, G = {}; snap.docs.forEach(x => { if (!x.exists) return; const v = x.data(); try { const o = JSON.parse(v.json); G[x.id] = v.json; (v.tipo === 'boceto' ? R.bocetos : R.solidos)[x.id] = o; } catch (e) {} });
    const primera = guardado === null; guardado = G;
    if (primera && !Object.keys(G).length) { if (Object.keys(E.solidos).length || Object.keys(E.bocetos).length) persistir(); lista(); return; } /* base vacía: sube lo de este navegador */
    if (saveT || arr || dib) return; /* hay algo propio sin guardar o a medio hacer: manda lo de acá */
    if (!iguales(mios(), G)) { E = R; hist = []; ultimo = null; LS.set(pref + '-solidos', E); rearmar(); } /* cambió desde otro navegador, o es la primera carga */
    lista(); }, () => {}); });
  /* después de cada cambio: si algún redondeo dejó de entrar en la forma nueva, se avisa (no se borra: vuelve solo si la forma lo permite) */
  const caidosDe = () => { let n = 0; for (const x of Object.values(E.solidos)) n += S.redondeosCaidos(x); return n; };
  function cambiar(fn, { undo = true } = {}) { const antes = S.hayNucleo() ? caidosDe() : 0; if (undo) { hist.push(JSON.stringify(E)); if (hist.length > 100) hist.shift(); } fn(E); rearmar(); persistir();
    if (S.hayNucleo()) { const n = caidosDe(); if (n > antes) setTimeout(() => msg(n - antes === 1 ? 'Con esta forma, un redondeo ya no entra y quedó sin aplicar: los demás siguen. Vuelve solo si la forma lo permite; ↶ deshace.' : `Con esta forma, ${n - antes} redondeos ya no entran y quedaron sin aplicar: los demás siguen. Vuelven solos si la forma lo permite; ↶ deshace.`), 0); } }
  function deshacer() { const h = hist.pop(); if (!h) { msg('Nada que deshacer.'); return; } E = JSON.parse(h); ultimo = null; dib = null; rearmar(); persistir(); }

  /* ---------- panel ---------- */
  const css = document.createElement('style'); css.textContent = `
#modPanel{padding:6px 12px 10px;font-size:11px;line-height:1.4}#modPanel .mh{display:none}
#modPanel .mh2{margin:12px 0 5px;font:600 10px var(--f-mono);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border-top:1px solid var(--rule);padding-top:8px}
#modPanel .mh2:first-of-type{margin-top:4px;border-top:0;padding-top:0}
#modPanel .herr{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:4px 0}#modPanel .herr .btn{padding:3px 4px;font-size:11px;line-height:1.3;text-align:center}#modPanel .herr .btn[aria-pressed=true]{background:var(--accent);color:#fff;border-color:var(--accent)}
#modPanel .herr kbd{font:10px var(--f-mono);opacity:.6;margin-left:4px}
#modPanel .f{display:grid;grid-template-columns:1fr 84px;gap:4px 8px;align-items:center;margin:5px 0}#modPanel .f input,#modPanel .f select{width:100%;box-sizing:border-box;font-size:11px;padding:2px 4px}
#modPanel .mhint,#modPanel .s{color:var(--muted);font-size:10.5px;line-height:1.4;margin:3px 0}#modPanel .mmsg{color:var(--accent);font-weight:600;font-size:10.5px;margin:4px 0}#modPanel .mmsg:empty{display:none}
#modPanel .lst{border:1px solid var(--rule);border-radius:3px;margin:2px 0 4px;max-height:170px;overflow:auto}#modPanel .mi{display:flex;align-items:baseline;gap:6px;padding:3px 7px;cursor:pointer;border-bottom:1px solid var(--rule)}#modPanel .mi:last-child{border-bottom:0}
#modPanel .mi:hover{background:var(--accent-soft)}#modPanel .mi .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#modPanel .mi .s{margin:0;white-space:nowrap}#modPanel .mi .x{border:0;background:none;color:var(--muted);cursor:pointer;font-size:13px;line-height:1;padding:0 2px}#modPanel .mi .x:hover{color:var(--accent)}
#modPanel .btn.mini{padding:2px 7px;font-size:10.5px;line-height:16px}#modPanel [hidden]{display:none!important}
#modLbl{position:absolute;z-index:6;pointer-events:none;font:600 11px var(--f-mono);color:#fff;background:#1f5f8b;border-radius:3px;padding:1px 6px;white-space:nowrap;transform:translate(14px,14px)}#modLbl[hidden]{display:none}#modLbl.tecleo{background:var(--accent)}
#modo-3d .stage.modelando #view{cursor:crosshair}#modo-3d .stage.modelando-mas #view{cursor:copy}#modPanel .herr .btn:disabled{opacity:.45;cursor:default}`; document.head.appendChild(css);
  const bt = document.createElement('button'); bt.className = 'btn'; bt.id = 'modelarTg'; bt.textContent = '✎ Modelar'; bt.title = 'Dibujar perfiles, extruirlos y empujar o tirar caras'; { const tr = document.getElementById('topright'); if (tr) tr.prepend(bt); }
  const P = document.createElement('div'); P.id = 'modPanel'; P.hidden = true; stage.appendChild(P);
  P.innerHTML = `<div class="mh"><b>Modelar</b><span class="mx" id="modX" title="Cerrar">×</span></div>
   <div class="herr"><button class="btn" data-tool="" style="grid-column:1/3">Seleccionar</button></div>
   <div class="mh2">Bocetos · 2D</div>
   <div class="herr"><button class="btn" data-tool="linea" title="Punto por punto; con A el tramo siguiente es un arco">Línea<kbd>L</kbd></button><button class="btn" data-tool="spline" title="Curva suave y cerrada que pasa por los puntos">Spline</button>
     <button class="btn" data-tool="rect" title="Esquina y esquina opuesta">Rectángulo<kbd>R</kbd></button><button class="btn" data-tool="rectc" title="Centro y una esquina">Rect. centro</button>
     <button class="btn" data-tool="rect3" title="Un lado (dos puntos) y el ancho: sale girado">Rect. 3 puntos</button><button class="btn" data-tool="ranura" title="Los dos centros y el ancho">Ranura</button>
     <button class="btn" data-tool="circulo" title="Centro y radio">Círculo<kbd>C</kbd></button><button class="btn" data-tool="circ2" title="Los dos extremos de un diámetro">Círc. 2 puntos</button>
     <button class="btn" data-tool="circ3" title="Tres puntos del borde">Círc. 3 puntos</button><button class="btn" data-tool="elipse" title="Centro, un semieje y el otro">Elipse</button>
     <button class="btn" data-tool="poli" title="Polígono regular: centro y un vértice; la cantidad de lados, abajo">Polígono</button><button class="btn" data-tool="paralelo" title="Copia un boceto a una distancia pareja (negativa: hacia adentro)">Paralelo</button></div>
   <div class="mh2">Sólidos · 3D</div>
   <div class="herr"><button class="btn" data-tool="empujar">Estirar<kbd>P</kbd></button><button class="btn" id="modMas" title="Modo +: en vez de mover la cara, le agrega una sección nueva con su mismo contorno. Se prende y se apaga tocando Ctrl.">+ Sección<kbd>Ctrl</kbd></button>
     <button class="btn" data-tool="mover" title="Tab cambia qué se mueve: sólido, cara, segmento o vértice">Mover<kbd>M</kbd></button><button class="btn" data-tool="escala" title="Agranda o achica parejo">Escalar</button>
     <button class="btn" data-tool="redondear" title="La esquina de un boceto o la arista de un sólido">Redondear</button><button class="btn" data-tool="chaflan" title="La esquina de un boceto o la arista de un sólido">Chaflán</button>
     <button class="btn" data-tool="vaciar" style="grid-column:1/3" title="Deja el sólido hueco, con una pared del espesor de «Radio / distancia», y abre las caras que toques. Lo hace el núcleo OpenCascade.">Vaciar</button>
     <button class="btn" data-tool="moldura" style="grid-column:1/3" title="Un sólido nuevo en el encuentro de dos sólidos separados (o en un rincón): bisel, cuarto redondo, caveto o la sección de un boceto">Moldura / bisel entre sólidos</button></div>
   <div class="mh2">Booleanas</div>
   <div class="herr" style="grid-template-columns:1fr 1fr 1fr"><button class="btn" data-bool="union" title="Junta dos sólidos en uno">Unir</button><button class="btn" data-bool="resta" title="Le saca a un sólido lo que ocupa otro; el otro desaparece">Restar</button><button class="btn" data-bool="inter" title="Deja sólo lo que los dos sólidos comparten">Intersección</button>
     <button class="btn" data-bool="recortar" title="Como restar, pero el que corta sigue existiendo">Recortar</button><button class="btn" data-bool="dividir" title="Tres pedazos: cada uno sin el otro, y lo común aparte">Dividir</button></div>
   <div class="herr" id="modNivel" hidden style="grid-template-columns:repeat(4,1fr)" title="Qué se elige: también se cambia con Tab"><button class="btn" data-nivel="solido">Sólido</button><button class="btn" data-nivel="cara">Cara</button><button class="btn" data-nivel="segmento">Segmento</button><button class="btn" data-nivel="vertice">Vértice</button></div>
   <div class="f" id="modMoldF" hidden><label for="modMold" title="La sección de la moldura">Sección</label><select id="modMold"><option value="bisel">Bisel</option><option value="cuarto">Cuarto redondo</option><option value="caveto">Caveto</option><option value="boceto">De un boceto</option></select></div>
   <div class="mhint" id="modHint"></div><div class="mhint" id="modEje" style="color:var(--ink)"></div>
   <div class="f"><label for="modMed" title="Escribí la medida y Enter. También se puede escribir directamente sobre el 3D.">Medida (cm)</label><input type="text" id="modMed" inputmode="decimal" autocomplete="off" placeholder="—">
     <label for="modRadio" title="Radio de Redondear, distancia de Chaflán y de Paralelo">Radio / distancia</label><input type="text" id="modRadio" inputmode="decimal" autocomplete="off">
     <label for="modLados" title="Lados del polígono regular">Lados del polígono</label><input type="number" id="modLados" min="3" max="64" step="1">
     <label for="modSnap" title="A cuánto se redondea lo que marcás con el mouse">Ajuste</label><select id="modSnap"><option value="0">sin ajuste</option><option value="0.1">1 mm</option><option value="0.5">5 mm</option><option value="1">1 cm</option><option value="5">5 cm</option><option value="10">10 cm</option></select></div>
   <div><button class="btn mini" id="modUndo" title="Deshacer (Ctrl/⌘ Z)">↶ Deshacer</button> <button class="btn mini" id="modExp" title="Baja un archivo con todos los sólidos y bocetos">Exportar</button> <button class="btn mini" id="modImp" title="Abre un archivo exportado: reemplaza lo que hay (se puede deshacer)">Importar</button><input type="file" id="modArch" accept=".json,application/json" hidden></div>
   <div class="mmsg" id="modMsg"></div>
   <div class="mh2">Sólidos</div><div class="lst" id="modSol"></div>
   <div class="mh2">Bocetos sin extruir</div><div class="lst" id="modBo"></div>
   <div class="s" id="modEstado"></div>`;
  const q = id => P.querySelector('#' + id);
  const lbl = document.createElement('div'); lbl.id = 'modLbl'; lbl.hidden = true; stage.appendChild(lbl);
  const HINT = { '': 'Tocá un sólido para ver su ficha; Supr lo borra. Elegí una herramienta para dibujar.',
    linea: 'Cada clic es un punto, sobre el piso o sobre la cara que tengas debajo (teñida). Con A, el tramo siguiente es un arco: marcás dónde termina y por dónde pasa. Fuera de una cara, Tab cambia el plano. Volvé al primer punto (o Enter) para cerrar el perfil. Escribí un largo y Enter para el tramo en curso. Esc cancela.',
    spline: 'Cada clic es un punto por donde pasa la curva. Volvé al primero (o Enter) para cerrarla.',
    rectc: 'Un clic en el centro y otro en una esquina. Después del primer clic, «120x60» y Enter.',
    rect3: 'Dos clics marcan un lado (puede ir girado) y el tercero el ancho. Un número y Enter fija cada medida.',
    ranura: 'Dos clics marcan los centros de las puntas y el tercero el ancho. Un número y Enter fija cada medida.',
    circ2: 'Dos clics: los extremos de un diámetro.',
    circ3: 'Tres clics sobre el borde.',
    elipse: 'Un clic en el centro, otro en la punta de un semieje y el tercero da el otro semieje.',
    poli: 'Un clic en el centro y otro en un vértice. La cantidad de lados se elige abajo.',
    paralelo: 'Tocá un boceto: sale una copia a la distancia de «Radio / distancia» (negativa: hacia adentro). Otro número + Enter la cambia.',
    redondear: 'Tocá la esquina de un boceto o la arista de un sólido: la redondea con el radio de abajo. Otro número + Enter lo cambia. Para editar uno ya hecho, tocalo: número + Enter cambia el radio, Supr lo saca. En los sólidos, con el núcleo OpenCascade (brainpulp.github.io/housemaker/taller/) arma las esquinas donde se juntan varias y también redondea rincones; dentro de la página de housemaker va arista por arista y sólo las salientes.',
    chaflan: 'Tocá la esquina de un boceto o la arista de un sólido: le corta un chaflán con la distancia de abajo. Otro número + Enter la cambia. Para editar uno ya hecho, tocalo: número + Enter cambia la medida, Supr lo saca.',
    vaciar: 'Tocá la cara que querés abrir: el sólido queda hueco, con la pared del espesor de abajo («Radio / distancia»). Otra cara del mismo sólido también se abre; tocar el borde de una abierta la vuelve a cerrar. Otro número + Enter cambia el espesor. Supr saca el vaciado.',
    moldura: 'Tocá la arista donde un sólido apoya contra otro (o un rincón): ahí nace un sólido nuevo y separado, con la sección elegida abajo. Los dos sólidos no se unen ni cambian. Para una sección propia, dibujá un boceto, elegí «De un boceto» y tocalo. Otro número + Enter cambia el tamaño.',
    escala: 'Arriba elegís qué se escala (o con Tab): sólido, cara o segmento. Tocá un sólido para elegirlo y escribí el factor (2 es el doble; 0,5 la mitad) + Enter; o arrastrá su cuerpo. Agranda o achica parejo, desde el centro de su base.',
    rect: 'Un clic en una esquina y otro en la opuesta. Después del primer clic podés escribir las medidas: «120x60» y Enter.',
    circulo: 'Un clic en el centro y otro en el borde. Después del primer clic podés escribir el radio y Enter.',
    mover: 'Tab cambia qué se mueve: sólido, cara, segmento o vértice. Sólido: tocá uno (o un boceto) para elegirlo y aparece el gizmo. Una flecha lo mueve por ese eje; un cuadradito amarillo, en dos ejes a la vez. Arrastrando el cuerpo se mueve sobre el piso, y si lo agarrás de una esquina o una arista y apoyás el cursor en un vértice o una arista de otra cosa, queda justo ahí. Después de soltar, la medida exacta y Enter (en dos ejes: «30x-15»). Esc lo suelta.',
    empujar: 'Arrastrá un boceto para darle volumen, o una cara de un sólido para moverla. Si el cursor se apoya en un vértice o una arista de cualquier cosa, llega justo hasta ahí. Sobre un sólido: hacia afuera suma, hacia adentro hace un hueco. Tocá Ctrl para el modo +: la cara no se mueve, se le agrega una sección nueva. Después de soltar, escribí la medida exacta y Enter.' };
  const msg = t => { const el = q('modMsg'); el.textContent = t || ''; clearTimeout(msgT); if (t) msgT = setTimeout(() => { el.textContent = ''; }, 4500); };
  function setMas(v) { mas = !!v && tool === 'empujar'; const b = q('modMas'); if (b) { b.setAttribute('aria-pressed', mas); b.disabled = tool !== 'empujar'; } stage.classList.toggle('modelando-mas', mas); verMedida(); }
  function setTool(t) { tool = t || ''; dib = null; cur = null; tecleo = ''; soltarArrastre(false); pintarResalte(null); pintarSeg(null); selMv = null; selEsc = null; selFil = null; ultEsq = null; pintarContorno(null, true); marcarEnganche(null); pintarEje(null); dom.style.cursor = ''; if (tool !== 'bool') boolOp = ''; boolA = null; pintarBoolA(); if (tool && P.hidden) setOn(true); if (tool === 'vaciar') { ultVac = null; cargarNucleo(); } if (tool === 'redondear' || tool === 'chaflan') cargarNucleo();
    P.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.tool || '') === tool)); q('modHint').textContent = HINT[tool] || ''; if (tool === 'bool') hintBool(); P.querySelectorAll('[data-bool]').forEach(b => b.setAttribute('aria-pressed', tool === 'bool' && b.dataset.bool === boolOp)); stage.classList.toggle('modelando', !!tool && tool !== 'mover' && tool !== 'escala'); setMas(false); pintarNivel(); estadoEje(); ponerGizmo();
    if (tool) { visor.resetSel && visor.resetSel(); dispatchEvent(new CustomEvent('hm:modelar', { detail: tool })); } pintarGuia(); verMedida(); }
  function setOn(v) { P.hidden = !v; bt.setAttribute('aria-pressed', v); if (!v) setTool(''); else lista(); window.__side && window.__side.sync(); }
  bt.addEventListener('click', () => setOn(P.hidden)); q('modX').addEventListener('click', () => setOn(false));
  P.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { const t = b.dataset.tool; if (selFil && (selFil.tipo === 'efil' || selFil.tipo === 'ered') && (t === 'redondear' || t === 'chaflan')) { const o = selFil; tool = t; P.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', (x.dataset.tool || '') === tool)); q('modHint').textContent = HINT[tool]; selFil = o; editarFil(radio, t === 'chaflan'); return; } setTool(t); }));
  P.querySelectorAll('[data-nivel]').forEach(b => b.addEventListener('click', () => setNivel(b.dataset.nivel)));
  q('modMold').addEventListener('change', e => { moldTipo = e.target.value; if (selFil && selFil.tipo === 'emold') { if (moldTipo === 'boceto' && !E.bocetos[moldBo]) msg('Primero tocá el boceto que va a ser la sección.'); else editarFil(radio, null, moldTipo); return; } if (moldTipo === 'boceto' && !E.bocetos[moldBo]) msg('Tocá el boceto que va a ser la sección.'); hintMold(); });
  P.querySelectorAll('[data-bool]').forEach(b => b.addEventListener('click', () => { if (tool === 'bool' && boolOp === b.dataset.bool) setTool(''); else setBool(b.dataset.bool); }));
  q('modSnap').value = String(snap); q('modSnap').addEventListener('change', e => { snap = +e.target.value; LS.set(pref + '-ajuste', snap); });
  q('modRadio').value = String(radio).replace('.', ','); q('modRadio').addEventListener('keydown', e => e.stopPropagation()); q('modRadio').addEventListener('change', e => { const v = num(e.target.value); if (v != null && v !== 0) { if (selFil) editarFil(Math.abs(v)); else { setRadio(v); hintMold(); } } e.target.value = String(radio).replace('.', ','); });
  q('modLados').value = lados; q('modLados').addEventListener('keydown', e => e.stopPropagation()); q('modLados').addEventListener('change', e => { lados = Math.max(3, Math.min(64, Math.round(+e.target.value) || 6)); e.target.value = lados; LS.set(pref + '-lados', lados); });
  /* exportar / importar: un archivo .json con todo (Maxi 14/12/2026: fuera del artifact no hay base, queda en el navegador y viaja por archivo) */
  q('modExp').addEventListener('click', () => { const u = URL.createObjectURL(new Blob([JSON.stringify({ housemaker: 'solidos', v: 1, fecha: new Date().toISOString(), solidos: E.solidos, bocetos: E.bocetos }, null, 1)], { type: 'application/json' })), l = document.createElement('a');
    l.href = u; const d = new Date(); l.download = `${pref}-solidos-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); msg('Exportado.'); });
  q('modImp').addEventListener('click', () => q('modArch').click());
  q('modArch').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const o = JSON.parse(await f.text()); if (!o || typeof o.solidos !== 'object' || !o.solidos) throw new Error('no es un archivo de sólidos');
      for (const s of Object.values(o.solidos)) { if (!s || !s.id || !Array.isArray(s.feats)) throw new Error('sólido mal formado'); S.armar(s); }   /* si alguno no arma, no entra nada */
      const n = Object.keys(o.solidos).length, nb = Object.keys(o.bocetos || {}).length;
      cambiar(X => { X.solidos = o.solidos; X.bocetos = o.bocetos || {}; }); cache.clear(); rearmar(); msg(`Importado: ${n} ${n === 1 ? 'sólido' : 'sólidos'} y ${nb} ${nb === 1 ? 'boceto' : 'bocetos'}. Deshacer vuelve a lo anterior.`);
    } catch (err) { msg('No pude importar: ' + (err && err.message || err)); } });
  q('modUndo').addEventListener('click', deshacer); q('modMas').addEventListener('click', () => setMas(!mas));
  q('modMed').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { tecleo = e.target.value; aplicarMedida(); e.target.blur(); } if (e.key === 'Escape') { tecleo = ''; e.target.blur(); verMedida(); } });
  q('modMed').addEventListener('input', e => { tecleo = e.target.value; });
  function lista() { if (P.hidden) return;
    const so = Object.values(E.solidos).sort((a, b) => a.id.localeCompare(b.id)), bo = Object.values(E.bocetos).sort((a, b) => a.id.localeCompare(b.id));
    q('modSol').innerHTML = so.map(s => { const m = S.medidas(armado(s)); return `<div class="mi" data-id="${esc(s.id)}"><span class="n">${esc(N.alias(s.id) ? `${s.id} · ${N.alias(s.id)}` : s.id)}</span><span class="s">${m ? `${fl(m.x)} × ${fl(m.z)} × ${fl(m.y)}` : ''}</span><button class="x" data-del="${esc(s.id)}" title="Borrar">×</button></div>`; }).join('') || '<div class="mi"><span class="n s">(todavía ninguno)</span></div>';
    q('modBo').innerHTML = bo.map(b => `<div class="mi" data-bo="${esc(b.id)}"><span class="n">${esc(b.id)}</span><span class="s">${b.circ ? `círculo r ${fl(b.circ.r)}` : `${b.perfil.length} lados`}${b.host ? ` · sobre ${esc(b.host)}` : ''}</span><button class="x" data-delbo="${esc(b.id)}" title="Borrar">×</button></div>`).join('') || '<div class="mi"><span class="n s">(ninguno)</span></div>';
    q('modEstado').textContent = db ? 'Se guarda solo en la base de la página.' : 'Se guarda en este navegador. Para llevarlo a otro, Exportar.'; }
  P.addEventListener('click', e => { const d = e.target.closest('[data-del]'), db2 = e.target.closest('[data-delbo]'), r = e.target.closest('.mi[data-id]');
    if (d) { borrarSolido(d.dataset.del); return; } if (db2) { cambiar(s => { delete s.bocetos[db2.dataset.delbo]; }); return; }
    if (r) { setTool(''); visor.showPart(r.dataset.id); } });
  function borrarSolido(id) { if (!E.solidos[id]) return; cambiar(s => { delete s.solidos[id]; for (const b of Object.values(s.bocetos)) if (b.host === id) delete s.bocetos[b.id]; }); cache.delete(id); msg(`${id} borrado. ↶ lo trae de vuelta.`); }

  /* ---------- capa de dibujo en el 3D ---------- */
  const G = new THREE.Group(); G.name = 'modelar'; visor.scene.add(G);
  const GB = new THREE.Group(), GG = new THREE.Group(), GP = new THREE.Group(); G.add(GB, GG, GP);   /* bocetos, guías del dibujo en curso, vista previa del empuje */
  const acc = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#b4471f';
  const matBo = new THREE.MeshBasicMaterial({ color: 0x1f5f8b, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matBoH = new THREE.MeshBasicMaterial({ color: 0x1f5f8b, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matCara = new THREE.MeshBasicMaterial({ color: new THREE.Color(acc()), transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const linBo = new THREE.LineBasicMaterial({ color: 0x1f5f8b }), linG = new THREE.LineBasicMaterial({ color: 0x202020, depthTest: false, transparent: true }), linU = new THREE.LineBasicMaterial({ color: 0xd22f27, depthTest: false, transparent: true }), linV = new THREE.LineBasicMaterial({ color: 0x2f8f3a, depthTest: false, transparent: true });
  const linW = new THREE.LineBasicMaterial({ color: 0x1f6fd1, depthTest: false, transparent: true });
  /* color de una dirección según el eje al que es paralela, con los colores del gizmo del motor: x rojo, alto verde, y de planta azul; si no, negro */
  const matEje = d => Math.abs(d[0]) > .999 ? linU : Math.abs(d[1]) > .999 ? linV : Math.abs(d[2]) > .999 ? linW : linG;
  const matPrev = new THREE.MeshStandardMaterial({ color, roughness: .82, flatShading: true, side: THREE.DoubleSide }), linPrev = new THREE.LineBasicMaterial({ color: 0x2a2420 });
  const FIJOS = ['cara', 'eje', 'enganche', 'seg', 'contorno', 'boolA'];   /* lo que pintarGuia no borra: resaltes de otras herramientas */
  const vaciar = g => { for (const c of [...g.children]) { g.remove(c); if (c.geometry) c.geometry.dispose(); } };
  const relleno = (pl, p, t = 0) => { const pos = []; for (const tri of S.triangular(p)) for (let i = 1; i < tri.length - 1; i++) for (const k of [tri[0], tri[i], tri[i + 1]]) pos.push(...S.aMundo(pl, p[k][0], p[k][1], t)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
  const lineaGeo = (pts, cerrar) => { const pos = []; for (const p of pts) pos.push(...p); if (cerrar && pts.length) pos.push(...pts[0]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
  function pintarBocetos() { vaciar(GB); for (const b of Object.values(E.bocetos)) { const p = S.perfilDe(b); const m = new THREE.Mesh(relleno(b.pl, p), matBo); m.userData.bo = b.id; GB.add(m); const l = new THREE.Line(lineaGeo(p.map(x => S.aMundo(b.pl, x[0], x[1])), true), linBo); l.userData.borde = true; l.userData.bo = b.id; GB.add(l); } despertar(); }
  let resalte = null;   /* { tipo: 'bo' | 'cara', id, tag } */
  function pintarResalte(h) { const k = h ? `${h.tipo}|${h.id}|${h.tag || ''}` : ''; if ((resalte ? resalte.k : '') === k) return; resalte = h ? { ...h, k } : null;
    for (const m of GB.children) if (m.isMesh) m.material = h && h.tipo === 'bo' && m.userData.bo === h.id ? matBoH : matBo;
    const viejo = GG.getObjectByName('cara'); if (viejo) { GG.remove(viejo); viejo.geometry.dispose(); }
    if (h && h.tipo === 'cara') { const sol = E.solidos[h.id], pos = []; if (sol) { const part = visor.parts.find(x => x.id === h.id), geo = part && part.geos[0]; if (geo && geo.userData.tags) { const A = geo.attributes.position.array, T = geo.userData.tags; for (let i = 0; i < T.length; i++) if (T[i] === h.tag) for (let j = 0; j < 9; j++) pos.push(A[i * 9 + j]); } }
      if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, matCara); m.name = 'cara'; matCara.color.set(acc()); GG.add(m); } }
    despertar(); }

  /* ---------- rayos ---------- */
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2();
  const setRay = e => { const r = dom.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mv, visor.camera); };
  const visible = h => { const cps = visor.renderer.clippingPlanes || []; return !cps.length || cps.every(pl => pl.distanceToPoint(h.point) >= 0); };
  const mallas = soloSolidos => { const ms = []; for (const p of visor.parts) { if (!p.grp || p.grp.visible === false || (p.opt && p.opt.noPick)) continue; if (soloSolidos && !E.solidos[p.id]) continue; p.grp.traverse(o => { if (o.isMesh && o.userData.id) ms.push(o); }); } return ms; };
  /* lo primero que toca el rayo: { point, n (normal hacia la cámara), id, tag } */
  function tocar(soloSolidos) { const h = ray.intersectObjects(mallas(soloSolidos), false).find(visible); if (!h || !h.face) return null;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); if (n.dot(ray.ray.direction) > 0) n.negate();
    const id = h.object.userData.id, tags = h.object.geometry.userData.tags; return { point: h.point.toArray(), n: n.toArray(), id, tag: E.solidos[id] && tags ? tags[h.faceIndex] : null, dist: h.distance }; }
  const tocarBoceto = () => { const h = ray.intersectObjects(GB.children.filter(c => c.isMesh), false).find(visible); return h ? { id: h.object.userData.bo, dist: h.distance, point: h.point.toArray() } : null; };
  /* punto del rayo sobre un plano, en coordenadas del plano */
  function enPlano(pl) { const n = V3(pl.n), den = ray.ray.direction.dot(n); if (Math.abs(den) < 1e-6) return null; const t = (V3(pl.o).sub(ray.ray.origin)).dot(n) / den; if (t < 0) return null; const P3 = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t).toArray(), c = S.aPlano(pl, P3); return [c[0], c[1]]; }
  const PISO = S.plano([0, 0, 0], [0, 1, 0]);
  /* el plano de trabajo bajo el cursor: la cara plana que se toca, o el piso */
  function planoBajo() { const h = tocar(false); if (h) { let sobre = null, host = null, n = h.n; if (h.tag) { const c = S.cara(E.solidos[h.id], h.tag); if (c && c.plana) { host = h.id; sobre = h.tag; n = S.mul(c.n, Math.sign(S.dot(c.n, h.n)) || 1); return { pl: S.plano(c.contorno[0], n), host, sobre, real: true }; } } return { pl: S.plano(h.point, n), host, sobre, real: true }; }
    if (ejeDib === 1) return { pl: PISO, host: null, sobre: null };
    /* en el aire (Tab): un plano vertical que pasa por el punto del piso que está bajo el cursor */
    const f = enPlano(PISO); if (!f) return { pl: PISO, host: null, sobre: null }; return { pl: S.plano(S.aMundo(PISO, red(f[0]), red(f[1])), EJES[ejeDib]), host: null, sobre: null, fijo: true }; }
  const pantalla = P3 => { const v = V3(P3).project(visor.camera), r = dom.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height, v.z]; };
  /* vértices conocidos que caen en el plano: esquinas de los prismas de los sólidos y de los bocetos */
  function vertices(pl) { const out = [], ver = P3 => { const c = S.aPlano(pl, P3); if (Math.abs(c[2]) < 1e-3) out.push([c[0], c[1]]); };
    for (const s of Object.values(E.solidos)) for (const f of S.prismasDe(s)) { if (f.circ) { ver(S.aMundo(f.pl, f.circ.c[0], f.circ.c[1], f.a)); ver(S.aMundo(f.pl, f.circ.c[0], f.circ.c[1], f.b)); continue; } for (const p of f.perfil) { ver(S.aMundo(f.pl, p[0], p[1], f.a)); ver(S.aMundo(f.pl, p[0], p[1], f.b)); } }
    for (const b of Object.values(E.bocetos)) { if (b.circ) ver(S.aMundo(b.pl, b.circ.c[0], b.circ.c[1])); else for (const p of b.perfil) ver(S.aMundo(b.pl, p[0], p[1])); }
    return out; }
  /* Mientras se dibuja, el plano no queda clavado en el del primer clic: si la cara que está bajo el cursor (o el piso) contiene todos los
     puntos ya puestos, se pasa a ese plano. Así, arrancando en una arista, el perfil cae en la cara hacia la que se mueve el cursor
     (Maxi 13/12: empezó en el borde de la tapa, quiso dibujar en el costado y los puntos se le iban al plano de la tapa). */
  function ajustarPlano() { if (!dib) return; const b = planoBajo(); if (!b.real && (dib.fijo || b.fijo)) return; /* el plano elegido con Tab sólo lo cambia una cara de verdad */ if (Math.abs(S.dot(b.pl.n, dib.pl.n)) > 1 - 1e-6 && Math.abs(S.dot(S.sub(b.pl.o, dib.pl.o), dib.pl.n)) < 1e-3) { if (b.host && !dib.host) { dib.host = b.host; dib.sobre = b.sobre; } return; }
    const W = dib.pts.map(p => S.aMundo(dib.pl, p[0], p[1])); if (!W.every(P3 => Math.abs(S.aPlano(b.pl, P3)[2]) < 1e-3)) return;
    dib.pl = b.pl; dib.host = b.host; dib.sobre = b.sobre; dib.pts = W.map(P3 => { const c = S.aPlano(b.pl, P3); return [c[0], c[1]]; }); }
  const red = v => snap > 0 ? Math.round(v / snap) * snap : v;
  /* el punto del cursor, ya ajustado: a un vértice cercano en pantalla, a los ejes del plano desde el punto anterior, y a la grilla */
  function puntoCursor(e, pl, desde) { const p = enPlano(pl); if (!p) return null; const r = dom.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let mejor = null, dm = 11; const cand = vertices(pl); if (dib) cand.push(...dib.pts.slice(0, abierta(tool) && dib.pts.length > 2 ? 1 : 0));
    for (const c of cand) { const s = pantalla(S.aMundo(pl, c[0], c[1])); if (s[2] > 1) continue; const d = Math.hypot(s[0] - mx, s[1] - my); if (d < dm) { dm = d; mejor = c; } }
    if (mejor) return { p: [mejor[0], mejor[1]], vert: true, eje: null };
    let x = p[0], y = p[1], eje = null;
    if (desde && (tool === 'linea' || (['rect3', 'ranura', 'elipse', 'circ2'].includes(tool) && dib && dib.pts.length === 1))) { const dx = x - desde[0], dy = y - desde[1], L = Math.hypot(dx, dy); if (L > 1e-6) { const tol = Math.max(L * .06, 0); if (Math.abs(dy) <= tol) { y = desde[1]; x = desde[0] + red(dx); eje = 'u'; } else if (Math.abs(dx) <= tol) { x = desde[0]; y = desde[1] + red(dy); eje = 'v'; } } }
    if (!eje) { x = red(x); y = red(y); } return { p: [x, y], vert: false, eje }; }

  /* ---------- dibujo ---------- */
  const num = t => { const v = parseFloat(String(t).trim().replace(',', '.')); return Number.isFinite(v) ? v : null; };
  /* Las herramientas de boceto (la caja 2D, Maxi 13/12/2026). «Abiertas» son las que llevan los puntos que uno quiera (línea, spline) y se
     cierran volviendo al primero; las demás se completan con dos o tres clics. forma() dice qué saldría con el cursor como próximo punto. */
  const DIB = ['linea', 'spline', 'rect', 'rectc', 'rect3', 'ranura', 'poli', 'circulo', 'circ2', 'circ3', 'elipse'], esDib = t => DIB.includes(t), abierta = t => t === 'linea' || t === 'spline';
  const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function forma(P, q) { const n = P.length, a = P[0], dx = Math.abs(q[0] - a[0]), dy = Math.abs(q[1] - a[1]);
    switch (tool) {
      case 'rect': return { fin: true, perfil: [a, [q[0], a[1]], q, [a[0], q[1]]], med: `${fl(dx)} × ${fl(dy)}` };
      case 'rectc': return { fin: true, perfil: S.rectCentro(a, q), guia: [[a, q]], med: `${fl(2 * dx)} × ${fl(2 * dy)}` };
      case 'rect3': if (n === 1) return { guia: [[a, q]], med: fl(d2(a, q)) }; { const w = S.aLaRecta(a, P[1], q); return { fin: true, perfil: S.rect3(a, P[1], w), med: `${fl(d2(a, P[1]))} × ${fl(Math.abs(w))}` }; }
      case 'ranura': if (n === 1) return { guia: [[a, q]], med: fl(d2(a, q)) }; { const w = Math.abs(S.aLaRecta(a, P[1], q)); return { fin: true, perfil: w > 1e-6 ? S.ranura(a, P[1], w) : null, guia: [[a, P[1]]], med: `ancho ${fl(2 * w)}` }; }
      case 'poli': return { fin: true, perfil: S.poligono(a, q, lados), guia: [[a, q]], med: `r ${fl(d2(a, q))}` };
      case 'circulo': return { fin: true, circ: { c: a, r: d2(a, q) }, guia: [[a, q]], med: `r ${fl(d2(a, q))}` };
      case 'circ2': return { fin: true, circ: { c: [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], r: d2(a, q) / 2 }, guia: [[a, q]], med: `Ø ${fl(d2(a, q))}` };
      case 'circ3': if (n === 1) return { guia: [[a, q]], med: fl(d2(a, q)) }; { const k = S.circ3(a, P[1], q); return { fin: true, circ: k, guia: [[a, P[1]], [P[1], q]], med: k ? `r ${fl(k.r)}` : '' }; }
      case 'elipse': if (n === 1) return { guia: [[a, q]], med: `semieje ${fl(d2(a, q))}` }; { const b = Math.abs(S.aLaRecta(a, P[1], q)); return { fin: true, perfil: b > 1e-6 ? S.elipse(a, P[1], b) : null, guia: [[a, P[1]]], med: `${fl(2 * d2(a, P[1]))} × ${fl(2 * b)}` }; }
    } return null; }
  function pintarGuia() { for (const c of [...GG.children]) if (!FIJOS.includes(c.name)) { GG.remove(c); c.geometry.dispose(); } if (!esDib(tool) || !cur) { despertar(); return; }
    const pl = cur.pl, W = p => S.aMundo(pl, p[0], p[1]), add = (pts, mat, cerrar) => { const l = new THREE.Line(lineaGeo(pts, cerrar), mat); l.renderOrder = 2001; GG.add(l); };
    /* cruz del cursor: los dos ejes del plano */
    const k = Math.max(2, visor.camera.position.distanceTo(V3(W(cur.p))) * .012); const mU = matEje(pl.u), mV = matEje(S.ejeV(pl)); add([W([cur.p[0] - k, cur.p[1]]), W([cur.p[0] + k, cur.p[1]])], mU); add([W([cur.p[0], cur.p[1] - k]), W([cur.p[0], cur.p[1] + k])], mV);
    if (cur.vert) { const s = k * .45; add([[-s, -s], [s, -s], [s, s], [-s, s]].map(d => W([cur.p[0] + d[0], cur.p[1] + d[1]])), linV, true); }
    if (dib) { const P = dib.pts, a = P[P.length - 1], mE = cur.eje === 'u' ? mU : cur.eje === 'v' ? mV : linG;
      if (tool === 'linea') { if (P.length > 1) add(P.map(W), linG); if (dib.arcoB) add([a, ...S.arco3(a, dib.arcoB, cur.p)].map(W), linG); else add([W(a), W(cur.p)], mE); }
      else if (tool === 'spline') { const Q = [...P, cur.p]; if (Q.length >= 3) add(S.spline(Q).map(W), linG, true); else add(Q.map(W), linG); }
      else { const f = forma(P, cur.p); if (f) { for (const g of f.guia || []) add(g.map(W), f.fin ? linG : mE); if (f.perfil) add(f.perfil.map(W), linG, true); if (f.circ && f.circ.r > 1e-6) add(S.circulo(f.circ.c, f.circ.r).map(W), linG, true); } } }
    despertar(); }
  /* la medida en curso, como texto */
  function medidaActual() { if (arr && arr.o.modo === 'escala') return `× ${(1 + arr.d).toFixed(2).replace('.', ',')}`; if (arr && arr.o.modo === 'plano') return arr.o.el.map((t, k) => `${t} ${fl(S.dot(arr.o.D, arr.o.ev[k]))}`).join(' · '); if (arr) return fl(Math.abs(arr.d)); if (!dib || !cur) return ''; const a = dib.pts[dib.pts.length - 1], b = cur.p;
    if (abierta(tool)) return dib.arcoB ? 'arco' : fl(d2(a, b)); const f = forma(dib.pts, b); return f ? f.med || '' : ''; }
  let ultE = null; function verMedida() { const t = tecleo || medidaActual(); const el = q('modMed'); if (document.activeElement !== el) el.value = tecleo || (t ? t.replace(/^r /, '') : '');
    if (!t || !ultE || !tool) { lbl.hidden = true; return; } const r = stage.getBoundingClientRect(); lbl.hidden = false; lbl.textContent = (arr && arr.o.mas ? '+ ' : '') + (arr && arr.o.eje != null ? EJE_L[arr.o.eje] + ' ' : '') + (tecleo ? tecleo + ' ↵' : t); lbl.classList.toggle('tecleo', !!tecleo); lbl.style.left = (ultE.clientX - r.left) + 'px'; lbl.style.top = (ultE.clientY - r.top) + 'px'; }
  function crearBoceto(d, perfil, circ) { const p = circ ? null : S.perfil(perfil); if (!circ && !p) { msg('Ese contorno no cierra o se cruza: no se puede usar.'); return false; }
    if (circ && circ.r < S.MIN) return false; let id; cambiar(s => { id = libre('BO', s.bocetos); s.bocetos[id] = { id, pl: d.pl, perfil: p, circ: circ || null, host: d.host || null, sobre: d.sobre || null }; });
    msg(`${id} listo. Con Estirar (P) le das volumen.`); return true; }
  function clicDibujo(e) { setRay(e);
    if (!dib) { const b = planoBajo(), c = puntoCursor(e, b.pl, null); if (!c) return; dib = { ...b, pts: [c.p] }; cur = { ...b, ...c }; tecleo = ''; pintarGuia(); verMedida(); return; }
    ajustarPlano(); const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (!c) return; cur = { pl: dib.pl, host: dib.host, sobre: dib.sobre, ...c }; ponerPunto(c.p); }
  function ponerPunto(p) { const P = dib.pts, a = P[P.length - 1]; tecleo = '';
    if (abierta(tool)) { if (P.length >= 3 && d2(p, P[0]) < 1e-6 && !dib.modoArco) { cerrarLinea(); return; } if (d2(p, a) < 1e-6) return;
      if (tool === 'linea' && dib.modoArco) { if (!dib.arcoB) dib.arcoB = p; else { P.push(...S.arco3(a, dib.arcoB, p)); dib.arcoB = null; dib.modoArco = false; msg('Arco puesto. A para otro.'); } } else P.push(p); }
    else { const f = forma(P, p); if (!f) return; if (!f.fin) { if (d2(p, a) < S.MIN) return; P.push(p); } else { if (f.circ === null || (!f.circ && !f.perfil)) { msg('Así no queda una forma: movete un poco más.'); return; } const d = dib; dib = null; crearBoceto(d, f.perfil, f.circ); } }
    pintarGuia(); verMedida(); }
  function cerrarLinea() { if (!dib || !abierta(tool)) return; if (dib.pts.length < 3) { msg('Hacen falta al menos tres puntos para cerrar.'); return; } const d = dib; dib = null; crearBoceto(d, tool === 'spline' ? S.spline(d.pts) : d.pts); pintarGuia(); verMedida(); }
  const dosNum = t => { const m = String(t).toLowerCase().split(/[x×;\s]+/).filter(Boolean).map(num); return m.length >= 2 && m.every(v => v != null) ? m : null; };
  /* rehace la última operación con otra medida: vuelve al estado de antes y la aplica de nuevo */
  function rehacer(u, fn) { E = JSON.parse(u.antes); hist.pop(); if (!fn()) { E = JSON.parse(u.despues); hist.push(u.antes); rearmar(); } }
  /* la medida escrita + Enter */
  function aplicarMedida() { const t = tecleo; tecleo = '';
    if (dib && cur) { const P = dib.pts, n = P.length, a = P[n - 1], b = cur.p, sg = v => v < 0 ? -1 : 1;
      if (tool === 'rect' || tool === 'rectc') { const m = dosNum(t), k = tool === 'rectc' ? .5 : 1; if (!m || m.some(v => v <= 0)) msg('Dos medidas: «120x60».'); else ponerPunto([a[0] + sg(b[0] - a[0]) * m[0] * k, a[1] + sg(b[1] - a[1]) * m[1] * k]); }
      else if ((tool === 'rect3' || tool === 'ranura' || tool === 'elipse') && n === 2) { const v = num(t); if (v == null || v <= 0) msg(tool === 'ranura' ? 'Escribí el ancho de la ranura.' : tool === 'elipse' ? 'Escribí el otro semieje.' : 'Escribí el ancho.'); else { const d = [P[1][0] - P[0][0], P[1][1] - P[0][1]], L = Math.hypot(d[0], d[1]) || 1, w = (tool === 'ranura' ? v / 2 : v) * sg(S.aLaRecta(P[0], P[1], b)); ponerPunto([P[1][0] - d[1] / L * w, P[1][1] + d[0] / L * w]); } }
      else if (tool === 'linea' && dib.modoArco) msg('El arco se marca con el mouse: primero dónde termina y después por dónde pasa.');
      else { const L = num(t), dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy); if (L == null || L <= 0) msg('Escribí una medida en cm.'); else if (h < 1e-6) msg('Mové el cursor para darle dirección.'); else ponerPunto([a[0] + dx / h * L, a[1] + dy / h * L]); }
    } else if (tool === 'escala') { const k = num(t); if (k == null || k <= 0) msg('Escribí el factor: 2 es el doble, 0,5 la mitad.'); else if (ultimo && ultimo.modo === 'escala') rehacer(ultimo, () => empujarYa(ultimo, k - 1)); else { const o = operacionEscala(); if (o) empujarYa(o, k - 1); else msg(nivelMv === 'solido' ? 'Primero tocá el sólido que querés escalar.' : 'Primero tocá la cara o el segmento.'); } }
    else if (tool === 'vaciar' && t) { const v = num(t); if (v == null || v <= 0) msg('Escribí el espesor de la pared en cm.'); else { setRadio(v); if (ultVac && E.solidos[ultVac] && S.vaciado(E.solidos[ultVac])) { const f = S.vaciado(E.solidos[ultVac]); aplicarVaciado(ultVac, f.vac.abre.map(x => f.id + '/' + x)); } } }
    else if ((tool === 'redondear' || tool === 'chaflan' || tool === 'paralelo' || tool === 'moldura') && t) { const v = num(t); if (v == null || v === 0 || (tool !== 'paralelo' && v < 0)) msg('Escribí la medida en cm.'); else if (selFil) editarFil(Math.abs(v)); else { setRadio(tool === 'paralelo' ? v : Math.abs(v)); if (ultEsq) { const u = ultEsq; rehacer(u, () => aplicarEsquina(u.o)); } } }
    else if ((tool === 'empujar' || tool === 'mover') && ultimo) { const u = ultimo, d = num(t);
      if (u.modo === 'plano') { const m = dosNum(t); if (!m) msg(`Dos medidas, ${u.el[0]} y ${u.el[1]}: «30x-15».`); else { const D = S.add(S.mul(u.ev[0], m[0]), S.mul(u.ev[1], m[1])); rehacer(u, () => empujarYa({ ...u, D }, Math.hypot(...D))); } }
      else if (d == null || d === 0) msg('Escribí la distancia en cm.'); else rehacer(u, () => empujarYa(u, Math.sign(u.d) * Math.abs(d) * (d < 0 ? -1 : 1))); }
    else if (t) msg(tool ? 'Primero marcá un punto.' : 'Elegí una herramienta.');
    verMedida(); }

  /* ---------- estirar, mover y booleanas ---------- */
  const EJES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], EJE_L = ['x', 'alto', 'y'], EJE_C = [0xd23b2a, 0x2f9e44, 0x1f6fd1];   /* colores del gizmo del motor: x rojo, alto verde, y de planta azul */
  /* qué hay bajo el cursor para estirar: un boceto o una cara de un sólido */
  function objetivo() { const b = tocarBoceto(), h = tocar(true); if (b && (!h || b.dist <= h.dist + .6)) return { tipo: 'bo', id: b.id, point: b.point, n: E.bocetos[b.id].pl.n }; if (h && h.tag) return { tipo: 'cara', id: h.id, tag: h.tag, point: h.point, n: h.n }; return null; }
  /* distancia en pantalla del mouse (mx, my) al tramo a–b, y el punto 3D del tramo más cercano al rayo */
  function cercaTramo(a, b, mx, my) { const A = pantalla(a), B = pantalla(b); if (A[2] > 1 || B[2] > 1) return null; const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy; let t = L2 > 1e-9 ? ((mx - A[0]) * dx + (my - A[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    const dist = Math.hypot(A[0] + dx * t - mx, A[1] + dy * t - my);
    /* el punto del tramo más cercano al rayo, en 3D (la t de pantalla no es la del espacio) */
    const p1 = V3(a), u = V3(b).sub(p1), w = p1.clone().sub(ray.ray.origin), D = ray.ray.direction, uu = u.dot(u), ud = u.dot(D), uw = u.dot(w), dw = D.dot(w), den = uu - ud * ud; let s3 = den > 1e-9 ? (ud * dw - uw) / den : t; s3 = Math.max(0, Math.min(1, s3));
    return { dist, p: p1.addScaledVector(u, s3).toArray() }; }
  /* ---- Mover (Maxi 13/12/2026): primero se elige el sólido (o el boceto) con un clic y aparece el gizmo del motor, la tríada: una flecha
     por eje (x roja, alto verde, y de planta azul) y un cuadradito amarillo por plano para mover en dos ejes a la vez. Arrastrando el
     cuerpo del elegido se mueve sobre el piso, agarrado del punto que se tocó (pegado a su vértice o arista más cercana, para llevarlo
     esquina con esquina). Se mueve entero: caras y segmentos, por ahora no (moverSegmento queda en solidos.js, sin botón). */
  let selMv = null;   /* { tipo: 'mvsol' | 'mvbo', id } */
  const GZ = triada(THREE, { tag: 'mgz', orden: 2003, alto: true, giro: false, planos: true }); visor.scene.add(GZ.G);
  const GZ_EJE = { x: 0, z: 1, y: 2 }, GZ_PLANO = { f: [1, 0, 2], fxz: [2, 0, 1], fyz: [0, 2, 1] };   /* plano: [eje normal, e1, e2] */
  const existe = o => !!o && !!(o.tipo === 'mvsol' ? E.solidos[o.id] : E.bocetos[o.id]);
  function centroGizmo() { if (!existe(selMv)) return null; if (selMv.tipo === 'mvsol') { const m = S.medidas(armado(E.solidos[selMv.id])); return m ? [(m.lo[0] + m.hi[0]) / 2, m.lo[1], (m.lo[2] + m.hi[2]) / 2] : null; }
    const b = E.bocetos[selMv.id], p = S.perfilDe(b).map(x => S.aMundo(b.pl, x[0], x[1])); return p.reduce((c, q) => S.add(c, S.mul(q, 1 / p.length)), [0, 0, 0]); }
  function ponerGizmo(D) { const c = tool === 'mover' && nivelMv === 'solido' && !P.hidden ? centroGizmo() : null; GZ.G.visible = !!c; if (c) GZ.escalar(visor.camera, V3(D ? S.add(c, D) : c), dom.clientHeight || 600); despertar(); }
  function elegirMv(o) { selMv = o && existe(o) ? { tipo: o.tipo, id: o.id } : null; pintarContorno(selMv && selMv.tipo === 'mvsol' ? selMv.id : null, true); pintarResalte(selMv && selMv.tipo === 'mvbo' ? { tipo: 'bo', id: selMv.id } : null); ponerGizmo(); hintMv(); }
  function hintMv() { if (tool === 'escala') { q('modEje').textContent = nivelMv === 'solido' ? (selMv ? `Elegido: ${selMv.id}. Escribí el factor y Enter, o arrastrá el cuerpo.` : 'Tocá un sólido para elegirlo.') : (selEsc ? `Elegid${nivelMv === 'cara' ? 'a la cara' : 'o el segmento'} de ${selEsc.id}. Escribí el factor y Enter, o arrastral${nivelMv === 'cara' ? 'a' : 'o'}.` : `Tocá ${nivelMv === 'cara' ? 'una cara' : 'un segmento'}, o arrastral${nivelMv === 'cara' ? 'a' : 'o'} directamente.`); return; } if (tool !== 'mover') return; const n = '';
    q('modEje').textContent = n + (nivelMv !== 'solido' ? (nivelMv === 'cara' ? 'Arrastrá una cara: va a lo largo de su normal.' : 'Arrastralo: se mueve dentro del plano de su perfil.') : selMv ? `Elegido: ${selMv.id}. Flecha: un eje · cuadradito: dos ejes · el cuerpo: sobre el piso.` : 'Tocá un sólido para elegirlo.'); }
  visor.controls.addEventListener('change', () => { if (GZ.G.visible && !arr) ponerGizmo(); });
  function despuesDeRearmar() { if (tool === 'escala' && selEsc) { if (!(selEsc.tipo === 'escsegbo' ? E.bocetos : E.solidos)[selEsc.id]) selEsc = null; pintarResalte(selEsc && selEsc.tipo === 'esccara' ? { tipo: 'cara', id: selEsc.id, tag: selEsc.tag } : null); pintarSeg(null); } if (tool !== 'mover' && tool !== 'escala') return; if (!existe(selMv)) selMv = null; elegirMv(selMv); }
  /* el objeto (entero) que está bajo el cursor */
  function objetoBajo() { const b = tocarBoceto(), h = tocar(true); if (b && (!h || b.dist <= h.dist + .6)) return { tipo: 'mvbo', id: b.id, point: b.point }; if (h) return { tipo: 'mvsol', id: h.id, point: h.point }; return null; }
  /* la parte del gizmo que está bajo el cursor: 'x', 'y', 'z', 'f', 'fxz', 'fyz' */
  function tocarGizmo() { if (!GZ.G.visible) return null; const ms = []; GZ.G.traverse(o => { if (o.isMesh && o.userData.mgz) ms.push(o); }); const h = ray.intersectObjects(ms, false)[0]; return h ? h.object.userData.mgz : null; }
  /* el punto de agarre: el vértice o la arista del propio objeto que esté cerca del cursor */
  function agarre(e, o) { const r = dom.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, V = [], T = [];
    if (o.tipo === 'mvbo') { const b = E.bocetos[o.id], p = S.perfilDe(b).map(x => S.aMundo(b.pl, x[0], x[1])); p.forEach((a, i) => { V.push(a); T.push([a, p[(i + 1) % p.length]]); }); } else for (const [a, c] of S.aristasDe(armado(E.solidos[o.id]))) { V.push(a, c); T.push([a, c]); }
    let dm = 10, P3 = null; for (const v of V) { const s = pantalla(v); if (s[2] > 1) continue; const d = Math.hypot(s[0] - mx, s[1] - my); if (d < dm) { dm = d; P3 = v; } }
    if (!P3) { dm = 7; for (const [p, q] of T) { const c = cercaTramo(p, q, mx, my); if (c && c.dist < dm) { dm = c.dist; P3 = c.p; } } } return P3; }
  /* arma la operación de mover según de dónde se agarró: una flecha (un eje), un cuadradito (un plano) o el cuerpo (el piso) */
  function operacionMover(e) { if (!existe(selMv)) return null; const k = tocarGizmo(), c = centroGizmo();
    if (k && GZ_EJE[k] != null) return { ...selMv, modo: 'eje', point: c, n: EJES[GZ_EJE[k]], eje: GZ_EJE[k] };
    if (k && GZ_PLANO[k]) { const [n, e1, e2] = GZ_PLANO[k]; return { ...selMv, modo: 'plano', point: c, pn: EJES[n], ev: [EJES[e1], EJES[e2]], el: [EJE_L[e1], EJE_L[e2]], D: [0, 0, 0] }; }
    const o = objetoBajo(); if (!o || o.id !== selMv.id) return null; const g = agarre(e, o); return { ...selMv, modo: 'plano', point: g || o.point, agarre: !!g, pn: EJES[1], ev: [EJES[0], EJES[2]], el: [EJE_L[0], EJE_L[2]], D: [0, 0, 0] }; }
  /* Qué se mueve (Maxi 13/12/2026: Tab cicla): el sólido entero (con el gizmo), una cara (a lo largo de su normal, como Estirar), un segmento
     del perfil o un vértice (dentro del plano de su perfil: fuera de él dejaría de ser un prisma). */
  const NIVELES = ['solido', 'cara', 'segmento', 'vertice'], NIVEL_N = { solido: 'sólido entero', cara: 'cara', segmento: 'segmento', vertice: 'vértice' }; let nivelMv = 'solido';
  function setNivel(n) { if (tool === 'escala' && n === 'vertice') n = 'solido'; nivelMv = n; selEsc = null; elegirMv(null); pintarSeg(null); pintarResalte(null); marcarEnganche(null); pintarNivel(); hintMv(); }
  function pintarNivel() { const el = q('modNivel'), ver = tool === 'mover' || tool === 'escala'; el.hidden = !ver; q('modMoldF').hidden = tool !== 'moldura'; if (!ver) return; if (tool === 'escala' && nivelMv === 'vertice') nivelMv = 'solido'; el.querySelectorAll('[data-nivel]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.nivel === nivelMv); b.disabled = tool === 'escala' && b.dataset.nivel === 'vertice'; }); }
  function segmentoBajo(e) { const r = dom.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, quiero = nivelMv === 'vertice' ? 'vert' : 'lado'; let mejor = null, dm = 9;
    for (const so of Object.values(E.solidos)) { const p = parte(so.id); if (p && p.grp.visible === false) continue; for (const g of S.segmentos(so)) { if (g.tipo !== quiero) continue; const c = cercaTramo(g.a, g.b, mx, my); if (c && c.dist < dm) { dm = c.dist; const f = so.feats.find(x => x.id === g.fid); mejor = { tipo: 'segsol', id: so.id, seg: g, point: c.p, pl: f.pl }; } } }
    if (quiero === 'lado') for (const b of Object.values(E.bocetos)) for (const g of S.segmentosBoceto(b)) { const c = cercaTramo(g.a, g.b, mx, my); if (c && c.dist < dm) { dm = c.dist; mejor = { tipo: 'segbo', id: b.id, seg: g, point: c.p, pl: b.pl }; } }
    if (!mejor) return null; const { pl, ...o } = mejor; return { ...o, modo: 'plano', pn: pl.n, ev: [pl.u, S.ejeV(pl)], el: ['a', 'b'], D: [0, 0, 0] }; }
  function operacionNivel(e) { if (nivelMv === 'solido') return operacionMover(e); if (nivelMv === 'cara') { const o = objetivo(); return o && o.tipo === 'cara' ? { ...o, modo: 'eje' } : null; } return segmentoBajo(e); }
  /* escalar: parejo, alrededor del centro de la base de lo elegido */
  function operacionEscala() { if (nivelMv !== 'solido') return selEsc ? { ...selEsc } : null; return existe(selMv) ? { tipo: selMv.tipo === 'mvsol' ? 'escsol' : 'escbo', id: selMv.id, modo: 'escala', point: centroGizmo() } : null; }
  /* la cara o el segmento que está bajo el cursor, listo para escalar alrededor de su centro */
  function objetivoEscala(e) { const medio = P3s => P3s.reduce((c, x) => S.add(c, S.mul(x, 1 / P3s.length)), [0, 0, 0]);
    if (nivelMv === 'cara') { const o = objetivo(); if (!o || o.tipo !== 'cara') return null; const c = S.cara(E.solidos[o.id], o.tag); return { tipo: 'esccara', id: o.id, tag: o.tag, modo: 'escala', point: c && c.contorno ? medio(c.contorno) : o.point, q0: o.point }; }
    const g = segmentoBajo(e); if (!g || g.seg.tipo !== 'lado') return null; return { tipo: g.tipo === 'segbo' ? 'escsegbo' : 'escseg', id: g.id, seg: g.seg, modo: 'escala', point: medio([g.seg.a, g.seg.b]), q0: g.point }; }
  function elegirEsc(o) { selEsc = o; pintarResalte(o && o.tipo === 'esccara' ? { tipo: 'cara', id: o.id, tag: o.tag } : null); pintarSeg(o && o.seg ? o : null); hintMv(); }
  /* ---- redondear, achaflanar y paralelo: un clic sobre la esquina de un boceto, la arista de un sólido o un boceto entero ---- */
  let ultEsq = null, moldTipo = 'bisel', moldBo = null, selEsc = null;   /* selEsc: la cara o el segmento elegido para escalar */
  function setRadio(v) { radio = v; LS.set(pref + '-radio', radio); const el = q('modRadio'); if (el && document.activeElement !== el) el.value = String(radio).replace('.', ','); }
  function objetivoEsquina(e) { const r = dom.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (tool === 'paralelo') { const b = tocarBoceto(); return b ? { tipo: 'par', id: b.id } : null; }
    if (tool === 'moldura') { const b = tocarBoceto(); let mj = null, dj = 9; const arm = Object.values(E.solidos).filter(so => { const p = parte(so.id); return !(p && p.grp.visible === false); }).map(so => ({ id: so.id, ps: armado(so) }));
      for (const A of arm) for (const [a, c] of S.aristasDe(A.ps)) { const k = cercaTramo(a, c, mx, my); if (!k || k.dist >= dj) continue; const j = S.junta(A.ps, a, c, arm.filter(x => x.id !== A.id).map(x => x.ps)); if (j) { dj = k.dist; mj = { tipo: 'mold', id: A.id, seg: { a, b: c }, j }; } }
      return mj || (b ? { tipo: 'sec', id: b.id } : null); }
    let mejor = null, dm = 12; for (const b of Object.values(E.bocetos)) { if (b.circ) continue; b.perfil.forEach((p, i) => { const P3 = S.aMundo(b.pl, p[0], p[1]), sp = pantalla(P3); if (sp[2] > 1) return; const d = Math.hypot(sp[0] - mx, sp[1] - my); if (d < dm) { dm = d; mejor = { tipo: 'vbo', id: b.id, i, p3: P3 }; } }); }
    if (mejor) return mejor; dm = 8; for (const so of Object.values(E.solidos)) { const p = parte(so.id); if (p && p.grp.visible === false) continue; for (const [a, b] of S.aristasDe(armado(so))) { const c = cercaTramo(a, b, mx, my); if (c && c.dist < dm) { dm = c.dist; mejor = { tipo: 'ari', id: so.id, seg: { a, b } }; } } }
    return mejor; }
  function aplicarEsquina(o) { const ch = tool === 'chaflan', antes = JSON.stringify(E); let ok = false;
    if (o.tipo === 'par') { const b = E.bocetos[o.id]; if (b.circ) { if (b.circ.r + radio < S.MIN) { msg('No queda círculo.'); return false; } cambiar(s => { const id = libre('BO', s.bocetos); s.bocetos[id] = { ...S.copiar(b), id, circ: { c: b.circ.c, r: b.circ.r + radio } }; }); ok = true; } else { const p = S.paralelo2(b.perfil, radio); if (!p) { msg('A esa distancia el contorno se cruza.'); return false; } cambiar(s => { const id = libre('BO', s.bocetos); s.bocetos[id] = { ...S.copiar(b), id, perfil: p }; }); ok = true; } }
    else if (o.tipo === 'vbo') { const p = S.esquina2(E.bocetos[o.id].perfil, o.i, radio, ch); if (!p) { msg((ch ? 'Ese chaflán' : 'Ese radio') + ' no entra en esa esquina.'); return false; } cambiar(s => { s.bocetos[o.id].perfil = p; }); ok = true; }
    else if (o.tipo === 'ari') { if (OCC.estado().estado === 'cargando') { msg('El núcleo OpenCascade está cargando (unos segundos la primera vez). Probá de nuevo enseguida.'); return false; }
      /* con el segundo núcleo, el redondeo resuelve esquinas y rincones; sin él (dentro de la página de housemaker), el propio: arista por arista */
      const r = S.hayNucleo() ? S.redondearN(E.solidos[o.id], o.seg.a, o.seg.b, radio, ch) : S.filete(E.solidos[o.id], o.seg.a, o.seg.b, radio, ch); if (r.err) { msg(r.err); return false; } cambiar(s => { s.solidos[o.id] = r.sol; }); ok = true; }
    if (o.tipo === 'mold') { const sec = moldTipo === 'boceto' ? (E.bocetos[moldBo] ? S.perfilDe(E.bocetos[moldBo]) : null) : null; if (moldTipo === 'boceto' && !sec) { msg('Primero tocá el boceto que va a ser la sección.'); return false; } let id; const r0 = S.moldura(o.seg.a, o.seg.b, o.j, moldTipo, radio, sec, 'X'); if (r0.err) { msg(r0.err); return false; } cambiar(s => { id = libre('SO', s.solidos); const r = S.moldura(o.seg.a, o.seg.b, o.j, moldTipo, radio, sec, id); s.solidos[id] = r.sol; }); ultEsq = { o, antes, despues: JSON.stringify(E) }; msg(`${S.MOLDURAS[moldTipo]}: ${id}, un sólido aparte.${moldTipo === 'boceto' ? '' : ' Otro número + Enter cambia el tamaño.'}`); return true; }
    if (ok) { ultEsq = { o, antes, despues: JSON.stringify(E) }; msg(`${tool === 'paralelo' ? 'Paralelo a' : ch ? 'Chaflán de' : 'Radio'} ${fl(radio)} cm. Otro número + Enter lo cambia.`); } return ok; }
  function hintMold() { if (tool === 'moldura') q('modEje').textContent = moldTipo === 'boceto' ? (E.bocetos[moldBo] ? `Sección: el boceto ${moldBo} (su esquina de abajo a la izquierda va al rincón).` : 'Tocá el boceto que va a ser la sección.') : `Sección: ${S.MOLDURAS[moldTipo].toLowerCase()} de ${fl(radio)} cm.`; }
  /* lo ya hecho que está bajo el cursor: un redondeo o chaflán del sólido, o una moldura. Se elige con un clic para cambiarle la medida o sacarlo */
  let selFil = null;
  function hechoBajo() { const h = tocar(true); if (!h || !h.tag) return null; const sol = E.solidos[h.id]; if (tool === 'moldura') return sol.feats[0] && sol.feats[0].mold && typeof sol.feats[0].mold === 'object' ? { tipo: 'emold', id: h.id } : null;
    if (tool !== 'redondear' && tool !== 'chaflan') return null;
    if (/\|o\|/.test(h.tag) && S.redondeos(sol)) { /* una cara hecha por el núcleo: el redondeo cuya arista original queda más cerca del punto tocado */
      const Q = h.point.toArray ? h.point.toArray() : h.point; let mi = null, dm = 1e9; for (const x of S.aristasRed(sol)) for (const [a, b] of x.segs) { const u = S.sub(b, a), L2 = S.dot(u, u) || 1, t = Math.max(0, Math.min(1, S.dot(S.sub(Q, a), u) / L2)), d = Math.hypot(...S.sub(Q, S.add(a, S.mul(u, t)))); if (d < dm) { dm = d; mi = x; } }
      if (mi && dm < 3 * mi.r + 1) return { tipo: 'ered', id: h.id, i: mi.i, tag: h.tag }; }
    const c = S.cara(sol, h.tag); return c && c.f.fil && c.cont === sol ? { tipo: 'efil', id: h.id, fid: c.f.id, tag: h.tag } : null; }
  function elegirFil(o) { selFil = o; ultEsq = null; if (!o) { pintarResalte(null); pintarContorno(null, true); hintFil(); return; }
    if (o.tipo === 'ered') { setRadio(S.redondeos(E.solidos[o.id]).f.red.lista[o.i].r); pintarResalte({ tipo: 'cara', id: o.id, tag: o.tag }); }
    else if (o.tipo === 'efil') { const f = E.solidos[o.id].feats.find(x => x.id === o.fid); setRadio(f.fil.r); pintarResalte({ tipo: 'cara', id: o.id, tag: o.tag }); } else { const m = E.solidos[o.id].feats[0].mold; if (m.tipo !== 'boceto') setRadio(m.d); moldTipo = m.tipo; q('modMold').value = m.tipo; pintarContorno(o.id, true); } hintFil(); }
  function hintFil() { const el = q('modEje'); if (!selFil) { if (tool === 'moldura') hintMold(); else if (tool === 'redondear' || tool === 'chaflan') el.textContent = 'Para cambiar uno ya hecho, tocalo.'; return; }
    el.textContent = selFil.tipo === 'ered' ? `Elegido un ${S.redondeos(E.solidos[selFil.id]).f.red.lista[selFil.i].ch ? 'chaflán' : 'redondeo'} de ${selFil.id}, de ${fl(radio)} cm. Otro número + Enter lo cambia; el botón Redondear o Chaflán lo convierte; Supr lo saca.` : selFil.tipo === 'efil' ? `Elegido un ${E.solidos[selFil.id].feats.find(x => x.id === selFil.fid).fil.chaflan ? 'chaflán' : 'redondeo'} de ${selFil.id}, de ${fl(radio)} cm. Otro número + Enter lo cambia; el botón Redondear o Chaflán lo convierte; Supr lo saca.` : `Elegida la moldura ${selFil.id}. Otro número + Enter cambia el tamaño; la lista «Sección» cambia la forma; Supr la borra.`; }
  function editarFil(r, chaflan, tipoMold) { const o = selFil; if (!o) return false; let res;
    if (o.tipo === 'ered') res = S.editarRed(E.solidos[o.id], o.i, r, chaflan); else if (o.tipo === 'efil') res = S.editarFilete(E.solidos[o.id], o.fid, r, chaflan); else { const t = tipoMold || E.solidos[o.id].feats[0].mold.tipo; res = S.remoldurar(E.solidos[o.id], r, t, t === 'boceto' && E.bocetos[moldBo] ? S.perfilDe(E.bocetos[moldBo]) : null); }
    if (res.err) { msg(res.err); return false; } cambiar(s => { s.solidos[o.id] = res.sol; }); setRadio(r); selFil = o; if (o.tipo === 'ered') pintarResalte(null); else if (o.tipo === 'efil') pintarResalte({ tipo: 'cara', id: o.id, tag: o.tag }); else pintarContorno(o.id, true); hintFil(); return true; }
  function borrarFil() { const o = selFil; if (!o) return; selFil = null; if (o.tipo === 'emold') borrarSolido(o.id); else { const r = o.tipo === 'ered' ? S.quitarRed(E.solidos[o.id], o.i) : S.quitarFeat(E.solidos[o.id], o.fid); if (r.err) { msg(r.err); return; } cambiar(s => { s.solidos[o.id] = r.sol; }); msg('Sacado. ↶ lo trae de vuelta.'); } pintarResalte(null); pintarContorno(null, true); hintFil(); }
  function clicEsquina(e) { setRay(e); { const h = hechoBajo(); if (h) { elegirFil(h); return; } if (selFil) elegirFil(null); } const o = objetivoEsquina(e); if (!o) { msg(tool === 'moldura' ? 'Tocá la arista donde un sólido apoya contra otro (o un rincón).' : tool === 'paralelo' ? 'Tocá un boceto.' : 'Tocá la esquina de un boceto o la arista de un sólido.'); return; }
    if (o.tipo === 'sec') { moldBo = o.id; moldTipo = 'boceto'; q('modMold').value = 'boceto'; hintMold(); msg(`${o.id} es la sección. Ahora tocá la arista del encuentro.`); return; } ultEsq = null; aplicarEsquina(o); pintarSeg(null); marcarEnganche(null); }
  /* aplica la operación o con distancia d sobre el estado actual: devuelve lo que cambia, { solidos, bocetos, borraBo }, o { err } */
  function calcular(o, d) {
    if (o.tipo === 'bo') { const b = E.bocetos[o.id], host = b.host && b.sobre ? E.solidos[b.host] : null, r = S.extruir(b, d, host, host ? null : libre('SO', E.solidos)); return r.err ? r : { solidos: { [r.sol.id]: r.sol }, borraBo: [o.id] }; }
    if (o.tipo === 'cara') { const sol = E.solidos[o.id]; let r; if (o.mas) { const b = S.seccionDeCara(sol, o.tag, o.n); if (!b) return { err: 'El modo + no anda sobre caras curvas.' }; r = S.extruir(b, d, sol); } else r = S.empujar(sol, o.tag, o.n, d); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    const D = o.modo === 'plano' ? o.D : o.modo === 'escala' ? [0, 0, 0] : S.mul(o.n, d);
    if (o.tipo === 'mvsol') { const bs = {}; for (const b of Object.values(E.bocetos)) if (b.host === o.id) { const m = S.copiar(b); m.pl.o = S.add(m.pl.o, D); bs[b.id] = m; } return { solidos: { [o.id]: S.mover(E.solidos[o.id], D) }, bocetos: bs }; }
    if (o.tipo === 'mvbo') return { bocetos: { [o.id]: S.moverBoceto(E.bocetos[o.id], D) } };
    const dl = Math.hypot(D[0], D[1], D[2]), dir = dl > 1e-9 ? S.mul(D, 1 / dl) : [1, 0, 0];
    if (o.tipo === 'segsol') { const r = S.moverSegmento(E.solidos[o.id], o.seg, dir, dl); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    if (o.tipo === 'segbo') { const r = S.moverSegmentoBoceto(E.bocetos[o.id], o.seg, dir, dl); return r.err ? r : { bocetos: { [o.id]: r.bo } }; }
    if (o.tipo === 'escsol') { const r = S.escalar(E.solidos[o.id], o.point, 1 + d); if (r.err) return r; const bs = {}; for (const b of Object.values(E.bocetos)) if (b.host === o.id) bs[b.id] = S.escalarBoceto(b, o.point, 1 + d); return { solidos: { [o.id]: r.sol }, bocetos: bs }; }
    if (o.tipo === 'esccara') { const r = S.escalarCara(E.solidos[o.id], o.tag, 1 + d); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    if (o.tipo === 'escseg') { const r = S.escalarSegmento(E.solidos[o.id], o.seg, 1 + d); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    if (o.tipo === 'escsegbo') { const r = S.escalarSegmentoBoceto(E.bocetos[o.id], o.seg, 1 + d); return r.err ? r : { bocetos: { [o.id]: r.bo } }; }
    if (o.tipo === 'escbo') return { bocetos: { [o.id]: S.escalarBoceto(E.bocetos[o.id], o.point, 1 + d) } };
    return { err: 'No sé qué mover.' }; }
  function aplicar(s, r) { Object.assign(s.solidos, r.solidos || {}); Object.assign(s.bocetos, r.bocetos || {}); for (const id of r.borraBo || []) delete s.bocetos[id]; }
  function empujarYa(o, d) { const r = calcular(o, d); if (r.err) { msg(r.err); return false; } const antes = JSON.stringify(E); cambiar(s => aplicar(s, r)); ultimo = { ...o, d, antes, despues: JSON.stringify(E) }; return true; }
  const parte = id => visor.parts.find(x => x.id === id);
  /* vista previa de lo que cambia; lo original se esconde mientras tanto */
  function previa(r, a) { const entero = a.o.tipo === 'mvsol' || a.o.tipo === 'mvbo'; if (!(entero && r && !r.err && a.gm)) { vaciar(GP); GP.position.set(0, 0, 0); a.gm = false; } const ver = !r || !!r.err; for (const id of a.ocultaS) { const p = parte(id); if (p) p.grp.visible = ver || !(r.solidos && r.solidos[id]); } for (const c of GB.children) if (a.ocultaB.includes(c.userData.bo)) c.visible = ver || !((r.bocetos && r.bocetos[c.userData.bo]) || (r.borraBo || []).includes(c.userData.bo));
    if (ver) return;
    /* mover entero: la malla se arma una sola vez con lo que hay y después sólo se traslada (rehacer las booleanas en cada cuadro es lento) */
    if (entero) { if (!a.gm) { a.gm = true; for (const id of Object.keys(r.solidos || {})) { const { geo, bordes } = S.geometria(THREE, armado(E.solidos[id])); GP.add(new THREE.Mesh(geo, matPrev)); GP.add(new THREE.LineSegments(bordes, linPrev)); } for (const id of Object.keys(r.bocetos || {})) { const b = E.bocetos[id], p = S.perfilDe(b); GP.add(new THREE.Mesh(relleno(b.pl, p), matBoH)); GP.add(new THREE.Line(lineaGeo(p.map(x => S.aMundo(b.pl, x[0], x[1])), true), linBo)); } } const D = a.o.modo === 'plano' ? a.o.D : S.mul(a.o.n, a.d); GP.position.set(D[0], D[1], D[2]); ponerGizmo(D); return; }
    for (const sol of Object.values(r.solidos || {})) { const { geo, bordes } = S.geometria(THREE, S.armar(sol)); GP.add(new THREE.Mesh(geo, matPrev)); GP.add(new THREE.LineSegments(bordes, linPrev)); }
    for (const b of Object.values(r.bocetos || {})) { const p = S.perfilDe(b); GP.add(new THREE.Mesh(relleno(b.pl, p), matBoH)); GP.add(new THREE.Line(lineaGeo(p.map(x => S.aMundo(b.pl, x[0], x[1])), true), linBo)); } }
  /* el eje del arrastre, dibujado: una recta larga por el punto agarrado, con el color del eje del mundo */
  function pintarEje(o) { for (const n of ['eje', 'enganche']) { const v = GG.getObjectByName(n); if (v) { GG.remove(v); v.geometry.dispose(); } } if (!o || o.eje == null) { despertar(); return; }
    const k = 3000, l = new THREE.Line(lineaGeo([S.add(o.point, S.mul(o.n, -k)), S.add(o.point, S.mul(o.n, k))]), new THREE.LineBasicMaterial({ color: EJE_C[o.eje], depthTest: false, transparent: true })); l.name = 'eje'; l.renderOrder = 2001; GG.add(l); despertar(); }
  function marcarEnganche(P3) { const v = GG.getObjectByName('enganche'); if (v) { GG.remove(v); v.geometry.dispose(); } if (!P3) return; const k = Math.max(1.2, visor.camera.position.distanceTo(V3(P3)) * .006), pts = []; for (const d of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) pts.push(S.add(P3, S.mul(d, -k)), S.add(P3, S.mul(d, k)));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc21fb0, depthTest: false, transparent: true })); l.name = 'enganche'; l.renderOrder = 2002; GG.add(l); }
  /* Enganche al estirar o mover, como en SketchUp (Maxi 13/12): si el cursor se apoya en un vértice o en una arista de cualquier cosa,
     ese punto define hasta dónde llega: la distancia es su proyección sobre el eje del arrastre. Los candidatos se juntan al agarrar. */
  function candidatos(o) { const V = [], T = [], mueve = o && /^(mvsol|segsol)$/.test(o.tipo) ? o.id : null; for (const so of Object.values(E.solidos)) { const p = parte(so.id); if ((p && p.grp.visible === false) || so.id === mueve) continue; for (const [a, b] of S.aristasDe(armado(so))) { T.push([a, b]); V.push(a, b); } }
    for (const b of Object.values(E.bocetos)) { if (o && /bo$/.test(o.tipo) && b.id === o.id) continue; const p = S.perfilDe(b).map(x => S.aMundo(b.pl, x[0], x[1])); p.forEach((a, i) => { V.push(a); T.push([a, p[(i + 1) % p.length]]); }); } return { V, T }; }
  function enganche(e, a) { const r = dom.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let P3 = null, dm = 10;
    /* sólo lo que se ve (nada tapado por un sólido) y que no esté en el plano del que se partió (ahí la distancia sería cero) */
    const h = tocar(true), hp = ray.intersectObjects(GP.children.filter(c => c.isMesh), false)[0], tope = Math.min(h ? h.dist : Infinity, hp ? hp.distance : Infinity) + 1, O = ray.ray.origin, plano = a.o.modo === 'plano', sirve = v => O.distanceTo(V3(v)) <= tope && (plano ? Math.hypot(...S.sub(v, a.o.point)) >= S.MIN : Math.abs(S.dot(S.sub(v, a.o.point), a.o.n)) >= S.MIN);
    for (const v of a.cand.V) { const s = pantalla(v); if (s[2] > 1) continue; const d = Math.hypot(s[0] - mx, s[1] - my); if (d < dm && sirve(v)) { dm = d; P3 = v; } }
    /* una arista paralela al eje del arrastre no dice hasta dónde llegar: de esas sólo valen las puntas */
    if (!P3) { dm = 7; for (const [p, q] of a.cand.T) { const u = S.norm(S.sub(q, p)); if (!plano && Math.abs(S.dot(u, a.o.n)) > .999) continue; const c = cercaTramo(p, q, mx, my); if (c && c.dist < dm && sirve(c.p)) { dm = c.dist; P3 = c.p; } } }
    return P3; }
  function iniciarArrastre(e, o) { arr = { o, d: 0, d0: null, ctl: visor.controls.enabled, cand: candidatos(o), ocultaS: [], ocultaB: [] }; const b = o.tipo === 'bo' ? E.bocetos[o.id] : null;
    if (['cara', 'mvsol', 'segsol', 'escsol', 'esccara', 'escseg'].includes(o.tipo)) arr.ocultaS.push(o.id); if (b && b.host && b.sobre) arr.ocultaS.push(b.host); if (['mvbo', 'segbo', 'escbo', 'escsegbo'].includes(o.tipo)) arr.ocultaB.push(o.id); if (o.tipo === 'mvsol' || o.tipo === 'escsol') for (const x of Object.values(E.bocetos)) if (x.host === o.id) arr.ocultaB.push(x.id);
    visor.controls.enabled = false; tecleo = ''; ultimo = null; pintarResalte(null); pintarSeg(null); pintarEje(o.modo === 'eje' || !o.modo ? o : null); try { dom.setPointerCapture(e.pointerId); } catch (_) {} moverArrastre(e); }
  function soltarArrastre(confirmar) { if (!arr) return; const a = arr; arr = null; visor.controls.enabled = a.ctl; previa(null, a); pintarEje(null); marcarEnganche(null); ponerGizmo();
    if (confirmar && Math.abs(a.d) >= minimo(a.o)) { if (!empujarYa(a.o, a.d)) despertar(); } else despertar(); verMedida(); }
  const minimo = o => o.modo === 'escala' ? .005 : S.MIN;
  function moverArrastre(e) { if (!arr) return; setRay(e); const a = arr, o = a.o; let d;
    if (o.modo === 'escala') { /* la distancia del cursor al centro, comparada con la de cuando se agarró */
      const n = visor.camera.getWorldDirection(new THREE.Vector3()), den = ray.ray.direction.dot(n); if (Math.abs(den) < 1e-4) return; const t = V3(o.q0).sub(ray.ray.origin).dot(n) / den, Q = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t), c = V3(o.point), r0 = Math.max(5, V3(o.q0).distanceTo(c));
      d = Math.round(Math.max(.05, Q.distanceTo(c) / r0) * 100) / 100 - 1; if (a.d0 === null) { a.d0 = 0; d = 0; } if (d === a.d) { despertar(); return; } }
    else if (o.modo === 'plano') { /* dos ejes a la vez: el punto del rayo sobre el plano que pasa por el punto de agarre */
      const n = V3(o.pn), den = ray.ray.direction.dot(n); if (Math.abs(den) < 1e-4) return; const t = V3(o.point).sub(ray.ray.origin).dot(n) / den; if (t < 0) return; const Q = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t).toArray();
      if (a.d0 === null) { a.d0 = Q; return; } let D; const P3 = o.agarre ? enganche(e, a) : null;
      if (P3) { D = S.sub(P3, o.point); D = S.sub(D, S.mul(o.pn, S.dot(D, o.pn))); } /* el punto de agarre va al vértice o la arista en que se apoya el cursor (sin salirse del plano) */
      else { const w = S.sub(Q, a.d0); D = S.add(S.mul(o.ev[0], red(S.dot(w, o.ev[0]))), S.mul(o.ev[1], red(S.dot(w, o.ev[1])))); }
      marcarEnganche(P3 || null); d = Math.hypot(D[0], D[1], D[2]); if (a.d === d && S.dot(D, o.D) === d * d) { despertar(); return; } o.D = D; }
    else { const P3 = a.d0 === null ? null : enganche(e, a);
      if (P3 && /^mv/.test(o.tipo)) { /* mover por un eje: el objeto queda apoyado contra el punto, del lado que esté más cerca de donde va el mouse */
        const m = o.tipo === 'mvsol' ? S.medidas(armado(E.solidos[o.id])) : null, t = S.dot(P3, o.n), cands = m ? [t - S.dot(m.lo, o.n), t - S.dot(m.hi, o.n)] : [t - S.dot(o.point, o.n)], libre = ejeLibre(a); d = cands.sort((x, y) => Math.abs(x - libre) - Math.abs(y - libre))[0]; }
      else if (P3) d = S.dot(S.sub(P3, o.point), o.n);   /* estirar: el punto manda, sin redondear */
      else { d = ejeLibre(a); if (d === null) return; d = red(d); }
      marcarEnganche(P3 && Math.abs(d) >= S.MIN ? P3 : null); if (d === a.d) { despertar(); return; } }
    a.d = d; const r = Math.abs(d) >= minimo(o) ? calcular(o, d) : null; if (r && r.err) { msg(r.err); return; } previa(r, a); if (!r) ponerGizmo(); despertar(); verMedida(); }
  /* cuánto se movió el mouse a lo largo del eje del arrastre (el punto del eje más cercano al rayo); la primera vez fija el cero */
  function ejeLibre(a) { const o = V3(a.o.point), n = V3(a.o.n), w = o.clone().sub(ray.ray.origin), b = n.dot(ray.ray.direction), den = 1 - b * b; if (den < 1e-6) return a.d0 === null ? null : a.d;
    const raw = (b * w.dot(ray.ray.direction) - w.dot(n)) / den; if (a.d0 === null) { a.d0 = raw; return 0; } return raw - a.d0; }
  /* el sólido que se va a mover, con el contorno resaltado */
  function pintarContorno(id, forzar) { const v = GG.getObjectByName('contorno'); if (v) { if (v.userData.de === id && !forzar) return; GG.remove(v); v.geometry.dispose(); } const p = id && parte(id); if (p && p.opt.bordes) { const l = new THREE.LineSegments(p.opt.bordes.clone(), new THREE.LineBasicMaterial({ color: new THREE.Color(acc()), depthTest: false, transparent: true })); l.name = 'contorno'; l.userData.de = id; l.renderOrder = 2001; GG.add(l); } despertar(); }
  /* el segmento que se va a mover, resaltado */
  function pintarSeg(o) { const v = GG.getObjectByName('seg'); if (v) { GG.remove(v); v.geometry.dispose(); } if (o && o.seg) { const l = new THREE.Line(lineaGeo([o.seg.a, o.seg.b]), new THREE.LineBasicMaterial({ color: new THREE.Color(acc()), depthTest: false, transparent: true, linewidth: 3 })); l.name = 'seg'; l.renderOrder = 2001; GG.add(l); } despertar(); }
  /* Tab: el plano en que se dibuja cuando no es sobre una cara (piso → frente → costado). Para mover ya no se usa: está el gizmo. */
  let ejeDib = 1;
  const PLANO_N = { 1: 'el piso', 2: 'un plano vertical de frente (X–altura)', 0: 'un plano vertical de costado (Z–altura)' };
  function tab() {
    if (tool === 'mover' || tool === 'escala') { if (arr) return; const N = tool === 'escala' ? NIVELES.slice(0, 3) : NIVELES; setNivel(N[(Math.max(0, N.indexOf(nivelMv)) + 1) % N.length]); return; }
    if (esDib(tool)) { if (dib && dib.host) { msg('Sobre una cara, el plano es el de la cara.'); return; } if (dib && dib.pts.length > 1) { msg('El plano se elige antes del segundo punto.'); return; }
      ejeDib = { 1: 2, 2: 0, 0: 1 }[ejeDib]; if (dib) { const P0 = S.aMundo(dib.pl, dib.pts[0][0], dib.pts[0][1]); dib.pl = S.plano(P0, EJES[ejeDib]); const c = S.aPlano(dib.pl, P0); dib.pts = [[c[0], c[1]]]; dib.fijo = true; dib.host = null; dib.sobre = null; cur = null; pintarGuia(); }
      estadoEje(); msg('Se dibuja en ' + PLANO_N[ejeDib] + '.'); } }
  function estadoEje() { const el = q('modEje'); if (!el) return; if (tool === 'mover' || tool === 'escala') { hintMv(); return; } if (tool === 'moldura' || tool === 'redondear' || tool === 'chaflan') { hintFil(); return; } el.textContent = esDib(tool) ? `Fuera de una cara se dibuja en ${PLANO_N[ejeDib]} · Tab lo cambia` : ''; }
  /* booleanas: se elige la operación, después el sólido que queda y después el otro */
  let boolOp = '', boolA = null;
  const BOOL_N = { union: 'Unir', resta: 'Restar', inter: 'Intersección', recortar: 'Recortar', dividir: 'Dividir' };
  function pintarBoolA() { const v = GG.getObjectByName('boolA'); if (v) { GG.remove(v); v.geometry.dispose(); } const p = boolA && parte(boolA); if (p && p.opt.bordes) { const l = new THREE.LineSegments(p.opt.bordes.clone(), new THREE.LineBasicMaterial({ color: new THREE.Color(acc()), depthTest: false, transparent: true })); l.name = 'boolA'; l.renderOrder = 2001; GG.add(l); } despertar(); }
  function setBool(op) { boolOp = op; setTool('bool'); }
  /* ---- vaciar (shell): lo hace el segundo núcleo, OpenCascade (occ.js). Un clic sobre una cara la abre y deja el sólido hueco ---- */
  let ultVac = null;   /* el último sólido vaciado, para corregirle el espesor con un número o sacárselo con Supr */
  const sinNucleo = () => { const o = OCC.estado(); return o.listo ? '' : o.estado === 'no' ? 'En esta página no se puede cargar el núcleo OpenCascade: el vaciado anda en brainpulp.github.io/housemaker/taller/' : 'El núcleo OpenCascade está cargando (unos segundos la primera vez)…'; };
  function cargarNucleo() { if (OCC.listo()) return; if (OCC.estado().estado !== 'apagado') { const m = sinNucleo(); if (m && tool === 'vaciar') msg(m); return; } setTimeout(() => { if (tool === 'vaciar' && !OCC.listo()) msg(sinNucleo()); }, 0); OCC.cargar().then(ok => { cache.clear(); rearmar(); if (tool === 'vaciar') msg(ok ? 'Núcleo OpenCascade listo.' : sinNucleo()); estadoEje(); }); }
  function aplicarVaciado(id, tags) { const sol = E.solidos[id]; if (!sol) return false; const m = sinNucleo(); if (m) { msg(m); cargarNucleo(); return false; }
    if (!tags.length) { const r = S.desvaciar(sol); if (r.err) { msg(r.err); return false; } cambiar(s => { s.solidos[id] = r.sol; }); ultVac = null; msg(`${id} volvió a ser macizo. ↶ lo deshace.`); return true; }
    const r = S.vaciar(sol, tags, radio); if (r.err) { msg(r.err); return false; }
    cambiar(s => { s.solidos[id] = r.sol; }); ultVac = id; msg(`${id} vaciado: pared de ${fl(radio)} cm, ${tags.length} ${tags.length === 1 ? 'cara abierta' : 'caras abiertas'}. Otro número + Enter cambia el espesor.`); return true; }
  function clicVaciar(e) { setRay(e); const h = tocar(true); if (!h || !h.tag) { msg('Tocá una cara de un sólido.'); return; } const sol = E.solidos[h.id], f = sol && S.vaciado(sol); if (!sol) return;
    if (/\|o\|/.test(h.tag)) { msg('Esa es una cara de adentro. Para cerrar una abierta, tocá su borde; para abrir otra, tocala por afuera.'); return; }
    if (!f) { if (S.tieneVaciado(sol)) { msg('Ese sólido ya tiene adentro una parte vaciada.'); return; } aplicarVaciado(h.id, [h.tag]); return; }
    const pre = f.id + '/', t = h.tag.startsWith(pre) ? h.tag.slice(pre.length) : h.tag, ab = f.vac.abre.includes(t) ? f.vac.abre.filter(x => x !== t) : [...f.vac.abre, t];
    radio = f.vac.t; setRadio(radio); aplicarVaciado(h.id, ab.map(x => pre + x)); pintarResalte(null); }
  function clicBool(e) { setRay(e); const h = tocar(true); if (!h) { msg('Tocá un sólido.'); return; }
    if (!boolA) { boolA = h.id; pintarBoolA(); hintBool(); return; } if (h.id === boolA) { boolA = null; pintarBoolA(); hintBool(); return; }
    if (boolOp === 'recortar' || boolOp === 'dividir') { const A = E.solidos[boolA], B = E.solidos[h.id], a = boolA, b = h.id; if (!S.armar(S.booleana(A, B, 'inter')).length) { msg('No se tocan: no hay nada que ' + (boolOp === 'dividir' ? 'dividir.' : 'recortar.')); return; } boolA = null;
      if (boolOp === 'recortar') { cambiar(s => { s.solidos[a] = S.recortar(A, B); }); msg(`Recortar: a ${a} se le sacó lo que ocupa ${b}; ${b} sigue entero. ↶ lo deshace.`); }
      else { let idc; cambiar(s => { idc = libre('SO', s.solidos); const d = S.dividir(A, B, idc); s.solidos[idc] = d.comun; if (S.armar(d.a).length) s.solidos[a] = d.a; else delete s.solidos[a]; if (S.armar(d.b).length) s.solidos[b] = d.b; else delete s.solidos[b]; }); msg(`Dividir: lo común quedó como ${idc}; ${a} y ${b} perdieron esa parte. ↶ lo deshace.`); }
      pintarBoolA(); hintBool(); return; }
    const A = E.solidos[boolA], B = E.solidos[h.id], r = S.booleana(A, B, boolOp); if (!S.armar(r).length) { msg(boolOp === 'inter' ? 'No se tocan: la intersección queda vacía.' : 'No queda nada.'); return; }
    const a = boolA, b = h.id; boolA = null; cambiar(s => { s.solidos[a] = r; delete s.solidos[b]; for (const x of Object.values(s.bocetos)) if (x.host === b) { x.host = null; x.sobre = null; } }); cache.delete(b); pintarBoolA(); hintBool(); msg(`${BOOL_N[boolOp]}: ${b} quedó dentro de ${a}. ↶ lo deshace.`); }
  function hintBool() { const saca = boolOp === 'resta' || boolOp === 'recortar', dos = boolOp === 'recortar' || boolOp === 'dividir'; q('modHint').textContent = !boolA ? `${BOOL_N[boolOp]}: tocá el primer sólido${saca ? ' (al que se le saca)' : ''}.` : `${BOOL_N[boolOp]}: ahora tocá el otro${saca ? ' (el que corta)' : ''}. ${dos ? 'Los dos siguen existiendo.' : 'Queda dentro de ' + boolA + '.'}`; }

  /* ---------- mouse y teclado ---------- */
  let down = null, ctrlSolo = false;   /* ctrlSolo: se apretó Ctrl y todavía nada más (al soltarlo así, cambia el modo +) */
  dom.addEventListener('pointerdown', e => { if (e.button !== 0) return; down = [e.clientX, e.clientY]; ultE = e; ctrlSolo = false; if (P.hidden) return;
    if (tool === 'empujar') { setRay(e); const o = objetivo(); if (!o) return; if (o.tipo === 'cara' && (mas || e.ctrlKey)) { const c = S.cara(E.solidos[o.id], o.tag); if (c && c.plana) o.mas = true; else msg('El modo + no anda sobre caras curvas: muevo la cara.'); } iniciarArrastre(e, o); }
    else if (tool === 'mover') { setRay(e); const o = operacionNivel(e); if (o) iniciarArrastre(e, o); }
    else if (tool === 'escala' && nivelMv !== 'solido') { setRay(e); const o = objetivoEscala(e); if (o) { elegirEsc(o); iniciarArrastre(e, { ...o }); } }
    else if (tool === 'escala' && existe(selMv)) { setRay(e); const h = objetoBajo(); if (h && h.id === selMv.id) { const o = operacionEscala(); o.q0 = h.point; iniciarArrastre(e, o); } } }, true);
  dom.addEventListener('pointermove', e => { ultE = e; if (arr) { moverArrastre(e); return; } if (!tool || P.hidden) return; setRay(e);
    if (tool === 'empujar') { const o = objetivo(); pintarResalte(o ? { tipo: o.tipo, id: o.id, tag: o.tag } : null); return; }
    if (tool === 'mover' && nivelMv === 'cara') { const o = objetivo(); pintarResalte(o && o.tipo === 'cara' ? { tipo: 'cara', id: o.id, tag: o.tag } : null); return; }
    if (tool === 'mover' && nivelMv !== 'solido') { pintarSeg(segmentoBajo(e)); return; }
    if (tool === 'vaciar') { const h = tocar(true); pintarResalte(h && h.tag && !/\|o\|/.test(h.tag) ? { tipo: 'cara', id: h.id, tag: h.tag } : null); despertar(); return; }
    if (tool === 'redondear' || tool === 'chaflan' || tool === 'paralelo' || tool === 'moldura') { const o = objetivoEsquina(e); pintarSeg(o && (o.tipo === 'ari' || o.tipo === 'mold') ? o : null); marcarEnganche(o && o.tipo === 'vbo' ? o.p3 : null); pintarResalte(o && (o.tipo === 'par' || o.tipo === 'sec') ? { tipo: 'bo', id: o.id } : null); despertar(); return; }
    if (tool === 'escala' && nivelMv !== 'solido') { if (!selEsc) { const o = objetivoEscala(e); pintarResalte(o && o.tipo === 'esccara' ? { tipo: 'cara', id: o.id, tag: o.tag } : null); pintarSeg(o && o.seg ? o : null); } return; }
    if (tool === 'escala') { const o = objetoBajo(); if (!selMv) pintarContorno(o && o.tipo === 'mvsol' ? o.id : null); despertar(); return; }
    if (tool === 'mover') { const k = tocarGizmo(), o = k ? null : objetoBajo(); dom.style.cursor = k ? 'move' : o ? 'pointer' : ''; marcarEnganche(o && selMv && o.id === selMv.id ? agarre(e, o) : null); if (!selMv) pintarContorno(o && o.tipo === 'mvsol' ? o.id : null); despertar(); return; }
    if (tool === 'bool') return;
    if (dib) { ajustarPlano(); const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (c) cur = { pl: dib.pl, host: dib.host, sobre: dib.sobre, ...c }; }
    else { const b = planoBajo(), c = puntoCursor(e, b.pl, null); cur = c ? { ...b, ...c } : null; }
    /* la cara sobre la que se está dibujando queda teñida: se ve en qué plano cae el perfil */
    pintarResalte(cur && cur.host ? { tipo: 'cara', id: cur.host, tag: cur.sobre } : null); pintarGuia(); verMedida(); });
  const arriba = e => { if (arr) { soltarArrastre(e.type === 'pointerup'); down = null; return; } if (!down) return; const movido = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5; down = null; if (movido || e.button !== 0 || !tool || P.hidden) return;
    if (esDib(tool)) clicDibujo(e); else if (tool === 'bool') clicBool(e); else if (tool === 'vaciar') clicVaciar(e); else if (tool === 'redondear' || tool === 'chaflan' || tool === 'paralelo' || tool === 'moldura') clicEsquina(e); else if (tool === 'escala') { setRay(e); if (nivelMv === 'solido') elegirMv(objetoBajo()); else elegirEsc(objetivoEscala(e)); } else if (tool === 'mover') { setRay(e); if (!tocarGizmo()) elegirMv(objetoBajo()); } };
  dom.addEventListener('pointerup', arriba); dom.addEventListener('pointercancel', arriba);
  dom.addEventListener('dblclick', () => { if (abierta(tool) && dib) cerrarLinea(); });
  dom.addEventListener('pointerleave', () => { if (!arr) { lbl.hidden = true; } });
  /* con una herramienta de modelar, el clic no elige piezas */
  { const prev = visor.pick; visor.pick = (h, r) => { if (tool && !P.hidden) return true; return prev ? prev(h, r) : false; }; }
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '') || e.altKey) return; const m3 = document.getElementById('modo-3d'); if (m3 && m3.hidden) return;
    const k = e.key, come = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (k === 'Control') { ctrlSolo = !e.repeat ? true : ctrlSolo; return; } ctrlSolo = false;
    if ((k === 'z' || k === 'Z') && (e.metaKey || e.ctrlKey)) { if (!P.hidden) { come(); deshacer(); } return; } if (e.metaKey || e.ctrlKey) return;
    if (tool && !P.hidden) {
      if (k === 'Tab') { come(); tab(); return; }
      if (/^[0-9.,\-]$/.test(k) || ((k === 'x' || k === 'X' || k === ';' || k === ' ') && tecleo)) { come(); tecleo += k === ' ' ? 'x' : k; verMedida(); return; }
      if (k === 'Backspace') { come(); if (tecleo) tecleo = tecleo.slice(0, -1); else if (dib && abierta(tool) && dib.arcoB) dib.arcoB = null; else if (dib && abierta(tool) && dib.pts.length > 1) dib.pts.pop(); pintarGuia(); verMedida(); return; }
      if (k === 'Enter') { come(); if (tecleo) aplicarMedida(); else if (abierta(tool) && dib) cerrarLinea(); return; }
      if ((k === 'a' || k === 'A') && tool === 'linea' && dib && !tecleo) { come(); dib.modoArco = !dib.modoArco; dib.arcoB = null; msg(dib.modoArco ? 'Arco: marcá dónde termina y después un punto por donde pasa.' : 'Tramo recto.'); pintarGuia(); return; }
      if (k === 'Escape') { come(); if (arr) soltarArrastre(false); else if (tecleo) { tecleo = ''; verMedida(); } else if (dib) { dib = null; pintarGuia(); verMedida(); } else if (selFil) elegirFil(null); else if ((tool === 'mover' || tool === 'escala') && selMv) elegirMv(null); else setTool(''); return; }
      if ((k === 'Delete' || k === 'Backspace') && tool === 'vaciar' && ultVac && !tecleo) { come(); aplicarVaciado(ultVac, []); return; }
      if ((k === 'Delete' || k === 'Backspace') && selFil && !tecleo) { come(); borrarFil(); return; }
      if ((k === 'Delete' || k === 'Backspace') && tool === 'mover' && selMv && !tecleo) { come(); const o = selMv; if (o.tipo === 'mvsol') borrarSolido(o.id); else cambiar(st => { delete st.bocetos[o.id]; }); return; } }
    if ((k === 'Delete' || k === 'Backspace') && !tool && visor.selected && E.solidos[visor.selected]) { come(); const id = visor.selected; visor.resetSel(); borrarSolido(id); return; }
    if (atajos && !e.repeat && !tecleo) { const t = { l: 'linea', r: 'rect', c: 'circulo', p: 'empujar', m: 'mover' }[k.toLowerCase()]; if (t && !(m3 && m3.querySelector('#edPanel:not([hidden])'))) { come(); setTool(tool === t ? '' : t); } } }, true);

  addEventListener('keyup', e => { if (e.key === 'Control' && ctrlSolo && tool === 'empujar' && !P.hidden && !arr) setMas(!mas); ctrlSolo = false; }, true);
  addEventListener('blur', () => { ctrlSolo = false; });
  /* la barra derecha adopta el panel */
  const enganchar = () => { if (window.__side && window.__side.add) { window.__side.add('mod', 'Modelar', P, () => !P.hidden, () => setOn(false)); return true; } return false; };
  if (!enganchar()) { let n = 0; const t = setInterval(() => { if (enganchar() || ++n > 40) clearInterval(t); }, 250); }
  N.onChange && N.onChange(() => lista());
  setTool(''); pintarBocetos();
  if (Object.values(E.solidos).some(x => S.tieneNucleo(x))) cargarNucleo();   /* hay algo vaciado o redondeado con el segundo núcleo: sin él se vería sin eso */
  const api = { vaciar: aplicarVaciado, get nucleo() { return OCC.estado(); }, cargarNucleo: () => OCC.cargar(), get tool() { return tool; }, setTool, deshacer, get estado() { return E; }, get abierto() { return !P.hidden; }, toggle: v => setOn(v == null ? P.hidden : v), get dibujando() { return !!dib; }, borrarSolido, get mas() { return mas; }, setMas, get boolOp() { return boolOp; }, bool: op => setBool(op), get elegido() { return selMv ? selMv.id : null; }, gizmo: () => ({ c: centroGizmo(), k: GZ.G.scale.x, visible: GZ.G.visible }),
    /* para las pruebas y para armar cosas desde la consola */ cambiar, armado };
  visor.modelar = api; window.__modelar = api; return api;
}
