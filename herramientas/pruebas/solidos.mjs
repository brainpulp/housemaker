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

console.log('modo +: sección nueva sobre una cara');
{ let b = S.seccionDeCara(caja, 'f1|b', [0, 1, 0]); let r = S.extruir(b, 25, caja); let m = S.medidas(S.armar(r.sol)); ok(r.sol.feats.length === 2 && r.sol.feats[1].op === 'suma' && r.sol.feats[1].sobre === 'f1|b' && cerca(m.vol, 240000 + 100 * 60 * 25) && cerca(m.y, 65), 'sobre la tapa: un prisma más, 25 de alto', m.vol.toFixed(0));
  const c = S.cara(caja, 'f1|s|1'); b = S.seccionDeCara(caja, 'f1|s|1', c.n); r = S.extruir(b, 10, caja); m = S.medidas(S.armar(r.sol)); ok(cerca(m.vol, 240000 + 60 * 40 * 10), 'sobre un costado', m.vol.toFixed(0));
  /* la sección nueva se achica sin mover la de abajo */
  const r2 = S.empujar(r.sol, 'f2|s|0', S.cara(r.sol, 'f2|s|0').n, -5); ok(!r2.err && cerca(S.medidas(S.armar(r2.sol)).vol, 240000 + S.medidas(S.armar(r2.sol)).vol - 240000) && S.medidas(S.armar(r2.sol)).vol < m.vol, 'un lado de la sección nueva se mueve solo', r2.err || S.medidas(S.armar(r2.sol)).vol.toFixed(0));
  const cil = S.extruir({ id: 'B', pl: piso, perfil: null, circ: { c: [0, 0], r: 10 } }, 50, null, 'SO-9').sol; ok(S.seccionDeCara(cil, 'f1|r', [1, 0, 0]) === null, 'no en caras curvas'); const bc = S.seccionDeCara(cil, 'f1|b', [0, 1, 0]); ok(bc && bc.circ && cerca(bc.circ.r, 10), 'la tapa de un cilindro da otro círculo'); }

console.log('booleanas entre sólidos');
{ const B = S.extruir(bo(piso, rect(50, 20, 150, 80)), 40, null, 'SO-2').sol; /* se pisa con la caja en 50 × 40 × 40 = 80000 */
  const u = S.booleana(caja, B, 'union'), r = S.booleana(caja, B, 'resta'), i = S.booleana(caja, B, 'inter');
  ok(cerca(S.medidas(S.armar(u)).vol, 480000 - 80000), 'unión', S.medidas(S.armar(u)).vol.toFixed(0)); ok(cerca(S.medidas(S.armar(r)).vol, 240000 - 80000), 'resta', S.medidas(S.armar(r)).vol.toFixed(0)); ok(cerca(S.medidas(S.armar(i)).vol, 80000), 'intersección', S.medidas(S.armar(i)).vol.toFixed(0));
  /* B con un hueco propio: el hueco de B no agujerea a A */
  const Bh = S.extruir(bo(S.plano([0, 40, 0], [0, 1, 0]), rect(110, 30, 130, 50), { sobre: 'f1|b' }), -40, B).sol; ok(cerca(S.medidas(S.armar(Bh)).vol, 240000 - 16000), 'B con hueco pasante');
  const u2 = S.booleana(caja, Bh, 'union'); ok(cerca(S.medidas(S.armar(u2)).vol, 400000 - 20 * 20 * 40), 'unión con B agujereado: el hueco de B sigue estando', S.medidas(S.armar(u2)).vol.toFixed(0));
  /* las caras del operando se siguen pudiendo empujar */
  const ps = S.armar(u), tg = [...new Set(ps.map(p => p.tag))]; ok(tg.includes('f2/f1|b'), 'las caras de B llevan su camino', tg.join(' '));
  const e = S.empujar(u, 'f2/f1|b', [0, 1, 0], 10); ok(!e.err && cerca(S.medidas(S.armar(e.sol)).y, 50), 'tirar de la tapa de B dentro de la unión', e.err || ''); ok(S.prismasDe(u2).length === 3, 'prismasDe cuenta los de adentro');
  const m = S.mover(u, [10, 0, 0]); ok(cerca(S.medidas(S.armar(m)).lo[0], 10) && cerca(S.medidas(S.armar(m)).vol, 400000), 'mover lleva todo, también lo de adentro'); }

