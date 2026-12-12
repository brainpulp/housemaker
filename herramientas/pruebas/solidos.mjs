/* Pruebas del modelado libre (motor/csg.js y motor/solidos.js), con node y sin navegador:
     node herramientas/pruebas/solidos.mjs
   Cada caso arma un sólido y compara su volumen y su caja con lo que tiene que dar. */
import * as S from '../../motor/solidos.js';
import * as C from '../../motor/csg.js';
let mal = 0; const ok = (c, t, x = '') => { console.log((c ? '  ok  ' : '  MAL ') + t + (x ? '  ' + x : '')); if (!c) mal++; };
const cerca = (a, b, e = 1e-3) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const piso = S.plano([0, 0, 0], [0, 1, 0]);
const rect = (x0, y0, x1, y1) => S.perfil([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const bo = (pl, perfil, extra = {}) => ({ id: 'BO-1', pl, perfil, circ: null, ...extra });
/* cerrado: cada arista de la malla aparece igual cantidad de veces en un sentido que en el otro */
const cerrado = ps => C.aristas(ps).length >= 0 && (() => { const m = new Map(), k = q => q.map(x => Math.round(x * 1e3)).join(','); for (const p of ps) for (let i = 0; i < p.v.length; i++) { const a = k(p.v[i]), b = k(p.v[(i + 1) % p.v.length]); if (a === b) continue; const key = a < b ? a + '>' + b : b + '>' + a; m.set(key, (m.get(key) || 0) + (a < b ? 1 : -1)); } return m; })();

console.log('plano del piso'); { const v = S.ejeV(piso); ok(v[2] === -1 || v[2] === 1, 'v es ±Z', JSON.stringify(v)); const P = S.aMundo(piso, 10, 20, 30), q = S.aPlano(piso, P); ok(cerca(q[0], 10) && cerca(q[1], 20) && cerca(q[2], 30), 'ida y vuelta mundo ↔ plano'); }

console.log('caja 100 × 60 × 40'); let caja;
{ const r = S.extruir(bo(piso, rect(0, 0, 100, 60)), 40, null, 'SO-1'); caja = r.sol; const ps = S.armar(caja), m = S.medidas(ps); ok(cerca(m.vol, 240000), 'volumen', m.vol.toFixed(1)); ok(cerca(m.y, 40) && cerca(m.x, 100) && cerca(m.z, 60), 'caja', [m.x, m.y, m.z].join(' × ')); ok(cerca(m.lo[1], 0), 'apoya en el piso'); }

console.log('tirar la tapa 10 y un costado 20');
{ let r = S.empujar(caja, 'f1|b', [0, 1, 0], 10); ok(cerca(S.medidas(S.armar(r.sol)).vol, 300000), 'tapa +10');
  const c = S.cara(caja, 'f1|s|1'); r = S.empujar(caja, 'f1|s|1', c.n, 20); const m = S.medidas(S.armar(r.sol)); ok(cerca(m.vol, 240000 * 1.2) || cerca(m.vol, 100 * 80 * 40), 'costado +20', m.vol.toFixed(0) + ' · ' + [m.x, m.y, m.z].map(x => x.toFixed(0)).join(' × '));
  r = S.empujar(caja, 'f1|b', [0, 1, 0], -40); ok(!!r.err, 'no deja aplastar a cero', r.err); }

console.log('hueco en la tapa (resta al ras)'); let conHueco;
{ const pl = S.plano([0, 40, 0], [0, 1, 0]); const b = bo(pl, rect(20, 20, 40, 40), { sobre: 'f1|b' });
  b.perfil = rect(20, 20, 40, 40);
  const r = S.extruir(b, -10, caja); conHueco = r.sol; const ps = S.armar(conHueco), m = S.medidas(ps); ok(conHueco.feats[1].op === 'resta', 'hacia adentro resta'); ok(cerca(m.vol, 240000 - 4000), 'volumen', m.vol.toFixed(1)); ok(cerca(m.y, 40), 'no cambia el alto');
  const tags = new Set(ps.map(p => p.tag)); ok(tags.has('f2|a') && tags.has('f2|s|0'), 'el fondo y las paredes del hueco se reconocen');
  /* fondo del hueco: se ve mirando hacia arriba; tirarlo 5 lo hace menos profundo */
  let r2 = S.empujar(conHueco, 'f2|a', [0, 1, 0], 5); ok(cerca(S.medidas(S.armar(r2.sol)).vol, 240000 - 2000), 'fondo del hueco +5');
  /* pasante */
  r2 = S.empujar(conHueco, 'f2|a', [0, 1, 0], -50); ok(cerca(S.medidas(S.armar(r2.sol)).vol, 240000 - 16000), 'hueco pasante');
  /* la tapa sube 10: el hueco va con ella */
  r2 = S.empujar(conHueco, 'f1|b', [0, 1, 0], 10); ok(cerca(S.medidas(S.armar(r2.sol)).vol, 300000 - 4000), 'la tapa sube y el hueco va con ella', S.medidas(S.armar(r2.sol)).vol.toFixed(0)); }

console.log('saliente sobre un costado (suma al ras)');
{ const c = S.cara(caja, 'f1|s|1'); const pl = S.plano(c.contorno[0], c.n); const q = c.contorno.map(P => S.aPlano(pl, P)); const xs = q.map(p => p[0]), ys = q.map(p => p[1]); const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const b = bo(pl, rect(x0 + 10, y0 + 10, x0 + 30, y0 + 30), { sobre: 'f1|s|1' }); const r = S.extruir(b, 15, caja); const ps = S.armar(r.sol), m = S.medidas(ps); ok(r.sol.feats[1].op === 'suma', 'hacia afuera suma'); ok(cerca(m.vol, 240000 + 6000), 'volumen', m.vol.toFixed(1));
  /* pegado al borde: caras coplanares */
  const b2 = bo(pl, rect(x0, y0, x0 + 20, y0 + 20), { sobre: 'f1|s|1' }); const r2 = S.extruir(b2, 15, caja); ok(cerca(S.medidas(S.armar(r2.sol)).vol, 240000 + 6000), 'saliente al ras de dos caras', S.medidas(S.armar(r2.sol)).vol.toFixed(1)); }

console.log('cilindro y agujero redondo');
{ const r = S.extruir({ id: 'BO-2', pl: piso, perfil: null, circ: { c: [0, 0], r: 10 } }, 50, null, 'SO-2'); const V = S.medidas(S.armar(r.sol)).vol, Vp = 0.5 * S.SEG * 100 * Math.sin(2 * Math.PI / S.SEG) * 50; ok(cerca(V, Vp), 'volumen del polígono de ' + S.SEG + ' lados', V.toFixed(1));
  const r2 = S.empujar(r.sol, 'f1|r', [1, 0, 0], 5); ok(cerca(S.medidas(S.armar(r2.sol)).vol, Vp * 2.25), 'radio +5');
  const pl = S.plano([0, 40, 0], [0, 1, 0]); const b = { id: 'BO-3', pl, perfil: null, circ: { c: [50, 30], r: 8 }, sobre: 'f1|b' }; const r3 = S.extruir(b, -100, caja); const Va = 0.5 * S.SEG * 64 * Math.sin(2 * Math.PI / S.SEG) * 40; ok(cerca(S.medidas(S.armar(r3.sol)).vol, 240000 - Va), 'agujero pasante', S.medidas(S.armar(r3.sol)).vol.toFixed(1)); }

console.log('perfil en L (no convexo) y escalón');
{ const L = S.perfil([[0, 0], [60, 0], [60, 20], [20, 20], [20, 50], [0, 50]]); const r = S.extruir(bo(piso, L), 30, null, 'SO-3'); ok(cerca(S.medidas(S.armar(r.sol)).vol, (60 * 20 + 20 * 30) * 30), 'volumen de la L');
  const r2 = S.empujar(r.sol, 'f1|s|2', S.cara(r.sol, 'f1|s|2').n, 10); ok(!r2.err && cerca(S.medidas(S.armar(r2.sol)).vol, (60 * 30 + 20 * 20) * 30), 'correr un lado interior', r2.err || S.medidas(S.armar(r2.sol)).vol.toFixed(0));
  const r3 = S.empujar(r.sol, 'f1|s|2', S.cara(r.sol, 'f1|s|2').n, 40); ok(!!r3.err, 'no deja cruzar el contorno', r3.err);
  ok(S.perfil([[0, 0], [10, 10], [10, 0], [0, 10]]) === null, 'un moño no es perfil'); ok(S.perfil([[0, 0], [10, 0], [10, 10], [0, 10]].reverse()) !== null && S.area(S.perfil([[0, 0], [10, 0], [10, 10], [0, 10]].reverse())) > 0, 'horario → antihorario'); }

console.log('malla cerrada y aristas');
{ const ps = S.armar(conHueco); const m = cerrado(ps); const abiertas = [...m.values()].filter(x => x !== 0).length; console.log('     (aristas sin pareja exacta: ' + abiertas + ' de ' + m.size + '; el BSP deja uniones en T)');
  const E = C.aristas(S.armar(caja)); ok(E.length === 24, 'una caja tiene 12 aristas (cada una desde sus dos caras)', String(E.length));
  const E2 = C.aristas(ps); const largo = E2.reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0); const esperado = 2 * ((100 + 60 + 40) * 4 + 20 * 4 * 2 + 10 * 4); ok(cerca(largo, esperado), 'largo total de aristas de la caja con hueco', largo.toFixed(1) + ' vs ' + esperado); }

console.log(mal ? `\n${mal} prueba(s) MAL` : '\ntodo bien'); process.exit(mal ? 1 : 0);
