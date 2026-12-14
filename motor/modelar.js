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
  function cambiar(fn, { undo = true } = {}) { if (undo) { hist.push(JSON.stringify(E)); if (hist.length > 100) hist.shift(); } fn(E); rearmar(); persistir(); }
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
   <div class="mh2">Herramienta</div>
   <div class="herr"><button class="btn" data-tool="">Seleccionar</button><button class="btn" data-tool="linea">Línea<kbd>L</kbd></button><button class="btn" data-tool="rect">Rectángulo<kbd>R</kbd></button><button class="btn" data-tool="circulo">Círculo<kbd>C</kbd></button><button class="btn" data-tool="empujar">Estirar<kbd>P</kbd></button><button class="btn" id="modMas" title="Modo +: en vez de mover la cara, le agrega una sección nueva con su mismo contorno. Se prende y se apaga tocando Ctrl.">+ Sección<kbd>Ctrl</kbd></button><button class="btn" data-tool="mover" style="grid-column:1/3">Mover<kbd>M</kbd></button></div>
   <div class="herr" style="grid-template-columns:1fr 1fr 1fr"><button class="btn" data-bool="union" title="Junta dos sólidos en uno">Unir</button><button class="btn" data-bool="resta" title="Le saca a un sólido lo que ocupa otro">Restar</button><button class="btn" data-bool="inter" title="Deja sólo lo que los dos sólidos comparten">Intersecar</button></div>
   <div class="mhint" id="modHint"></div><div class="mhint" id="modEje" style="color:var(--ink)"></div>
   <div class="f"><label for="modMed" title="Escribí la medida y Enter. También se puede escribir directamente sobre el 3D.">Medida (cm)</label><input type="text" id="modMed" inputmode="decimal" autocomplete="off" placeholder="—">
     <label for="modSnap" title="A cuánto se redondea lo que marcás con el mouse">Ajuste</label><select id="modSnap"><option value="0">sin ajuste</option><option value="0.1">1 mm</option><option value="0.5">5 mm</option><option value="1">1 cm</option><option value="5">5 cm</option><option value="10">10 cm</option></select></div>
   <div><button class="btn mini" id="modUndo" title="Deshacer (Ctrl/⌘ Z)">↶ Deshacer</button></div>
   <div class="mmsg" id="modMsg"></div>
   <div class="mh2">Sólidos</div><div class="lst" id="modSol"></div>
   <div class="mh2">Bocetos sin extruir</div><div class="lst" id="modBo"></div>
   <div class="s" id="modEstado"></div>`;
  const q = id => P.querySelector('#' + id);
  const lbl = document.createElement('div'); lbl.id = 'modLbl'; lbl.hidden = true; stage.appendChild(lbl);
  const HINT = { '': 'Tocá un sólido para ver su ficha; Supr lo borra. Elegí una herramienta para dibujar.',
    linea: 'Cada clic es un punto, sobre el piso o sobre la cara que tengas debajo (teñida). Fuera de una cara, Tab cambia el plano. Volvé al primer punto (o Enter) para cerrar el perfil. Escribí un largo y Enter para el tramo en curso. Esc cancela.',
    rect: 'Un clic en una esquina y otro en la opuesta. Después del primer clic podés escribir las medidas: «120x60» y Enter.',
    circulo: 'Un clic en el centro y otro en el borde. Después del primer clic podés escribir el radio y Enter.',
    mover: 'Tocá un sólido (o un boceto) para elegirlo: aparece el gizmo. Una flecha lo mueve por ese eje; un cuadradito amarillo, en dos ejes a la vez. Arrastrando el cuerpo se mueve sobre el piso, y si lo agarrás de una esquina o una arista y apoyás el cursor en un vértice o una arista de otra cosa, queda justo ahí. Después de soltar, la medida exacta y Enter (en dos ejes: «30x-15»). Esc lo suelta.',
    empujar: 'Arrastrá un boceto para darle volumen, o una cara de un sólido para moverla. Si el cursor se apoya en un vértice o una arista de cualquier cosa, llega justo hasta ahí. Sobre un sólido: hacia afuera suma, hacia adentro hace un hueco. Tocá Ctrl para el modo +: la cara no se mueve, se le agrega una sección nueva. Después de soltar, escribí la medida exacta y Enter.' };
  const msg = t => { const el = q('modMsg'); el.textContent = t || ''; clearTimeout(msgT); if (t) msgT = setTimeout(() => { el.textContent = ''; }, 4500); };
  function setMas(v) { mas = !!v && tool === 'empujar'; const b = q('modMas'); if (b) { b.setAttribute('aria-pressed', mas); b.disabled = tool !== 'empujar'; } stage.classList.toggle('modelando-mas', mas); verMedida(); }
  function setTool(t) { tool = t || ''; dib = null; cur = null; tecleo = ''; soltarArrastre(false); pintarResalte(null); pintarSeg(null); selMv = null; pintarContorno(null, true); marcarEnganche(null); pintarEje(null); dom.style.cursor = ''; if (tool !== 'bool') boolOp = ''; boolA = null; pintarBoolA(); if (tool && P.hidden) setOn(true);
    P.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.tool || '') === tool)); q('modHint').textContent = HINT[tool] || ''; if (tool === 'bool') hintBool(); P.querySelectorAll('[data-bool]').forEach(b => b.setAttribute('aria-pressed', tool === 'bool' && b.dataset.bool === boolOp)); stage.classList.toggle('modelando', !!tool && tool !== 'mover'); setMas(false); estadoEje(); ponerGizmo();
    if (tool) { visor.resetSel && visor.resetSel(); dispatchEvent(new CustomEvent('hm:modelar', { detail: tool })); } pintarGuia(); verMedida(); }
  function setOn(v) { P.hidden = !v; bt.setAttribute('aria-pressed', v); if (!v) setTool(''); else lista(); window.__side && window.__side.sync(); }
  bt.addEventListener('click', () => setOn(P.hidden)); q('modX').addEventListener('click', () => setOn(false));
  P.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
  P.querySelectorAll('[data-bool]').forEach(b => b.addEventListener('click', () => { if (tool === 'bool' && boolOp === b.dataset.bool) setTool(''); else setBool(b.dataset.bool); }));
  q('modSnap').value = String(snap); q('modSnap').addEventListener('change', e => { snap = +e.target.value; LS.set(pref + '-ajuste', snap); });
  q('modUndo').addEventListener('click', deshacer); q('modMas').addEventListener('click', () => setMas(!mas));
  q('modMed').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { tecleo = e.target.value; aplicarMedida(); e.target.blur(); } if (e.key === 'Escape') { tecleo = ''; e.target.blur(); verMedida(); } });
  q('modMed').addEventListener('input', e => { tecleo = e.target.value; });
  function lista() { if (P.hidden) return;
    const so = Object.values(E.solidos).sort((a, b) => a.id.localeCompare(b.id)), bo = Object.values(E.bocetos).sort((a, b) => a.id.localeCompare(b.id));
    q('modSol').innerHTML = so.map(s => { const m = S.medidas(armado(s)); return `<div class="mi" data-id="${esc(s.id)}"><span class="n">${esc(N.alias(s.id) ? `${s.id} · ${N.alias(s.id)}` : s.id)}</span><span class="s">${m ? `${fl(m.x)} × ${fl(m.z)} × ${fl(m.y)}` : ''}</span><button class="x" data-del="${esc(s.id)}" title="Borrar">×</button></div>`; }).join('') || '<div class="mi"><span class="n s">(todavía ninguno)</span></div>';
    q('modBo').innerHTML = bo.map(b => `<div class="mi" data-bo="${esc(b.id)}"><span class="n">${esc(b.id)}</span><span class="s">${b.circ ? `círculo r ${fl(b.circ.r)}` : `${b.perfil.length} lados`}${b.host ? ` · sobre ${esc(b.host)}` : ''}</span><button class="x" data-delbo="${esc(b.id)}" title="Borrar">×</button></div>`).join('') || '<div class="mi"><span class="n s">(ninguno)</span></div>';
    q('modEstado').textContent = db ? 'Se guarda solo en la base de la página.' : 'Sin base: queda en este navegador.'; }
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
    let mejor = null, dm = 11; const cand = vertices(pl); if (dib) cand.push(...dib.pts.slice(0, tool === 'linea' && dib.pts.length > 2 ? 1 : 0));
    for (const c of cand) { const s = pantalla(S.aMundo(pl, c[0], c[1])); if (s[2] > 1) continue; const d = Math.hypot(s[0] - mx, s[1] - my); if (d < dm) { dm = d; mejor = c; } }
    if (mejor) return { p: [mejor[0], mejor[1]], vert: true, eje: null };
    let x = p[0], y = p[1], eje = null;
    if (desde && tool === 'linea') { const dx = x - desde[0], dy = y - desde[1], L = Math.hypot(dx, dy); if (L > 1e-6) { const tol = Math.max(L * .06, 0); if (Math.abs(dy) <= tol) { y = desde[1]; x = desde[0] + red(dx); eje = 'u'; } else if (Math.abs(dx) <= tol) { x = desde[0]; y = desde[1] + red(dy); eje = 'v'; } } }
    if (!eje) { x = red(x); y = red(y); } return { p: [x, y], vert: false, eje }; }

  /* ---------- dibujo ---------- */
  const num = t => { const v = parseFloat(String(t).trim().replace(',', '.')); return Number.isFinite(v) ? v : null; };
  function pintarGuia() { for (const c of [...GG.children]) if (c.name !== 'cara') { GG.remove(c); c.geometry.dispose(); } if (!tool || tool === 'empujar' || !cur) { despertar(); return; }
    const pl = cur.pl, W = p => S.aMundo(pl, p[0], p[1]), add = (pts, mat, cerrar) => { const l = new THREE.Line(lineaGeo(pts, cerrar), mat); l.renderOrder = 2001; GG.add(l); };
    /* cruz del cursor: los dos ejes del plano */
    const k = Math.max(2, visor.camera.position.distanceTo(V3(W(cur.p))) * .012); const mU = matEje(pl.u), mV = matEje(S.ejeV(pl)); add([W([cur.p[0] - k, cur.p[1]]), W([cur.p[0] + k, cur.p[1]])], mU); add([W([cur.p[0], cur.p[1] - k]), W([cur.p[0], cur.p[1] + k])], mV);
    if (cur.vert) { const s = k * .45; add([[-s, -s], [s, -s], [s, s], [-s, s]].map(d => W([cur.p[0] + d[0], cur.p[1] + d[1]])), linV, true); }
    if (dib) { if (tool === 'linea') { if (dib.pts.length > 1) add(dib.pts.map(W), linG); add([W(dib.pts[dib.pts.length - 1]), W(cur.p)], cur.eje === 'u' ? mU : cur.eje === 'v' ? mV : linG); }
      if (tool === 'rect') { const a = dib.pts[0], b = cur.p; add([a, [b[0], a[1]], b, [a[0], b[1]]].map(W), linG, true); }
      if (tool === 'circulo') { const c = dib.pts[0], r = Math.hypot(cur.p[0] - c[0], cur.p[1] - c[1]); if (r > 1e-6) add(S.circulo(c, r).map(W), linG, true); add([W(c), W(cur.p)], linG); } }
    despertar(); }
  /* la medida en curso, como texto */
  function medidaActual() { if (arr && arr.o.modo === 'plano') return arr.o.e.map(k => `${EJE_L[k]} ${fl(S.dot(arr.o.D, EJES[k]))}`).join(' · '); if (arr) return fl(Math.abs(arr.d)); if (!dib || !cur) return ''; const a = dib.pts[dib.pts.length - 1], b = cur.p;
    if (tool === 'linea') return fl(Math.hypot(b[0] - a[0], b[1] - a[1])); if (tool === 'rect') return `${fl(Math.abs(b[0] - a[0]))} × ${fl(Math.abs(b[1] - a[1]))}`; if (tool === 'circulo') return `r ${fl(Math.hypot(b[0] - a[0], b[1] - a[1]))}`; return ''; }
  let ultE = null; function verMedida() { const t = tecleo || medidaActual(); const el = q('modMed'); if (document.activeElement !== el) el.value = tecleo || (t ? t.replace(/^r /, '') : '');
    if (!t || !ultE || !tool) { lbl.hidden = true; return; } const r = stage.getBoundingClientRect(); lbl.hidden = false; lbl.textContent = (arr && arr.o.mas ? '+ ' : '') + (arr && arr.o.eje != null ? EJE_L[arr.o.eje] + ' ' : '') + (tecleo ? tecleo + ' ↵' : t); lbl.classList.toggle('tecleo', !!tecleo); lbl.style.left = (ultE.clientX - r.left) + 'px'; lbl.style.top = (ultE.clientY - r.top) + 'px'; }
  function crearBoceto(d, perfil, circ) { const p = circ ? null : S.perfil(perfil); if (!circ && !p) { msg('Ese contorno no cierra o se cruza: no se puede usar.'); return false; }
    if (circ && circ.r < S.MIN) return false; let id; cambiar(s => { id = libre('BO', s.bocetos); s.bocetos[id] = { id, pl: d.pl, perfil: p, circ: circ || null, host: d.host || null, sobre: d.sobre || null }; });
    msg(`${id} listo. Con Estirar (P) le das volumen.`); return true; }
  function clicDibujo(e) { setRay(e);
    if (!dib) { const b = planoBajo(), c = puntoCursor(e, b.pl, null); if (!c) return; dib = { ...b, pts: [c.p] }; cur = { ...b, ...c }; tecleo = ''; pintarGuia(); verMedida(); return; }
    ajustarPlano(); const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (!c) return; cur = { pl: dib.pl, host: dib.host, sobre: dib.sobre, ...c }; ponerPunto(c.p); }
  function ponerPunto(p) { const a = dib.pts[dib.pts.length - 1]; tecleo = '';
    if (tool === 'linea') { const p0 = dib.pts[0]; if (dib.pts.length >= 3 && Math.hypot(p[0] - p0[0], p[1] - p0[1]) < 1e-6) { cerrarLinea(); return; } if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 1e-6) return; dib.pts.push(p); }
    else if (tool === 'rect') { if (Math.abs(p[0] - a[0]) < S.MIN || Math.abs(p[1] - a[1]) < S.MIN) { msg('El rectángulo no tiene lado: marcá la esquina opuesta.'); return; } const d = dib; dib = null; crearBoceto(d, [a, [p[0], a[1]], p, [a[0], p[1]]]); }
    else if (tool === 'circulo') { const r = Math.hypot(p[0] - a[0], p[1] - a[1]); if (r < S.MIN) return; const d = dib; dib = null; crearBoceto(d, null, { c: a, r }); }
    pintarGuia(); verMedida(); }
  function cerrarLinea() { if (!dib || tool !== 'linea') return; if (dib.pts.length < 3) { msg('Hacen falta al menos tres puntos para cerrar.'); return; } const d = dib; dib = null; crearBoceto(d, d.pts); pintarGuia(); verMedida(); }
  /* la medida escrita + Enter */
  function aplicarMedida() { const t = tecleo; tecleo = '';
    if (dib && cur) { const a = dib.pts[dib.pts.length - 1], b = cur.p;
      if (tool === 'linea') { const L = num(t), dx = b[0] - a[0], dy = b[1] - a[1], h = Math.hypot(dx, dy); if (L == null || L <= 0) msg('Escribí un largo en cm.'); else if (h < 1e-6) msg('Mové el cursor para darle dirección al tramo.'); else ponerPunto([a[0] + dx / h * L, a[1] + dy / h * L]); }
      else if (tool === 'rect') { const m = String(t).toLowerCase().split(/[x×;\s]+/).filter(Boolean).map(num); if (m.length < 2 || m.some(v => v == null || v <= 0)) msg('Dos medidas: «120x60».'); else ponerPunto([a[0] + (b[0] < a[0] ? -1 : 1) * m[0], a[1] + (b[1] < a[1] ? -1 : 1) * m[1]]); }
      else if (tool === 'circulo') { const r = num(t); if (r == null || r <= 0) msg('Escribí el radio en cm.'); else ponerPunto([a[0] + r, a[1]]); }
    } else if ((tool === 'empujar' || tool === 'mover') && ultimo) { const d = num(t); if (ultimo.modo === 'plano') { const m = String(t).toLowerCase().split(/[x×;\s]+/).filter(Boolean).map(num), u = ultimo; if (m.length < 2 || m.some(v => v == null)) msg(`Dos medidas, ${EJE_L[u.e[0]]} y ${EJE_L[u.e[1]]}: «30x-15».`); else { E = JSON.parse(u.antes); hist.pop(); const D = S.add(S.mul(EJES[u.e[0]], m[0]), S.mul(EJES[u.e[1]], m[1])); if (!empujarYa({ ...u, D }, Math.hypot(...D))) { E = JSON.parse(u.despues); hist.push(u.antes); rearmar(); } } }
      else if (d == null || d === 0) msg('Escribí la distancia en cm.'); else { const u = ultimo; E = JSON.parse(u.antes); hist.pop(); const ok = empujarYa(u, Math.sign(u.d) * Math.abs(d) * (d < 0 ? -1 : 1)); if (!ok) { E = JSON.parse(u.despues); hist.push(u.antes); rearmar(); } } }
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
  function ponerGizmo(D) { const c = tool === 'mover' && !P.hidden ? centroGizmo() : null; GZ.G.visible = !!c; if (c) GZ.escalar(visor.camera, V3(D ? S.add(c, D) : c), dom.clientHeight || 600); despertar(); }
  function elegirMv(o) { selMv = o && existe(o) ? { tipo: o.tipo, id: o.id } : null; pintarContorno(selMv && selMv.tipo === 'mvsol' ? selMv.id : null, true); pintarResalte(selMv && selMv.tipo === 'mvbo' ? { tipo: 'bo', id: selMv.id } : null); ponerGizmo(); hintMv(); }
  function hintMv() { if (tool === 'mover') q('modEje').textContent = selMv ? `Elegido: ${selMv.id}. Flecha: un eje · cuadradito amarillo: dos ejes · arrastrando el cuerpo: sobre el piso.` : 'Tocá un sólido para elegirlo.'; }
  visor.controls.addEventListener('change', () => { if (GZ.G.visible && !arr) ponerGizmo(); });
  function despuesDeRearmar() { if (tool !== 'mover') return; if (!existe(selMv)) selMv = null; elegirMv(selMv); }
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
    if (k && GZ_PLANO[k]) { const [n, e1, e2] = GZ_PLANO[k]; return { ...selMv, modo: 'plano', point: c, pn: EJES[n], e: [e1, e2], D: [0, 0, 0] }; }
    const o = objetoBajo(); if (!o || o.id !== selMv.id) return null; const g = agarre(e, o); return { ...selMv, modo: 'plano', point: g || o.point, agarre: !!g, pn: EJES[1], e: [0, 2], D: [0, 0, 0] }; }
  /* aplica la operación o con distancia d sobre el estado actual: devuelve lo que cambia, { solidos, bocetos, borraBo }, o { err } */
  function calcular(o, d) {
    if (o.tipo === 'bo') { const b = E.bocetos[o.id], host = b.host && b.sobre ? E.solidos[b.host] : null, r = S.extruir(b, d, host, host ? null : libre('SO', E.solidos)); return r.err ? r : { solidos: { [r.sol.id]: r.sol }, borraBo: [o.id] }; }
    if (o.tipo === 'cara') { const sol = E.solidos[o.id]; let r; if (o.mas) { const b = S.seccionDeCara(sol, o.tag, o.n); if (!b) return { err: 'El modo + no anda sobre caras curvas.' }; r = S.extruir(b, d, sol); } else r = S.empujar(sol, o.tag, o.n, d); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    const D = o.modo === 'plano' ? o.D : S.mul(o.n, d);
    if (o.tipo === 'mvsol') { const bs = {}; for (const b of Object.values(E.bocetos)) if (b.host === o.id) { const m = S.copiar(b); m.pl.o = S.add(m.pl.o, D); bs[b.id] = m; } return { solidos: { [o.id]: S.mover(E.solidos[o.id], D) }, bocetos: bs }; }
    if (o.tipo === 'mvbo') return { bocetos: { [o.id]: S.moverBoceto(E.bocetos[o.id], D) } };
    if (o.tipo === 'segsol') { const r = S.moverSegmento(E.solidos[o.id], o.seg, o.n, d); return r.err ? r : { solidos: { [o.id]: r.sol } }; }
    if (o.tipo === 'segbo') { const r = S.moverSegmentoBoceto(E.bocetos[o.id], o.seg, o.n, d); return r.err ? r : { bocetos: { [o.id]: r.bo } }; }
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
    if (o.tipo === 'cara' || o.tipo === 'mvsol' || o.tipo === 'segsol') arr.ocultaS.push(o.id); if (b && b.host && b.sobre) arr.ocultaS.push(b.host); if (o.tipo === 'mvbo' || o.tipo === 'segbo') arr.ocultaB.push(o.id); if (o.tipo === 'mvsol') for (const x of Object.values(E.bocetos)) if (x.host === o.id) arr.ocultaB.push(x.id);
    visor.controls.enabled = false; tecleo = ''; ultimo = null; pintarResalte(null); pintarSeg(null); pintarEje(o.modo === 'plano' ? null : o); try { dom.setPointerCapture(e.pointerId); } catch (_) {} moverArrastre(e); }
  function soltarArrastre(confirmar) { if (!arr) return; const a = arr; arr = null; visor.controls.enabled = a.ctl; previa(null, a); pintarEje(null); marcarEnganche(null); ponerGizmo();
    if (confirmar && Math.abs(a.d) >= S.MIN) { if (!empujarYa(a.o, a.d)) despertar(); } else despertar(); verMedida(); }
  function moverArrastre(e) { if (!arr) return; setRay(e); const a = arr, o = a.o; let d;
    if (o.modo === 'plano') { /* dos ejes a la vez: el punto del rayo sobre el plano que pasa por el punto de agarre */
      const n = V3(o.pn), den = ray.ray.direction.dot(n); if (Math.abs(den) < 1e-4) return; const t = V3(o.point).sub(ray.ray.origin).dot(n) / den; if (t < 0) return; const Q = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t).toArray();
      if (a.d0 === null) { a.d0 = Q; return; } let D; const P3 = o.agarre ? enganche(e, a) : null;
      if (P3) { D = S.sub(P3, o.point); D = S.sub(D, S.mul(o.pn, S.dot(D, o.pn))); } /* el punto de agarre va al vértice o la arista en que se apoya el cursor (sin salirse del plano) */
      else { const w = S.sub(Q, a.d0); D = S.add(S.mul(EJES[o.e[0]], red(S.dot(w, EJES[o.e[0]]))), S.mul(EJES[o.e[1]], red(S.dot(w, EJES[o.e[1]])))); }
      marcarEnganche(P3 || null); d = Math.hypot(D[0], D[1], D[2]); if (a.d === d && S.dot(D, o.D) === d * d) { despertar(); return; } o.D = D; }
    else { const P3 = a.d0 === null ? null : enganche(e, a);
      if (P3 && /^mv/.test(o.tipo)) { /* mover por un eje: el objeto queda apoyado contra el punto, del lado que esté más cerca de donde va el mouse */
        const m = o.tipo === 'mvsol' ? S.medidas(armado(E.solidos[o.id])) : null, t = S.dot(P3, o.n), cands = m ? [t - S.dot(m.lo, o.n), t - S.dot(m.hi, o.n)] : [t - S.dot(o.point, o.n)], libre = ejeLibre(a); d = cands.sort((x, y) => Math.abs(x - libre) - Math.abs(y - libre))[0]; }
      else if (P3) d = S.dot(S.sub(P3, o.point), o.n);   /* estirar: el punto manda, sin redondear */
      else { d = ejeLibre(a); if (d === null) return; d = red(d); }
      marcarEnganche(P3 && Math.abs(d) >= S.MIN ? P3 : null); if (d === a.d) { despertar(); return; } }
    a.d = d; const r = Math.abs(d) >= S.MIN ? calcular(o, d) : null; if (r && r.err) { msg(r.err); return; } previa(r, a); if (!r) ponerGizmo(); despertar(); verMedida(); }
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
    if (tool === 'linea' || tool === 'rect' || tool === 'circulo') { if (dib && dib.host) { msg('Sobre una cara, el plano es el de la cara.'); return; } if (dib && dib.pts.length > 1) { msg('El plano se elige antes del segundo punto.'); return; }
      ejeDib = { 1: 2, 2: 0, 0: 1 }[ejeDib]; if (dib) { const P0 = S.aMundo(dib.pl, dib.pts[0][0], dib.pts[0][1]); dib.pl = S.plano(P0, EJES[ejeDib]); const c = S.aPlano(dib.pl, P0); dib.pts = [[c[0], c[1]]]; dib.fijo = true; dib.host = null; dib.sobre = null; cur = null; pintarGuia(); }
      estadoEje(); msg('Se dibuja en ' + PLANO_N[ejeDib] + '.'); } }
  function estadoEje() { const el = q('modEje'); if (!el) return; if (tool === 'mover') { hintMv(); return; } el.textContent = (tool === 'linea' || tool === 'rect' || tool === 'circulo') ? `Fuera de una cara se dibuja en ${PLANO_N[ejeDib]} · Tab lo cambia` : ''; }
  /* booleanas: se elige la operación, después el sólido que queda y después el otro */
  let boolOp = '', boolA = null;
  const BOOL_N = { union: 'Unir', resta: 'Restar', inter: 'Intersecar' };
  function pintarBoolA() { const v = GG.getObjectByName('boolA'); if (v) { GG.remove(v); v.geometry.dispose(); } const p = boolA && parte(boolA); if (p && p.opt.bordes) { const l = new THREE.LineSegments(p.opt.bordes.clone(), new THREE.LineBasicMaterial({ color: new THREE.Color(acc()), depthTest: false, transparent: true })); l.name = 'boolA'; l.renderOrder = 2001; GG.add(l); } despertar(); }
  function setBool(op) { boolOp = op; setTool('bool'); }
  function clicBool(e) { setRay(e); const h = tocar(true); if (!h) { msg('Tocá un sólido.'); return; }
    if (!boolA) { boolA = h.id; pintarBoolA(); hintBool(); return; } if (h.id === boolA) { boolA = null; pintarBoolA(); hintBool(); return; }
    const A = E.solidos[boolA], B = E.solidos[h.id], r = S.booleana(A, B, boolOp); if (!S.armar(r).length) { msg(boolOp === 'inter' ? 'No se tocan: la intersección queda vacía.' : 'No queda nada.'); return; }
    const a = boolA, b = h.id; boolA = null; cambiar(s => { s.solidos[a] = r; delete s.solidos[b]; for (const x of Object.values(s.bocetos)) if (x.host === b) { x.host = null; x.sobre = null; } }); cache.delete(b); pintarBoolA(); hintBool(); msg(`${BOOL_N[boolOp]}: ${b} quedó dentro de ${a}. ↶ lo deshace.`); }
  function hintBool() { q('modHint').textContent = !boolA ? `${BOOL_N[boolOp]}: tocá el sólido que queda${boolOp === 'resta' ? ' (al que se le saca)' : ''}.` : `${BOOL_N[boolOp]}: ahora tocá el otro${boolOp === 'resta' ? ' (el que corta)' : ''}. Queda dentro de ${boolA}.`; }

  /* ---------- mouse y teclado ---------- */
  let down = null, ctrlSolo = false;   /* ctrlSolo: se apretó Ctrl y todavía nada más (al soltarlo así, cambia el modo +) */
  dom.addEventListener('pointerdown', e => { if (e.button !== 0) return; down = [e.clientX, e.clientY]; ultE = e; ctrlSolo = false; if (P.hidden) return;
    if (tool === 'empujar') { setRay(e); const o = objetivo(); if (!o) return; if (o.tipo === 'cara' && (mas || e.ctrlKey)) { const c = S.cara(E.solidos[o.id], o.tag); if (c && c.plana) o.mas = true; else msg('El modo + no anda sobre caras curvas: muevo la cara.'); } iniciarArrastre(e, o); }
    else if (tool === 'mover') { setRay(e); const o = operacionMover(e); if (o) iniciarArrastre(e, o); } }, true);
  dom.addEventListener('pointermove', e => { ultE = e; if (arr) { moverArrastre(e); return; } if (!tool || P.hidden) return; setRay(e);
    if (tool === 'empujar') { const o = objetivo(); pintarResalte(o ? { tipo: o.tipo, id: o.id, tag: o.tag } : null); return; }
    if (tool === 'mover') { const k = tocarGizmo(), o = k ? null : objetoBajo(); dom.style.cursor = k ? 'move' : o ? 'pointer' : ''; marcarEnganche(o && selMv && o.id === selMv.id ? agarre(e, o) : null); if (!selMv) pintarContorno(o && o.tipo === 'mvsol' ? o.id : null); despertar(); return; }
    if (tool === 'bool') return;
    if (dib) { ajustarPlano(); const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (c) cur = { pl: dib.pl, host: dib.host, sobre: dib.sobre, ...c }; }
    else { const b = planoBajo(), c = puntoCursor(e, b.pl, null); cur = c ? { ...b, ...c } : null; }
    /* la cara sobre la que se está dibujando queda teñida: se ve en qué plano cae el perfil */
    pintarResalte(cur && cur.host ? { tipo: 'cara', id: cur.host, tag: cur.sobre } : null); pintarGuia(); verMedida(); });
  const arriba = e => { if (arr) { soltarArrastre(e.type === 'pointerup'); down = null; return; } if (!down) return; const movido = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5; down = null; if (movido || e.button !== 0 || !tool || P.hidden) return;
    if (tool === 'linea' || tool === 'rect' || tool === 'circulo') clicDibujo(e); else if (tool === 'bool') clicBool(e); else if (tool === 'mover') { setRay(e); if (!tocarGizmo()) elegirMv(objetoBajo()); } };
  dom.addEventListener('pointerup', arriba); dom.addEventListener('pointercancel', arriba);
  dom.addEventListener('dblclick', () => { if (tool === 'linea' && dib) cerrarLinea(); });
  dom.addEventListener('pointerleave', () => { if (!arr) { lbl.hidden = true; } });
  /* con una herramienta de modelar, el clic no elige piezas */
  { const prev = visor.pick; visor.pick = (h, r) => { if (tool && !P.hidden) return true; return prev ? prev(h, r) : false; }; }
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '') || e.altKey) return; const m3 = document.getElementById('modo-3d'); if (m3 && m3.hidden) return;
    const k = e.key, come = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (k === 'Control') { ctrlSolo = !e.repeat ? true : ctrlSolo; return; } ctrlSolo = false;
    if ((k === 'z' || k === 'Z') && (e.metaKey || e.ctrlKey)) { if (!P.hidden) { come(); deshacer(); } return; } if (e.metaKey || e.ctrlKey) return;
    if (tool && !P.hidden) {
      if (k === 'Tab') { come(); tab(); return; }
      if (/^[0-9.,\-]$/.test(k) || ((k === 'x' || k === 'X' || k === ';' || k === ' ') && tecleo && tool === 'rect')) { come(); tecleo += k === ' ' ? 'x' : k; verMedida(); return; }
      if (k === 'Backspace') { come(); if (tecleo) tecleo = tecleo.slice(0, -1); else if (dib && tool === 'linea' && dib.pts.length > 1) dib.pts.pop(); pintarGuia(); verMedida(); return; }
      if (k === 'Enter') { come(); if (tecleo) aplicarMedida(); else if (tool === 'linea' && dib) cerrarLinea(); return; }
      if (k === 'Escape') { come(); if (arr) soltarArrastre(false); else if (tecleo) { tecleo = ''; verMedida(); } else if (dib) { dib = null; pintarGuia(); verMedida(); } else if (tool === 'mover' && selMv) elegirMv(null); else setTool(''); return; }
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
  const api = { get tool() { return tool; }, setTool, deshacer, get estado() { return E; }, get abierto() { return !P.hidden; }, toggle: v => setOn(v == null ? P.hidden : v), get dibujando() { return !!dib; }, borrarSolido, get mas() { return mas; }, setMas, get boolOp() { return boolOp; }, bool: op => setBool(op), get elegido() { return selMv ? selMv.id : null; }, gizmo: () => ({ c: centroGizmo(), k: GZ.G.scale.x, visible: GZ.G.visible }),
    /* para las pruebas y para armar cosas desde la consola */ cambiar, armado };
  visor.modelar = api; window.__modelar = api; return api;
}