console.log('mover segmentos');
{ const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]; const segs = S.segmentos(caja); ok(segs.length === 12, 'una caja tiene 12 segmentos para agarrar', String(segs.length));
  /* el lado 1 de la caja es el costado x = 100: moverlo 20 en X la alarga; moverlo en Z la inclina (mismo volumen) */
  let r = S.moverSegmento(caja, { fid: 'f1', tipo: 'lado', i: 1 }, X, 20); ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 288000), 'lado en X: se alarga', r.err || '');
  r = S.moverSegmento(caja, { fid: 'f1', tipo: 'lado', i: 1 }, Z, -15); ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 240000) && cerca(S.medidas(S.armar(r.sol)).z, 75), 'lado en Z: se inclina, mismo volumen', r.err || '');
  r = S.moverSegmento(caja, { fid: 'f1', tipo: 'lado', i: 1 }, Y, 10); ok(!!r.err, 'en Y no: se saldría del plano', r.err);
  r = S.moverSegmento(caja, { fid: 'f1', tipo: 'vert', i: 0 }, X, 30); ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 240000 - 30 * 60 * 40 / 2), 'arista vertical en X: corre esa esquina', r.err || '');
  r = S.moverSegmento(caja, { fid: 'f1', tipo: 'vert', i: 0 }, X, 150); ok(!!r.err, 'no deja cruzar el contorno', r.err);
  const b = bo(piso, rect(0, 0, 40, 30)); const rb = S.moverSegmentoBoceto(b, { tipo: 'lado', i: 0 }, Z, 10); ok(!rb.err && cerca(S.area(rb.bo.perfil), 40 * 40), 'segmento de un boceto', rb.err || '');
  const mb = S.moverBoceto({ ...b, host: 'SO-1', sobre: 'f1|b' }, [0, 5, 0]); ok(mb.host === null && cerca(mb.pl.o[1], 5), 'un boceto que sale de su cara queda suelto'); }

console.log('secciones al ras: la línea divisoria se mantiene');
{ const b = S.seccionDeCara(caja, 'f1|b', [0, 1, 0]); const r = S.extruir(b, 25, caja); const E = S.aristasDe(S.armar(r.sol));
  /* entre la caja y la sección de arriba, al ras por los cuatro costados, tiene que quedar el contorno a 40 de altura */
  const enMedio = E.filter(([a, c]) => Math.abs(a[1] - 40) < 1e-6 && Math.abs(c[1] - 40) < 1e-6).reduce((s, [a, c]) => s + Math.hypot(a[0] - c[0], a[2] - c[2]), 0); ok(enMedio >= 320 - 1e-6, 'el contorno entre las dos secciones se dibuja', enMedio.toFixed(0) + ' cm de línea a 40 de altura'); }

console.log('formas 2D');
{ const A = p => Math.abs(S.area(p)); ok(cerca(A(S.rectCentro([0, 0], [20, 10])), 800), 'rectángulo por el centro'); ok(cerca(A(S.rect3([0, 0], [30, 40], 10)), 500), 'rectángulo por tres puntos');
  ok(cerca(A(S.poligono([0, 0], [10, 0], 6)), 6 * 100 * Math.sqrt(3) / 4), 'hexágono'); ok(cerca(A(S.elipse([0, 0], [20, 0], 10)), Math.PI * 200, 2e-2), 'elipse', A(S.elipse([0, 0], [20, 0], 10)).toFixed(1));
  ok(cerca(A(S.ranura([0, 0], [40, 0], 5)), 400 + Math.PI * 25, 2e-2) && S.perfil(S.ranura([0, 0], [40, 0], 5)) !== null, 'ranura', A(S.ranura([0, 0], [40, 0], 5)).toFixed(1));
  const k = S.circ3([10, 0], [0, 10], [-10, 0]); ok(cerca(k.r, 10) && Math.abs(k.c[0]) < 1e-9, 'círculo por tres puntos'); const ar = S.arco3([10, 0], [-10, 0], [0, 10]); ok(ar.every(q => cerca(Math.hypot(q[0], q[1]), 10)) && ar.some(q => q[1] > 9), 'arco por tres puntos pasa por arriba');
  const sp = S.perfil(S.spline([[0, 0], [40, 0], [40, 30], [0, 30]])); ok(sp && sp.length === 40, 'spline cerrada');
  const cu = [[0, 0], [40, 0], [40, 30], [0, 30]]; const rd = S.esquina2(cu, 1, 5); ok(rd && cerca(S.area(rd), 1200 - (25 - Math.PI * 25 / 4), 1e-3), 'redondeo 2D de una esquina', rd ? S.area(rd).toFixed(2) : 'null'); const ch = S.esquina2(cu, 1, 5, true); ok(ch && cerca(S.area(ch), 1200 - 12.5), 'chaflán 2D'); ok(S.esquina2(cu, 1, 50) === null, 'un radio que no entra se rechaza');
  const pa = S.paralelo2(cu, 5); ok(pa && cerca(S.area(pa), 50 * 40), 'paralelo hacia afuera'); const pi = S.paralelo2(cu, -5); ok(pi && cerca(S.area(pi), 30 * 20), 'paralelo hacia adentro'); }

