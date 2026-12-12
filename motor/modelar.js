/* Modelar (Maxi 12/12/2026): la herramienta para crear geometría desde la pantalla, al estilo SketchUp pero con sólidos separados.
   · Línea, Rectángulo y Círculo dibujan un perfil cerrado («boceto») sobre el piso o sobre cualquier cara plana que esté bajo el cursor.
   · Empujar / tirar: arrastrar un boceto lo extruye (suelto: nace un sólido; sobre la cara de un sólido: hacia afuera le suma, hacia adentro
     le hace un hueco), y arrastrar una cara de un sólido la mueve.
   · Medida exacta: mientras dibujás o después de empujar, escribí el número (cm) y Enter. Rectángulo: «120x60».
   · Nada se pega: cada sólido es una pieza del visor, con su código (SO-01…), su ficha, y se esconde, se corta y se mide como las demás.
   Los datos y la geometría están en solidos.js; acá va la interfaz. Todo queda en la colección «solidos» de la base (un documento por sólido
   o boceto). El panel va en la barra derecha (sección «Modelar»).
   Uso: const MO = initModelar(visor, stage, { pref: 'taller' }); antes de initToolbar, para que la barra de herramientas muestre los botones. */
import * as S from './solidos.js';
import * as N from './nombres.js';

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
  const cache = new Map();   /* id → { key, ps } : el sólido ya armado */
  const armado = sol => { const key = JSON.stringify(sol.feats); let c = cache.get(sol.id); if (!c || c.key !== key) { c = { key, ps: S.armar(sol) }; cache.set(sol.id, c); } return c.ps; };
  const libre = (pre, o) => { let n = 1; while (o[`${pre}-${String(n).padStart(2, '0')}`]) n++; return `${pre}-${String(n).padStart(2, '0')}`; };

  /* ---------- piezas para el visor ---------- */
  visor.proveedores.push(() => Object.values(E.solidos).map(sol => {
    const ps = armado(sol), m = S.medidas(ps), { geo, bordes } = S.geometria(THREE, ps); geo.userData.sol = sol.id;
    const al = N.alias(sol.id), nota = N.nota(sol.id);
    return { id: sol.id, name: al ? `${sol.id} · ${al}` : sol.nombre || sol.id, alias: al, cat: 'solido', geos: [geo], group: 'Sólidos', opt: { color, bordes },
      info: { tipo: 'sólido', sec: `${sol.feats.length} ${sol.feats.length === 1 ? 'prisma' : 'prismas'}`, med: m ? `${fl(m.x)} × ${fl(m.z)} × ${fl(m.y)} alto` : '', fn: (nota ? `<b>Tu nota:</b> ${esc(nota)}<br>` : '') + (m ? `Volumen ${fl(m.vol / 1000)} litros. De ${fl(m.lo[1])} a ${fl(m.hi[1])} de altura. Medidas en cm.` : '') } };
  }));
  const rearmar = () => { visor.rebuild(); pintarBocetos(); lista(); despertar(); };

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
#modo-3d .stage.modelando #view{cursor:crosshair}`; document.head.appendChild(css);
  const bt = document.createElement('button'); bt.className = 'btn'; bt.id = 'modelarTg'; bt.textContent = '✎ Modelar'; bt.title = 'Dibujar perfiles, extruirlos y empujar o tirar caras'; { const tr = document.getElementById('topright'); if (tr) tr.prepend(bt); }
  const P = document.createElement('div'); P.id = 'modPanel'; P.hidden = true; stage.appendChild(P);
  P.innerHTML = `<div class="mh"><b>Modelar</b><span class="mx" id="modX" title="Cerrar">×</span></div>
   <div class="mh2">Herramienta</div>
   <div class="herr"><button class="btn" data-tool="">Seleccionar</button><button class="btn" data-tool="linea">Línea<kbd>L</kbd></button><button class="btn" data-tool="rect">Rectángulo<kbd>R</kbd></button><button class="btn" data-tool="circulo">Círculo<kbd>C</kbd></button><button class="btn" data-tool="empujar" style="grid-column:1/3">Empujar / tirar<kbd>T</kbd></button></div>
   <div class="mhint" id="modHint"></div>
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
    linea: 'Cada clic es un punto, sobre el piso o sobre la cara que tengas debajo. Volvé al primer punto (o Enter) para cerrar el perfil. Escribí un largo y Enter para el tramo en curso. Esc cancela.',
    rect: 'Un clic en una esquina y otro en la opuesta. Después del primer clic podés escribir las medidas: «120x60» y Enter.',
    circulo: 'Un clic en el centro y otro en el borde. Después del primer clic podés escribir el radio y Enter.',
    empujar: 'Arrastrá un boceto para darle volumen, o una cara de un sólido para moverla. Sobre un sólido: hacia afuera suma, hacia adentro hace un hueco. Después de soltar, escribí la medida exacta y Enter.' };
  const msg = t => { const el = q('modMsg'); el.textContent = t || ''; clearTimeout(msgT); if (t) msgT = setTimeout(() => { el.textContent = ''; }, 4500); };
  function setTool(t) { tool = t || ''; dib = null; cur = null; tecleo = ''; soltarArrastre(false); if (tool && P.hidden) setOn(true);
    P.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.tool || '') === tool)); q('modHint').textContent = HINT[tool]; stage.classList.toggle('modelando', !!tool);
    if (tool) { visor.resetSel && visor.resetSel(); dispatchEvent(new CustomEvent('hm:modelar', { detail: tool })); } pintarGuia(); verMedida(); }
  function setOn(v) { P.hidden = !v; bt.setAttribute('aria-pressed', v); if (!v) setTool(''); else lista(); window.__side && window.__side.sync(); }
  bt.addEventListener('click', () => setOn(P.hidden)); q('modX').addEventListener('click', () => setOn(false));
  P.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
  q('modSnap').value = String(snap); q('modSnap').addEventListener('change', e => { snap = +e.target.value; LS.set(pref + '-ajuste', snap); });
  q('modUndo').addEventListener('click', deshacer);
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
  const matPrev = new THREE.MeshStandardMaterial({ color, roughness: .82, flatShading: true, side: THREE.DoubleSide }), linPrev = new THREE.LineBasicMaterial({ color: 0x2a2420 });
  const vaciar = g => { for (const c of [...g.children]) { g.remove(c); if (c.geometry) c.geometry.dispose(); } };
  const relleno = (pl, p, t = 0) => { const pos = []; for (const tri of S.triangular(p)) for (let i = 1; i < tri.length - 1; i++) for (const k of [tri[0], tri[i], tri[i + 1]]) pos.push(...S.aMundo(pl, p[k][0], p[k][1], t)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
  const lineaGeo = (pts, cerrar) => { const pos = []; for (const p of pts) pos.push(...p); if (cerrar && pts.length) pos.push(...pts[0]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
  function pintarBocetos() { vaciar(GB); for (const b of Object.values(E.bocetos)) { const p = S.perfilDe(b); const m = new THREE.Mesh(relleno(b.pl, p), matBo); m.userData.bo = b.id; GB.add(m); const l = new THREE.Line(lineaGeo(p.map(x => S.aMundo(b.pl, x[0], x[1])), true), linBo); l.userData.borde = true; GB.add(l); } despertar(); }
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
  function planoBajo() { const h = tocar(false); if (h) { let sobre = null, host = null, n = h.n; if (h.tag) { const c = S.cara(E.solidos[h.id], h.tag); if (c && c.plana) { host = h.id; sobre = h.tag; n = S.mul(c.n, Math.sign(S.dot(c.n, h.n)) || 1); } } return { pl: S.plano(h.point, n), host, sobre }; } return { pl: PISO, host: null, sobre: null }; }
  const pantalla = P3 => { const v = V3(P3).project(visor.camera), r = dom.getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height, v.z]; };
  /* vértices conocidos que caen en el plano: esquinas de los prismas de los sólidos y de los bocetos */
  function vertices(pl) { const out = [], ver = P3 => { const c = S.aPlano(pl, P3); if (Math.abs(c[2]) < 1e-3) out.push([c[0], c[1]]); };
    for (const s of Object.values(E.solidos)) for (const f of s.feats) { if (f.circ) { ver(S.aMundo(f.pl, f.circ.c[0], f.circ.c[1], f.a)); ver(S.aMundo(f.pl, f.circ.c[0], f.circ.c[1], f.b)); continue; } for (const p of f.perfil) { ver(S.aMundo(f.pl, p[0], p[1], f.a)); ver(S.aMundo(f.pl, p[0], p[1], f.b)); } }
    for (const b of Object.values(E.bocetos)) { if (b.circ) ver(S.aMundo(b.pl, b.circ.c[0], b.circ.c[1])); else for (const p of b.perfil) ver(S.aMundo(b.pl, p[0], p[1])); }
    return out; }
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
    const k = Math.max(2, visor.camera.position.distanceTo(V3(W(cur.p))) * .012); add([W([cur.p[0] - k, cur.p[1]]), W([cur.p[0] + k, cur.p[1]])], linU); add([W([cur.p[0], cur.p[1] - k]), W([cur.p[0], cur.p[1] + k])], linV);
    if (cur.vert) { const s = k * .45; add([[-s, -s], [s, -s], [s, s], [-s, s]].map(d => W([cur.p[0] + d[0], cur.p[1] + d[1]])), linV, true); }
    if (dib) { if (tool === 'linea') { if (dib.pts.length > 1) add(dib.pts.map(W), linG); add([W(dib.pts[dib.pts.length - 1]), W(cur.p)], cur.eje === 'u' ? linU : cur.eje === 'v' ? linV : linG); }
      if (tool === 'rect') { const a = dib.pts[0], b = cur.p; add([a, [b[0], a[1]], b, [a[0], b[1]]].map(W), linG, true); }
      if (tool === 'circulo') { const c = dib.pts[0], r = Math.hypot(cur.p[0] - c[0], cur.p[1] - c[1]); if (r > 1e-6) add(S.circulo(c, r).map(W), linG, true); add([W(c), W(cur.p)], linG); } }
    despertar(); }
  /* la medida en curso, como texto */
  function medidaActual() { if (arr) return fl(Math.abs(arr.d)); if (!dib || !cur) return ''; const a = dib.pts[dib.pts.length - 1], b = cur.p;
    if (tool === 'linea') return fl(Math.hypot(b[0] - a[0], b[1] - a[1])); if (tool === 'rect') return `${fl(Math.abs(b[0] - a[0]))} × ${fl(Math.abs(b[1] - a[1]))}`; if (tool === 'circulo') return `r ${fl(Math.hypot(b[0] - a[0], b[1] - a[1]))}`; return ''; }
  let ultE = null; function verMedida() { const t = tecleo || medidaActual(); const el = q('modMed'); if (document.activeElement !== el) el.value = tecleo || (t ? t.replace(/^r /, '') : '');
    if (!t || !ultE || !tool) { lbl.hidden = true; return; } const r = stage.getBoundingClientRect(); lbl.hidden = false; lbl.textContent = tecleo ? tecleo + ' ↵' : t; lbl.classList.toggle('tecleo', !!tecleo); lbl.style.left = (ultE.clientX - r.left) + 'px'; lbl.style.top = (ultE.clientY - r.top) + 'px'; }
  function crearBoceto(d, perfil, circ) { const p = circ ? null : S.perfil(perfil); if (!circ && !p) { msg('Ese contorno no cierra o se cruza: no se puede usar.'); return false; }
    if (circ && circ.r < S.MIN) return false; let id; cambiar(s => { id = libre('BO', s.bocetos); s.bocetos[id] = { id, pl: d.pl, perfil: p, circ: circ || null, host: d.host || null, sobre: d.sobre || null }; });
    msg(`${id} listo. Con Empujar / tirar (T) le das volumen.`); return true; }
  function clicDibujo(e) { setRay(e);
    if (!dib) { const b = planoBajo(), c = puntoCursor(e, b.pl, null); if (!c) return; dib = { ...b, pts: [c.p] }; cur = { ...b, ...c }; tecleo = ''; pintarGuia(); verMedida(); return; }
    const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (!c) return; ponerPunto(c.p); }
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
    } else if (tool === 'empujar' && ultimo) { const d = num(t); if (d == null || d === 0) msg('Escribí la distancia en cm.'); else { const u = ultimo; E = JSON.parse(u.antes); hist.pop(); const ok = empujarYa(u, Math.sign(u.d) * Math.abs(d) * (d < 0 ? -1 : 1)); if (!ok) { E = JSON.parse(u.despues); hist.push(u.antes); rearmar(); } } }
    else if (t) msg(tool ? 'Primero marcá un punto.' : 'Elegí una herramienta.');
    verMedida(); }

  /* ---------- empujar / tirar ---------- */
  /* qué hay bajo el cursor para empujar: un boceto o una cara de un sólido */
  function objetivo() { const b = tocarBoceto(), h = tocar(true); if (b && (!h || b.dist <= h.dist + .6)) return { tipo: 'bo', id: b.id, point: b.point, n: E.bocetos[b.id].pl.n }; if (h && h.tag) return { tipo: 'cara', id: h.id, tag: h.tag, point: h.point, n: h.n }; return null; }
  /* aplica un empuje de distancia d sobre el estado actual; devuelve el estado nuevo de las piezas tocadas o { err } */
  function calcular(o, d) { if (o.tipo === 'bo') { const b = E.bocetos[o.id], host = b.host && b.sobre ? E.solidos[b.host] : null; return S.extruir(b, d, host, host ? null : libre('SO', E.solidos)); } return S.empujar(E.solidos[o.id], o.tag, o.n, d); }
  function empujarYa(o, d) { const r = calcular(o, d); if (r.err) { msg(r.err); return false; } const antes = JSON.stringify(E);
    cambiar(s => { s.solidos[r.sol.id] = r.sol; if (o.tipo === 'bo') delete s.bocetos[o.id]; });
    ultimo = { ...o, d, antes, despues: JSON.stringify(E) }; if (o.tipo === 'bo') ultimo = { ...ultimo, bo: true }; return true; }
  function previa(r) { vaciar(GP); if (!r || r.err) return; const { geo, bordes } = S.geometria(THREE, S.armar(r.sol)); GP.add(new THREE.Mesh(geo, matPrev)); GP.add(new THREE.LineSegments(bordes, linPrev)); }
  const parte = id => visor.parts.find(x => x.id === id);
  function soltarArrastre(confirmar) { if (!arr) return; const a = arr; arr = null; visor.controls.enabled = a.ctl; vaciar(GP); const p = a.oculta && parte(a.oculta); if (p) p.grp.visible = true;
    if (confirmar && Math.abs(a.d) >= S.MIN) { if (!empujarYa(a.o, a.d)) despertar(); } else despertar(); verMedida(); }
  function moverArrastre(e) { if (!arr) return; setRay(e); const a = arr;
    /* punto del eje más cercano al rayo del mouse */
    const o = V3(a.o.point), n = V3(a.o.n), w = o.clone().sub(ray.ray.origin), b = n.dot(ray.ray.direction), den = 1 - b * b; if (den < 1e-6) return;
    let d = (b * w.dot(ray.ray.direction) - w.dot(n)) / den - a.d0; if (a.d0 === null) { a.d0 = d; d = 0; }
    d = red(d); if (d === a.d) return; a.d = d; const r = Math.abs(d) >= S.MIN ? calcular(a.o, d) : null;
    if (r && r.err) { msg(r.err); return; } previa(r); const p = a.oculta && parte(a.oculta); if (p) p.grp.visible = !r; despertar(); verMedida(); }

  /* ---------- mouse y teclado ---------- */
  let down = null;
  dom.addEventListener('pointerdown', e => { if (e.button !== 0) return; down = [e.clientX, e.clientY]; ultE = e;
    if (tool !== 'empujar' || P.hidden) return; setRay(e); const o = objetivo(); if (!o) return;
    const b = o.tipo === 'bo' ? E.bocetos[o.id] : null;
    arr = { o, d: 0, d0: null, ctl: visor.controls.enabled, oculta: o.tipo === 'cara' ? o.id : b && b.host && b.sobre ? b.host : null }; visor.controls.enabled = false; tecleo = ''; ultimo = null; pintarResalte(null);
    try { dom.setPointerCapture(e.pointerId); } catch (_) {} moverArrastre(e); }, true);
  dom.addEventListener('pointermove', e => { ultE = e; if (arr) { moverArrastre(e); return; } if (!tool || P.hidden) return; setRay(e);
    if (tool === 'empujar') { const o = objetivo(); pintarResalte(o ? { tipo: o.tipo, id: o.id, tag: o.tag } : null); return; }
    if (dib) { const c = puntoCursor(e, dib.pl, dib.pts[dib.pts.length - 1]); if (c) cur = { pl: dib.pl, host: dib.host, sobre: dib.sobre, ...c }; }
    else { const b = planoBajo(), c = puntoCursor(e, b.pl, null); cur = c ? { ...b, ...c } : null; }
    pintarGuia(); verMedida(); });
  const arriba = e => { if (arr) { soltarArrastre(e.type === 'pointerup'); down = null; return; } if (!down) return; const movido = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5; down = null; if (movido || e.button !== 0 || !tool || P.hidden) return;
    if (tool === 'linea' || tool === 'rect' || tool === 'circulo') clicDibujo(e); };
  dom.addEventListener('pointerup', arriba); dom.addEventListener('pointercancel', arriba);
  dom.addEventListener('dblclick', () => { if (tool === 'linea' && dib) cerrarLinea(); });
  dom.addEventListener('pointerleave', () => { if (!arr) { lbl.hidden = true; } });
  /* con una herramienta de modelar, el clic no elige piezas */
  { const prev = visor.pick; visor.pick = (h, r) => { if (tool && !P.hidden) return true; return prev ? prev(h, r) : false; }; }
  addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '') || e.altKey) return; const m3 = document.getElementById('modo-3d'); if (m3 && m3.hidden) return;
    const k = e.key, come = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if ((k === 'z' || k === 'Z') && (e.metaKey || e.ctrlKey)) { if (!P.hidden) { come(); deshacer(); } return; } if (e.metaKey || e.ctrlKey) return;
    if (tool && !P.hidden) {
      if (/^[0-9.,\-]$/.test(k) || ((k === 'x' || k === 'X' || k === ';' || k === ' ') && tecleo && tool === 'rect')) { come(); tecleo += k === ' ' ? 'x' : k; verMedida(); return; }
      if (k === 'Backspace') { come(); if (tecleo) tecleo = tecleo.slice(0, -1); else if (dib && tool === 'linea' && dib.pts.length > 1) dib.pts.pop(); pintarGuia(); verMedida(); return; }
      if (k === 'Enter') { come(); if (tecleo) aplicarMedida(); else if (tool === 'linea' && dib) cerrarLinea(); return; }
      if (k === 'Escape') { come(); if (arr) soltarArrastre(false); else if (tecleo) { tecleo = ''; verMedida(); } else if (dib) { dib = null; pintarGuia(); verMedida(); } else setTool(''); return; } }
    if ((k === 'Delete' || k === 'Backspace') && !tool && visor.selected && E.solidos[visor.selected]) { come(); const id = visor.selected; visor.resetSel(); borrarSolido(id); return; }
    if (atajos && !e.repeat && !tecleo) { const t = { l: 'linea', r: 'rect', c: 'circulo', t: 'empujar' }[k.toLowerCase()]; if (t && !(m3 && m3.querySelector('#edPanel:not([hidden])'))) { come(); setTool(tool === t ? '' : t); } } }, true);

  /* la barra derecha adopta el panel */
  const enganchar = () => { if (window.__side && window.__side.add) { window.__side.add('mod', 'Modelar', P, () => !P.hidden, () => setOn(false)); return true; } return false; };
  if (!enganchar()) { let n = 0; const t = setInterval(() => { if (enganchar() || ++n > 40) clearInterval(t); }, 250); }
  N.onChange && N.onChange(() => lista());
  setTool(''); pintarBocetos();
  const api = { get tool() { return tool; }, setTool, deshacer, get estado() { return E; }, get abierto() { return !P.hidden; }, toggle: v => setOn(v == null ? P.hidden : v), get dibujando() { return !!dib; }, borrarSolido,
    /* para las pruebas y para armar cosas desde la consola */ cambiar, armado };
  visor.modelar = api; window.__modelar = api; return api;
}