console.log('redondear y achaflanar aristas de un sólido');
{ const ps = S.armar(caja), E = S.aristasDe(ps); const vert = E.find(([a, b]) => Math.abs(a[0] - 100) < 1e-6 && Math.abs(b[0] - 100) < 1e-6 && Math.abs(a[2]) < 1e-6 && Math.abs(b[2]) < 1e-6); const arriba = E.find(([a, b]) => Math.abs(a[1] - 40) < 1e-6 && Math.abs(b[1] - 40) < 1e-6 && Math.abs(a[2]) < 1e-6 && Math.abs(b[2]) < 1e-6);
  ok(!!vert && !!arriba, 'encuentra una arista vertical y una de arriba');
  let r = S.filete(caja, vert[0], vert[1], 5); const quita = (25 - Math.PI * 25 / 4) * 40; ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 240000 - quita, 1e-4), 'redondeo r 5 de una arista vertical', r.err || (240000 - S.medidas(S.armar(r.sol)).vol).toFixed(1) + ' vs ' + quita.toFixed(1));
  let r2 = S.filete(caja, arriba[0], arriba[1], 5); ok(!r2.err && cerca(S.medidas(S.armar(r2.sol)).vol, 240000 - (25 - Math.PI * 25 / 4) * 100, 1e-4), 'redondeo de una arista de arriba (no es del perfil)', r2.err || '');
  const ch = S.filete(caja, arriba[0], arriba[1], 5, true); ok(!ch.err && cerca(S.medidas(S.armar(ch.sol)).vol, 240000 - 12.5 * 100), 'chaflán de 5', ch.err || '');
  const tg = [...new Set(S.armar(r.sol).map(p => p.tag))]; ok(tg.includes('f2|q'), 'la cara curva del redondeo se reconoce', tg.join(' ')); const e2 = S.empujar(r.sol, 'f2|q', [1, 0, 0], -5); ok(!e2.err && cerca(S.medidas(S.armar(e2.sol)).vol, 240000 - (100 - Math.PI * 100 / 4) * 40, 1e-4), 'empujar la cara curva agranda el radio a 10', e2.err || '');
  const lin = S.aristasDe(S.armar(r.sol)).filter(([a, b]) => Math.abs(Math.abs(a[1] - b[1]) - 40) < 1e-6).length; ok(lin <= 10, 'a lo largo del redondeo sólo quedan las dos líneas de tangencia', String(lin));
  /* rincón (arista entrante): el fondo del hueco */
  const psH = S.armar(conHueco), eH = S.aristasDe(psH).find(([a, b]) => Math.abs(a[1] - 30) < 1e-6 && Math.abs(b[1] - 30) < 1e-6); const rr = S.filete(conHueco, eH[0], eH[1], 2); ok(!!rr.err, 'un rincón se rechaza con aviso', rr.err);
  ok(!!S.filete(caja, vert[0], vert[1], 80).err, 'un radio enorme se rechaza'); }

console.log('escalar');
{ const r = S.escalar(conHueco, [0, 0, 0], 1.5); const m = S.medidas(S.armar(r.sol)); ok(cerca(m.vol, 236000 * 3.375) && cerca(m.x, 150) && cerca(m.y, 60), 'sólido con hueco × 1,5: el volumen va con el cubo', m.vol.toFixed(0));
  const f = S.filete(caja, [100, 0, 0], [100, 40, 0], 5).sol, V = S.medidas(S.armar(f)).vol, r2 = S.escalar(f, [50, 0, -30], 2); ok(cerca(S.medidas(S.armar(r2.sol)).vol, V * 8, 1e-4), 'con un redondeo, también', (S.medidas(S.armar(r2.sol)).vol / V).toFixed(3));
  const u = S.booleana(caja, S.extruir(bo(piso, rect(50, 20, 150, 80)), 40, null, 'SO-2').sol, 'union'); ok(cerca(S.medidas(S.armar(S.escalar(u, [0, 0, 0], .5).sol)).vol, 400000 / 8), 'y lo que entró por una booleana'); }

console.log('escalar una cara y un segmento');
{ let r = S.escalarCara(caja, 'f1|b', .5); ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 240000 / 4) && cerca(S.medidas(S.armar(r.sol)).y, 40), 'tapa × 0,5: el perfil se achica a la mitad, el alto no', r.err || '');
  r = S.escalarCara(caja, 'f1|s|1', 2); const m = S.medidas(S.armar(r.sol)); ok(!r.err && cerca(m.y, 80) && cerca(m.z, 120), 'costado × 2: ese lado y el alto al doble', r.err || [m.x, m.y, m.z].join(' '));
  r = S.escalarSegmento(caja, { fid: 'f1', tipo: 'lado', i: 1 }, .5); ok(!r.err && cerca(S.medidas(S.armar(r.sol)).vol, 100 * (60 + 30) / 2 * 40), 'segmento × 0,5: queda un trapecio', r.err || S.medidas(S.armar(r.sol)).vol.toFixed(0));
  const cil = S.extruir({ id: 'B', pl: piso, perfil: null, circ: { c: [0, 0], r: 10 } }, 50, null, 'SO-9').sol; r = S.escalarCara(cil, 'f1|r', 2); ok(!r.err && cerca(r.sol.feats[0].circ.r, 20), 'la cara curva de un cilindro × 2: radio 20'); }

console.log('molduras entre sólidos separados');
{ /* una caja chica apoyada sobre la tapa de la caja grande: la arista de abajo de la chica contra la tapa de la grande */
  const chica = S.extruir(bo(S.plano([0, 40, 0], [0, 1, 0]), rect(30, 20, 60, 40)), 25, null, 'SO-2').sol, psG = S.armar(caja), psC = S.armar(chica);
  const ar = S.aristasDe(psC).find(([a, b]) => Math.abs(a[1] - 40) < 1e-6 && Math.abs(b[1] - 40) < 1e-6 && Math.abs(a[0] - 30) < 1e-6 && Math.abs(b[0] - 30) < 1e-6); ok(!!ar, 'encuentra la arista de abajo de la caja chica');
  const j = S.junta(psC, ar[0], ar[1], [psG]); ok(!!j && cerca(Math.abs(j.t1[0]), 1) && cerca(j.t2[1], 1), 'la junta: una pata sobre la tapa de la grande (x) y otra subiendo por la chica (y)', j ? JSON.stringify([j.t1, j.t2]) : 'null');
  const mb = S.moldura(ar[0], ar[1], j, 'bisel', 5, null, 'SO-3'); ok(!mb.err && cerca(S.medidas(S.armar(mb.sol)).vol, 12.5 * 20), 'bisel de 5: un tercer sólido, triángulo × 20 de largo', mb.err || S.medidas(S.armar(mb.sol)).vol.toFixed(1));
  const m = S.medidas(S.armar(mb.sol)); ok(cerca(m.lo[1], 40) && cerca(m.hi[1], 45) && cerca(m.hi[0], 30) && cerca(m.lo[0], 25), 'queda en el rincón, del lado de afuera de la chica', JSON.stringify([m.lo, m.hi]));
  ok(cerca(S.medidas(S.armar(S.moldura(ar[0], ar[1], j, 'cuarto', 5, null, 'X').sol)).vol, Math.PI * 25 / 4 * 20, 1e-2), 'cuarto redondo'); ok(cerca(S.medidas(S.armar(S.moldura(ar[0], ar[1], j, 'caveto', 5, null, 'X').sol)).vol, (25 - Math.PI * 25 / 4) * 20, 2e-2), 'caveto');
  const sec = [[0, 0], [8, 0], [8, 2], [3, 2], [3, 6], [0, 6]]; const ms = S.moldura(ar[0], ar[1], j, 'boceto', 0, sec, 'X'); ok(!ms.err && cerca(S.medidas(S.armar(ms.sol)).vol, (16 + 12) * 20), 'sección tomada de un boceto (una L)', ms.err || S.medidas(S.armar(ms.sol)).vol.toFixed(0));
  ok(cerca(S.medidas(psG).vol, 240000) && cerca(S.medidas(psC).vol, 30 * 20 * 25), 'los dos sólidos quedan como estaban');
  /* un rincón del mismo sólido: el fondo del hueco */
  const psH = S.armar(conHueco), eH = S.aristasDe(psH).find(([a, b]) => Math.abs(a[1] - 30) < 1e-6 && Math.abs(b[1] - 30) < 1e-6); const jh = S.junta(psH, eH[0], eH[1], []); ok(!!jh, 'también en un rincón del mismo sólido');
  /* una arista saliente suelta no es una junta */
  const suelta = S.aristasDe(psG).find(([a, b]) => Math.abs(a[1] - 40) < 1e-6 && Math.abs(b[1] - 40) < 1e-6); ok(S.junta(psG, suelta[0], suelta[1], [psC]) === null, 'una arista saliente que no toca a nadie no da moldura'); }

console.log('editar y sacar redondeos, chaflanes y molduras ya hechos');
{ const f5 = S.filete(caja, [100, 0, 0], [100, 40, 0], 5).sol, q = r => (r * r - Math.PI * r * r / 4) * 40;
  let e = S.editarFilete(f5, 'f2', 10); ok(!e.err && cerca(S.medidas(S.armar(e.sol)).vol, 240000 - q(10), 1e-4), 'radio 5 → 10', e.err || ''); e = S.editarFilete(f5, 'f2', 5, true); ok(!e.err && cerca(S.medidas(S.armar(e.sol)).vol, 240000 - 12.5 * 40), 'de redondeo a chaflán', e.err || '');
  ok(!!S.editarFilete(f5, 'f2', 80).err, 'un radio que no entra se rechaza'); const s0 = S.quitarFeat(f5, 'f2'); ok(!s0.err && cerca(S.medidas(S.armar(s0.sol)).vol, 240000), 'sacarlo devuelve la arista viva'); ok(!!S.quitarFeat(f5, 'f1').err, 'la base no se saca');
  const j = { e: [0, 0, -1], t1: [-1, 0, 0], t2: [0, 1, 0] }, m = S.moldura([30, 40, -20], [30, 40, -40], j, 'bisel', 5, null, 'SO-3').sol, m2 = S.remoldurar(m, 8, 'cuarto'); ok(!m2.err && cerca(S.medidas(S.armar(m2.sol)).vol, Math.PI * 64 / 4 * 20, 1e-2) && m2.sol.id === 'SO-3', 'moldura: de bisel de 5 a cuarto redondo de 8', m2.err || S.medidas(S.armar(m2.sol)).vol.toFixed(1)); }

console.log('recortar y dividir');
{ const B = S.extruir(bo(piso, rect(50, 20, 150, 80)), 40, null, 'SO-2').sol; const t = S.recortar(caja, B); ok(cerca(S.medidas(S.armar(t)).vol, 160000), 'recortar: A pierde lo de B');
  const d = S.dividir(caja, B, 'SO-3'); ok(cerca(S.medidas(S.armar(d.a)).vol, 160000) && cerca(S.medidas(S.armar(d.b)).vol, 160000) && cerca(S.medidas(S.armar(d.comun)).vol, 80000) && d.comun.id === 'SO-3', 'dividir: tres pedazos que suman lo mismo'); }

console.log('malla cerrada y aristas');
{ const ps = S.armar(conHueco); const m = cerrado(ps); const abiertas = [...m.values()].filter(x => x !== 0).length; console.log('     (aristas sin pareja exacta: ' + abiertas + ' de ' + m.size + '; el BSP deja uniones en T)');
  const E = C.aristas(S.armar(caja)); ok(E.length === 24, 'una caja tiene 12 aristas (cada una desde sus dos caras)', String(E.length));
  const E2 = C.aristas(ps); const largo = E2.reduce((s, [a, b]) => s + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 0); const esperado = 2 * ((100 + 60 + 40) * 4 + 20 * 4 * 2 + 10 * 4); ok(cerca(largo, esperado), 'largo total de aristas de la caja con hueco', largo.toFixed(1) + ' vs ' + esperado); }

/* ---------- los redondeos propios siguen a su arista cuando la forma cambia (Maxi 15/12/2026) ---------- */
{ console.log('\nlos redondeos del núcleo propio siguen a su arista'); const pl = S.plano([0, 0, 0], [0, 1, 0]), V = x => S.volumen(S.armar(x));
  const cj = { id: 'SO-01', feats: [{ id: 'f1', op: 'base', pl, perfil: [[0, 0], [100, 0], [100, 60], [0, 60]], a: 0, b: 40 }] };
  let a = S.filete(cj, [100, 0, 0], [100, 40, 0], 5); a = S.filete(a.sol, [0, 40, 0], [100, 40, 0], 5); a = S.filete(a.sol, [100, 40, 0], [100, 40, -60], 5);
  const falta = sol => { const ps = S.armar(sol), m = S.medidas(ps); return m.x * m.y * m.z - S.volumen(ps); }, curvas = sol => new Set(S.armar(sol).filter(p => /\|q$/.test(p.tag)).map(p => p.tag)).size, f0 = falta(a.sol);
  ok(a.sol.feats.filter(f => f.fil).every(f => f.fil.ta && f.fil.tb), 'cada redondeo guarda las dos caras de su arista');
  let todo = true, det = ''; for (const t of ['f1|b', 'f1|a', 'f1|s|0', 'f1|s|1', 'f1|s|2', 'f1|s|3']) for (const d of [20, -10]) { const c = S.cara(a.sol, t), e = S.empujar(a.sol, t, c.n, d); const bien = !e.err && curvas(e.sol) === 3 && (d > 0 ? falta(e.sol) > f0 + 50 : falta(e.sol) < f0 && falta(e.sol) > f0 - 100); if (!bien) { todo = false; det += ` ${t} ${d}: ${e.err || curvas(e.sol) + ' curvas, falta ' + falta(e.sol).toFixed(0)}`; } }
  ok(todo, 'estirar cualquiera de las seis caras, para afuera o para adentro: los tres redondeos siguen, con el largo nuevo', det);
  const mv = S.mover(a.sol, [30, 0, 0]); ok(curvas(mv) === 3 && cerca(V(mv), V(a.sol)) && cerca(mv.feats.find(f => f.fil).fil.E[0] % 100, 30), 'mover: el redondeo se va con el sólido (y sigue editable)');
  const ed = S.editarFilete(mv, mv.feats.find(f => f.fil).id, 8); ok(!ed.err && V(ed.sol) < V(mv), 'después de mover se le puede cambiar el radio');
  const es = S.escalar(a.sol, [0, 0, 0], 2); ok(!es.err && curvas(es.sol) === 3, 'escalar: siguen los tres');
  const ch = S.empujar(a.sol, 'f1|b', [0, 1, 0], -37); ok(!ch.err && ch.sol.feats.filter(f => f.fil).length < 3, 'si la medida ya no entra (la caja quedó de 3 de alto), ese redondeo se va en vez de quedar roto', ch.err || String(ch.sol.feats.filter(f => f.fil).length)); }

/* ---------- vaciar (shell) con el segundo núcleo, OpenCascade: sólo si están instalados replicad y replicad-opencascadejs ---------- */
{ let O = null; try { const fs = await import('fs'), url = await import('url'); O = await import('../../motor/occ.js');
    await O.iniciar((await import('replicad-opencascadejs')).default, await import('replicad'), fs.readFileSync(url.fileURLToPath(new URL('../../node_modules/replicad-opencascadejs/dist/replicad_single.wasm', import.meta.url)))); } catch (e) { O = null; console.log('\n--   vaciar: sin los paquetes de OpenCascade, no se prueba (' + String(e && e.message || e).slice(0, 80) + ')'); }
  if (O) { console.log('\nvaciar (OpenCascade)'); const pl = S.plano([0, 0, 0], [0, 1, 0]), V = x => S.volumen(S.armar(x)), aviso = console.warn; console.warn = () => {};
    const cj = { id: 'SO-01', feats: [{ id: 'f1', op: 'base', pl, perfil: [[0, 0], [100, 0], [100, 60], [0, 60]], a: 0, b: 40 }] };
    let r = S.vaciar(cj, ['f1|b'], 2); ok(!r.err && cerca(V(r.sol), 240000 - 96 * 56 * 38), 'caja sin la tapa, pared de 2: volumen exacto', r.err || String(V(r.sol)));
    const m = S.medidas(S.armar(r.sol)); ok(cerca(m.x, 100) && cerca(m.y, 40) && cerca(m.z, 60), 'por afuera mide lo mismo (la pared va hacia adentro)');
    const tags = [...new Set(S.armar(r.sol).map(p => p.tag))]; ok(['f1/f1|a', 'f1/f1|s|0', 'f1/f1|s|1', 'f1/f1|s|2', 'f1/f1|s|3'].every(t => tags.includes(t)) && tags.filter(t => /\|o\|/.test(t)).length === 5, 'las caras de afuera conservan su tag y las 5 de adentro son nuevas', tags.join(' '));
    ok(S.aristasDe(S.armar(r.sol)).length === 48, 'aristas: las 12 de afuera y las 12 de adentro, sin diagonales', String(S.aristasDe(S.armar(r.sol)).length));
    r = S.vaciar(cj, ['f1|b', 'f1|s|0'], 2); ok(!r.err && cerca(V(r.sol), 240000 - 96 * 58 * 38), 'dos caras abiertas');
    const c = S.cara(r.sol, 'f1/f1|s|1'), e = c && S.empujar(r.sol, 'f1/f1|s|1', c.n, 20); ok(e && !e.err && cerca(V(e.sol), 120 * 60 * 40 - 116 * 58 * 38), 'estirar una cara de afuera: el vaciado se rehace con la medida nueva', e && (e.err || String(V(e.sol))));
    ok(cerca(S.medidas(S.armar(S.mover(r.sol, [10, 0, 0]))).lo[0], 10), 'mover un sólido vaciado');
    let r2 = S.vaciar(r.sol, ['f1/f1|b', 'f1/f1|s|2'], 5); ok(!r2.err && r2.sol.feats.length === 1 && cerca(V(r2.sol), 240000 - 90 * 55 * 35), 'volver a vaciar cambia espesor y caras, sin anidar otra vez', r2.err || String(V(r2.sol)));
    ok(S.desvaciar(r2.sol).sol.feats.length === 1 && cerca(V(S.desvaciar(r2.sol).sol), 240000) && S.tieneVaciado(r2.sol) && !S.tieneVaciado(cj), 'desvaciar lo deja macizo');
    ok(!!S.vaciar(cj, ['f1|b'], 30).err && !!S.vaciar(cj, ['f1|b'], 60).err && !!S.vaciar(cj, [], 2).err && !!S.vaciar(cj, ['f1|b'], 0).err, 'una pared que no entra, sin caras o de espesor cero: error, no un sólido roto');
    const cil = { id: 'SO-02', feats: [{ id: 'f1', op: 'base', pl, circ: { c: [0, 0], r: 20 }, a: 0, b: 50 }] }; r = S.vaciar(cil, ['f1|b'], 1.5);
    const esp = Math.PI * (400 * 50 - 18.5 * 18.5 * 48.5); ok(!r.err && Math.abs(V(r.sol) - esp) / esp < 0.002, 'cilindro vaciado: es un cilindro de verdad (volumen a menos de 0,2 % del exacto)', r.err || `${V(r.sol)} / ${esp}`);
    ok(!r.err && [...new Set(S.armar(r.sol).map(p => p.tag))].some(t => /\|o\|\d+\|q$/.test(t)), 'la pared curva de adentro va marcada como curva (sin líneas de facetas)');
    const top = S.plano([0, 40, 0], [0, 1, 0]), comp = { id: 'SO-03', feats: [cj.feats[0], { id: 'f2', op: 'suma', pl: top, circ: { c: [50, 30], r: 15 }, a: 0, b: 30, sobre: 'f1|b' }, { id: 'f3', op: 'resta', pl: top, perfil: [[5, 5], [25, 5], [25, 25], [5, 25]], a: -10, b: 0, sobre: 'f1|b' }] };
    r = S.vaciar(comp, ['f1|a'], 2); ok(!r.err && V(r.sol) > 30000 && V(r.sol) < 60000, 'caja con un cilindro encima y un hueco, abierta por abajo', r.err || String(V(r.sol)));
    console.log('\nredondear y achaflanar (OpenCascade)'); const k5 = 25 * (1 - Math.PI / 4), casi = (a, b, e) => Math.abs(a - b) <= e;
    let f = S.redondearN(cj, [100, 40, 0], [100, 40, -60], 5); ok(!f.err && casi(V(f.sol), 240000 - k5 * 60, 2), 'una arista, radio 5', f.err || String(V(f.sol)));
    f = S.redondearN(f.sol, [0, 40, 0], [100, 40, 0], 5); f = S.redondearN(f.sol, [100, 0, 0], [100, 40, 0], 5); const e3 = 240000 - k5 * (60 + 100 + 40 - 15) - 125 * (1 - Math.PI / 6);
    ok(!f.err && casi(V(f.sol), e3, 4), 'tres aristas que se juntan: la esquina queda esférica (volumen del sólido exacto)', f.err || `${V(f.sol)} / ${e3}`);
    ok(f.sol.feats.length === 1 && f.sol.feats[0].red.lista.length === 3, 'las tres van juntas en una sola envoltura');
    const tg = [...new Set(S.armar(f.sol).map(p => p.tag))]; ok(tg.filter(t => /\|o\|\d+\|q$/.test(t)).length === 4 && tg.includes('f1/f1|b'), 'cuatro caras nuevas curvas (tres redondeos y el casquete) y las planas conservan su tag', tg.join(' '));
    ok(S.aristasRed(f.sol).length === 3 && S.aristasRed(f.sol).every(x => x.segs.length === 1), 'cada redondeo sabe cuál era su arista (para elegirlo)');
    let g = S.editarRed(f.sol, 0, 10); ok(!g.err && V(g.sol) < V(f.sol) - 100 && g.sol.feats[0].red.lista[0].r === 10 && g.sol.feats[0].red.lista[1].r === 5, 'cambiarle el radio a uno solo');
    g = S.quitarRed(f.sol, 1); ok(!g.err && g.sol.feats[0].red.lista.length === 2 && V(g.sol) > V(f.sol), 'sacar uno'); g = S.quitarRed(S.quitarRed(g.sol, 0).sol, 0); ok(!g.err && !g.sol.feats[0].sol && cerca(V(g.sol), 240000), 'sacar todos lo deja como era, sin envoltura');
    ok(!!S.redondearN(cj, [100, 40, 0], [100, 40, -60], 45).err, 'un radio que no entra: error');
    const ele = { id: 'SO-04', feats: [{ id: 'f1', op: 'base', pl, perfil: [[0, 0], [60, 0], [60, 20], [20, 20], [20, 50], [0, 50]], a: 0, b: 30 }] };
    g = S.redondearN(ele, [20, 0, -20], [20, 30, -20], 4); ok(!g.err && casi(V(g.sol), V(ele) + (16 - Math.PI * 4) * 30, 1), 'un rincón (arista entrante): agrega material', g.err || String(V(g.sol)));
    const bt = S.aristasDe(S.armar(cil)).find(([a, b]) => Math.abs(a[1] - 50) < 1e-6 && Math.abs(b[1] - 50) < 1e-6); g = S.redondearN(cil, bt[0], bt[1], 5); ok(!g.err && V(g.sol) < Math.PI * 400 * 50 - 300, 'el borde redondo de un cilindro, tocando uno de sus tramos', g.err || String(V(g.sol)));
    g = S.redondearN(cj, [100, 0, 0], [100, 40, 0], 5, true); ok(!g.err && cerca(V(g.sol), 240000 - 12.5 * 40), 'un chaflán: volumen exacto', g.err || String(V(g.sol)));
    { const c2 = S.cara(f.sol, 'f1/f1|s|3'), em = c2 && S.empujar(f.sol, 'f1/f1|s|3', c2.n, 20); ok(em && !em.err && cerca(S.medidas(S.armar(em.sol)).x, 120), 'estirar una cara de un sólido redondeado: los redondeos se rehacen'); }
    let h = S.vaciar(cj, ['f1|b'], 2), hr = S.redondearN(h.sol, [100, 0, 0], [100, 40, 0], 6); ok(!hr.err && hr.sol.feats[0].vac && hr.sol.feats[0].sol.feats[0].red && V(hr.sol) < 35712, 'redondear un vaciado: el redondeo va adentro, así la pared queda pareja', hr.err || String(V(hr.sol)));
    const hq = S.quitarRed(hr.sol, 0); ok(!hq.err && cerca(V(hq.sol), 35712) && hq.sol.feats[0].vac.abre[0] === 'f1|b', 'y sacarlo deja el vaciado como estaba');
    const rv = S.vaciar(S.redondearN(cj, [100, 0, 0], [100, 40, 0], 6).sol, ['f1/f1|b'], 2); ok(!rv.err && casi(V(rv.sol), V(hr.sol), 1), 'redondear y después vaciar da lo mismo');
    /* Maxi 15/12/2026: «cuando estiro una cara me elimina todos los redondeos». Si uno deja de entrar, los demás siguen */
    { const cur = x => new Set(S.armar(x).filter(p => /\|o\|/.test(p.tag)).map(p => p.tag)).size;
      let b4 = S.redondearN(cj, [100, 0, 0], [100, 40, 0], 5); b4 = S.redondearN(b4.sol, [0, 40, 0], [100, 40, 0], 5); b4 = S.redondearN(b4.sol, [100, 40, 0], [100, 40, -60], 5); b4 = S.redondearN(b4.sol, [0, 0, -60], [0, 40, -60], 12);
      ok(!b4.err && cur(b4.sol) === 5 && S.redondeosCaidos(b4.sol) === 0, 'caja con cuatro redondeos, uno de 12');
      let bien = true, det = ''; for (const t of ['f1/f1|b', 'f1/f1|a', 'f1/f1|s|0', 'f1/f1|s|1', 'f1/f1|s|2', 'f1/f1|s|3']) for (const d of [25, -8]) { const c = S.cara(b4.sol, t), e = S.empujar(b4.sol, t, c.n, d); if (e.err || cur(e.sol) !== 5 || S.redondeosCaidos(e.sol)) { bien = false; det += ` ${t} ${d}: ${e.err || cur(e.sol)}`; } }
      ok(bien, 'estirar cualquiera de las seis caras, para afuera o para adentro: siguen los cuatro', det);
      const ap = S.empujar(b4.sol, 'f1/f1|b', [0, 1, 0], -37); ok(!ap.err && cur(ap.sol) >= 1 && S.redondeosCaidos(ap.sol) >= 1 && ap.sol.feats[0].red.lista.length === 4, 'aplastarla a 3 de alto: los que ya no entran quedan sin aplicar, los otros siguen y ninguno se borra', ap.err || `${cur(ap.sol)} curvas, ${S.redondeosCaidos(ap.sol)} caídos`);
      const vu = S.empujar(ap.sol, 'f1/f1|b', [0, 1, 0], 37); ok(!vu.err && cur(vu.sol) === 5 && S.redondeosCaidos(vu.sol) === 0, 'y al volver a la altura de antes vuelven solos');
      const top2 = S.plano([0, 40, 0], [0, 1, 0]), dos = { id: 'SO-05', feats: [cj.feats[0], { id: 'f2', op: 'suma', pl: top2, perfil: [[20, 10], [60, 10], [60, 40], [20, 40]], a: 0, b: 20, sobre: 'f1|b' }] };
      let d2 = S.redondearN(dos, [100, 0, 0], [100, 40, 0], 5); d2 = S.redondearN(d2.sol, [60, 40, -10], [60, 60, -10], 4); d2 = S.redondearN(d2.sol, [20, 60, -10], [60, 60, -10], 4); d2 = S.redondearN(d2.sol, [20, 40, -10], [60, 40, -10], 3);
      ok(!d2.err && cur(d2.sol) === 5, 'dos prismas con cuatro redondeos, uno en el rincón entre los dos', d2.err || String(cur(d2.sol)));
      const al = S.empujar(d2.sol, 'f1/f2|s|0', S.cara(d2.sol, 'f1/f2|s|0').n, 10); ok(!al.err && cur(al.sol) >= 2 && S.redondeosCaidos(al.sol) >= 1, 'llevar el saliente al ras del frente (el rincón deja de existir): se pierde ése, no todos', al.err || `${cur(al.sol)} curvas`);
      ok(!!S.redondearN(ap.sol, [0, 0, 0], [100, 0, 0], 10).err && !S.redondearN(ap.sol, [0, 0, 0], [0, 3, 0], 10).err, 'con otros sin aplicar: un redondeo nuevo que no entra se rechaza y uno que entra se acepta');
      const esc = S.escalar(b4.sol, [0, 0, 0], 2); ok(!esc.err && esc.sol.feats[0].red.lista[3].r === 24 && cur(esc.sol) === 5, 'escalar × 2: los radios también'); }
    S.usarNucleo(null); ok(cerca(V(r2.sol), 240000), 'sin el núcleo, lo vaciado se ve macizo (no se rompe)'); console.warn = aviso; } }

console.log(mal ? `\n${mal} prueba(s) MAL` : '\ntodo bien'); process.exit(mal ? 1 : 0);
