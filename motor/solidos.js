/* Modelado libre con sólidos separados (Maxi 12/12/2026): dibujar un perfil 2D sobre un plano, extruirlo y empujar o tirar sus caras.
   Acá están los datos y la geometría, sin interfaz (la interfaz es motor/modelar.js) y sin three salvo en geometria().

   Un SÓLIDO es una lista de prismas que se suman o se restan, en orden:
     { id, nombre, feats: [ { id, op: 'base' | 'suma' | 'resta', pl: { o, n, u }, perfil: [[x, y], …], circ: { c, r } | null, a, b, sobre } ] }
   · pl es el plano del perfil en el mundo 3D del visor (X, Y = altura, Z; cm): origen o, normal n y eje u; el otro eje es v = n × u.
   · perfil es el contorno en ese plano, antihorario visto desde la punta de n. Si circ existe, el perfil es ese círculo.
   · el prisma va de o + a·n a o + b·n.
   · sobre es la cara de otro prisma del mismo sólido sobre la que se dibujó ('f1|b', 'f2|s|3'…): si esa cara se mueve, el prisma va con ella.
   Cada cara del resultado conserva de qué prisma y de qué cara salió (csg.js), y por eso se la puede empujar: se cambia a, b, un lado
   del perfil o el radio de ese prisma y se rehace el sólido. Las cosas no se pegan entre sí: cada sólido es una pieza aparte.

   Con el modo «+» (seccionDeCara) la cara no se mueve: se le apoya un prisma nuevo con su mismo contorno.

   Un BOCETO es un perfil cerrado todavía sin extruir: { id, pl, perfil, circ, host, sobre } (host: el sólido sobre cuya cara se dibujó). */
import * as C from './csg.js';

export const SEG = 48;   /* lados con que se dibuja un círculo */
export const MIN = 0.1;  /* espesor mínimo de un prisma, cm */

/* ---------- vectores ---------- */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const L = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };
const limpio = a => a.map(x => Math.abs(x) < 1e-9 ? 0 : Math.abs(Math.abs(x) - 1) < 1e-9 ? Math.sign(x) : x);

/* ---------- planos ---------- */
/* plano por un punto con normal n. El eje u queda horizontal (en el piso, u = +X), y el origen es el punto del plano más cercano
   al origen del mundo: así la grilla de un plano no depende de dónde se tocó la cara. */
export function plano(p, n) {
  n = limpio(norm(n)); let u = Math.abs(n[1]) > 0.999 ? [1, 0, 0] : norm(cross([0, 1, 0], n)); u = limpio(u);
  return { o: limpio(mul(n, Math.round(dot(n, p) * 1e6) / 1e6)), n, u };
}
export const ejeV = pl => cross(pl.n, pl.u);
export const aMundo = (pl, x, y, t = 0) => { const v = ejeV(pl); return [pl.o[0] + pl.u[0] * x + v[0] * y + pl.n[0] * t, pl.o[1] + pl.u[1] * x + v[1] * y + pl.n[1] * t, pl.o[2] + pl.u[2] * x + v[2] * y + pl.n[2] * t]; };
export const aPlano = (pl, P) => { const d = sub(P, pl.o); return [dot(d, pl.u), dot(d, ejeV(pl)), dot(d, pl.n)]; };

/* ---------- perfiles 2D ---------- */
export const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const cruza = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); const d1 = o(a, b, c), d2 = o(a, b, d), d3 = o(c, d, a), d4 = o(c, d, b); return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9)); };
export function simple(p) { const n = p.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue; if (cruza(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return false; } return true; }
/* saca puntos repetidos y deja el contorno antihorario; null si no es un perfil que se pueda extruir */
export function perfil(pts) {
  const p = []; for (const q of pts) { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-6) p.push([q[0], q[1]]); }
  if (p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-6) p.pop();
  if (p.length < 3) return null; const A = area(p); if (Math.abs(A) < 1e-4) return null; if (!simple(p)) return null; if (A < 0) p.reverse(); return p;
}
export const circulo = (c, r, n = SEG) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2; return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]; });
export const perfilDe = f => f.circ ? circulo(f.circ.c, f.circ.r) : f.perfil;
const convexo = p => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-9) return false; } return true; };
/* parte un perfil antihorario en triángulos (orejas); devuelve listas de índices */
export function triangular(p) {
  const n = p.length; if (convexo(p)) return [p.map((_, i) => i)];
  const I = p.map((_, i) => i), T = []; let guard = 0;
  const dentro = (a, b, c, q) => { const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return s(a, b, q) >= -1e-9 && s(b, c, q) >= -1e-9 && s(c, a, q) >= -1e-9; };
  while (I.length > 3 && guard++ < n * n) {
    let hecho = false;
    for (let k = 0; k < I.length; k++) {
      const ia = I[(k + I.length - 1) % I.length], ib = I[k], ic = I[(k + 1) % I.length], a = p[ia], b = p[ib], c = p[ic];
      const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (cr < 1e-9) continue;
      let libre = true; for (const j of I) { if (j === ia || j === ib || j === ic) continue; if (dentro(a, b, c, p[j])) { libre = false; break; } }
      if (!libre) continue; T.push([ia, ib, ic]); I.splice(k, 1); hecho = true; break;
    }
    if (!hecho) { I.splice(0, 1); } /* puntos alineados: se saltea uno */
  }
  if (I.length === 3) T.push(I.slice()); return T;
}
/* corre el lado i de un perfil una distancia d hacia afuera (negativa: hacia adentro), sin girarlo. Los lados vecinos se alargan o se
   acortan; si un vecino está en la misma recta, queda un escalón. Devuelve el perfil nuevo o null si deja de ser un contorno válido. */
export function correrLado(p, i, d) {
  const n = p.length, a = p[i], b = p[(i + 1) % n], pv = p[(i - 1 + n) % n], nx = p[(i + 2) % n];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-9) return null; const e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [e[1], -e[0]];
  const a2 = [a[0] + m[0] * d, a[1] + m[1] * d], b2 = [b[0] + m[0] * d, b[1] + m[1] * d];
  /* corte de la recta del vecino (por q, dirección f) con la recta nueva (por a2, dirección e) */
  const corte = (q, f) => { const den = f[0] * e[1] - f[1] * e[0]; if (Math.abs(den) < 1e-7 * Math.hypot(f[0], f[1])) return null; const t = ((a2[0] - q[0]) * e[1] - (a2[1] - q[1]) * e[0]) / den; return [q[0] + f[0] * t, q[1] + f[1] * t]; };
  const ca = corte(pv, [a[0] - pv[0], a[1] - pv[1]]), cb = corte(nx, [b[0] - nx[0], b[1] - nx[1]]);
  const out = []; for (let k = 0; k < n; k++) { if (k === i) { if (ca) out.push(ca); else out.push(a, a2); } else if (k === (i + 1) % n) { if (cb) out.push(cb); else out.push(b2, b); } else out.push(p[k]); }
  /* cuando i es el último lado, el vértice i+1 es el 0 y queda primero en la lista: como el contorno es cíclico, da lo mismo */
  const q = perfil(out); if (!q || area(out) <= 0) return null;
  /* el lado no se puede dar vuelta: tiene que seguir yendo para el mismo lado */
  const A = ca || a2, B = cb || b2; if ((B[0] - A[0]) * e[0] + (B[1] - A[1]) * e[1] <= 1e-6) return null;
  /* tampoco los vecinos: si el lado pasa de largo la punta de un vecino, ese vecino se daría vuelta */
  if (ca && (ca[0] - pv[0]) * (a[0] - pv[0]) + (ca[1] - pv[1]) * (a[1] - pv[1]) < -1e-9) return null;
  if (cb && (cb[0] - nx[0]) * (b[0] - nx[0]) + (cb[1] - nx[1]) * (b[1] - nx[1]) < -1e-9) return null;
  return q;
}

/* ---------- prismas y sólidos ---------- */
export function prisma(f) {
  const p = perfilDe(f), ps = [], W = (q, t) => aMundo(f.pl, q[0], q[1], t), lado = i => f.circ ? `${f.id}|r` : f.fil && f.fil.arco && i >= 1 && i <= p.length - 2 ? `${f.id}|q` : `${f.id}|s|${i}`;
  for (const t of triangular(p)) { const a = C.poligono(t.map(i => W(p[i], f.b)), `${f.id}|b`); if (a) ps.push(a); const b = C.poligono(t.map(i => W(p[i], f.a)).reverse(), `${f.id}|a`); if (b) ps.push(b); }
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const q = C.poligono([W(a, f.a), W(b, f.a), W(b, f.b), W(a, f.b)], lado(i)); if (q) ps.push(q); }
  return ps;
}
/* Un «feat» también puede ser un sólido entero metido adentro (booleanas, Maxi 13/12/2026): { id, op: 'suma' | 'resta' | 'inter', sol: { feats }, de }.
   Sus caras llevan el tag con el camino: 'f3/f1|b' es la tapa del prisma f1 del sólido que entró como f3. */
let NUCLEO = null;   /* el segundo núcleo (occ.js), si cargó: { vaciar(f, viejos) } */
export const usarNucleo = k => { NUCLEO = k; };
export const hayNucleo = () => !!NUCLEO;
export const poligonoCSG = C.poligono;
/* un sólido anidado puede venir con una operación del segundo núcleo: vaciado, vac: { t, abre: [tags de sol] }, o con aristas redondeadas o
   achaflanadas, red: { lista: [{ a, b, r, ch }] } (a y b: los tags de las dos caras de sol que se encuentran en la arista). Sin el núcleo (o si falla) se ve sin eso. */
const anidado = f => { const v = armar(f.sol); if ((f.vac || f.red) && NUCLEO) { const h = NUCLEO.operar(f, v); if (h) return h; } return v.map(p => ({ ...p, tag: f.id + '/' + p.tag })); };
export function armar(sol) { let ps = []; for (const f of sol.feats) { const q = f.sol ? anidado(f) : prisma(f); ps = f.op === 'resta' ? C.resta(ps, q) : f.op === 'inter' ? C.interseccion(ps, q) : C.union(ps, q); } return ps; }
/* todos los prismas de un sólido, también los de los sólidos que tiene adentro */
export function prismasDe(sol) { const out = []; for (const f of sol.feats) { if (f.sol) out.push(...prismasDe(f.sol)); else out.push(f); } return out; }
/* Booleana entre dos sólidos: A queda, B entra en A como operando (unión, resta o intersección) y deja de existir aparte. */
export function booleana(A, B, op) { const sol = copiar(A); let k = 1; while (sol.feats.some(x => x.id === 'f' + k)) k++; sol.feats.push({ id: 'f' + k, op: op === 'resta' ? 'resta' : op === 'inter' ? 'inter' : 'suma', sol: { feats: copiar(B.feats) }, de: B.id }); return sol; }
export const volumen = C.volumen, caja = C.caja;
/* las aristas que se ven de un sólido ya armado: [[a, b], …] (las facetas de un círculo no cuentan) */
/* Dos prismas del mismo sólido que quedan al ras NO se funden a la vista (Maxi 13/12/2026: «el snap me pega los sólidos»): la arista
   que los divide se sigue dibujando, porque cada cara sigue siendo de su prisma y se estira por separado. */
export const aristasDe = ps => C.aristas(ps, t => /\|[rq]$/.test(t), t => { const s = String(t), i = s.search(/\|[abrsq](\||$)/); return i < 0 ? s : s.slice(0, i); });
export const copiar = o => JSON.parse(JSON.stringify(o));

/* qué cara es «tag»: su prisma, su tipo (a, b: tapas; s: lado i; r: lado de un círculo), su normal hacia afuera del prisma y su contorno en el mundo */
export function cara(sol, tag) {
  const t0 = String(tag || ''), sl = t0.indexOf('/');
  if (sl > 0) { const g = sol.feats.find(x => x.id === t0.slice(0, sl)); return g && g.sol ? cara(g.sol, t0.slice(sl + 1)) : null; }
  const [fid, tipo, i] = t0.split('|'), f = sol.feats.find(x => x.id === fid); if (!f || f.sol) return null;
  const p = perfilDe(f), v = ejeV(f.pl), W = (q, t) => aMundo(f.pl, q[0], q[1], t);
  if (tipo === 'a' || tipo === 'b') return { f, tipo, cont: sol, local: t0, n: tipo === 'b' ? f.pl.n : mul(f.pl.n, -1), contorno: p.map(q => W(q, f[tipo])), plana: true };
  if (tipo === 's') { const k = +i, a = p[k], b = p[(k + 1) % p.length]; if (!a) return null; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    return { f, tipo, i: k, cont: sol, local: t0, n: add(mul(f.pl.u, m[0]), mul(v, m[1])), contorno: [W(a, f.a), W(b, f.a), W(b, f.b), W(a, f.b)], plana: true }; }
  if (tipo === 'r' || tipo === 'q') return { f, tipo, cont: sol, local: t0, n: null, contorno: null, plana: false };
  return null;
}
const correr = (f, D) => { if (f.sol) for (const g of f.sol.feats) correr(g, D); else f.pl.o = add(f.pl.o, D); };
const hijosDe = (sol, tag) => { const out = [], ver = t => { for (const f of sol.feats) if (f.sobre === t && !out.includes(f)) { out.push(f); for (const g of sol.feats) if (g.sobre && (g.sobre.startsWith(f.id + '|') || g.sobre.startsWith(f.id + '/'))) ver(g.sobre); } }; ver(tag); return out; };

/* Empujar o tirar la cara «tag» una distancia d a lo largo de nVis, la normal con que se ve la cara en el sólido armado
   (en un hueco, la cara mira hacia adentro del prisma que lo cortó). Devuelve { sol } o { err }. No toca el original. */
function empujar0(sol0, tag, nVis, d) {
  const sol = copiar(sol0), c = cara(sol, tag); if (!c) return { err: 'Esa cara no se puede mover.' }; const f = c.f;
  if (c.tipo === 'a' || c.tipo === 'b') { const k = Math.sign(dot(nVis, f.pl.n)) || 1; f[c.tipo] += d * k; if (f.b - f.a < MIN) return { err: 'No queda espesor.' }; }
  else if (c.tipo === 's') { const k = Math.sign(dot(nVis, c.n)) || 1; const q = correrLado(f.perfil, c.i, d * k); if (!q) return { err: 'Hasta ahí no llega: el contorno se cruzaría.' }; f.perfil = q; }
  else if (c.tipo === 'q') { const r = f.fil.r - d; if (r < MIN) return { err: 'El radio no puede ser menor.' }; const g = featFilete({ ...f.fil, r }, f.id); if (!g) return { err: 'Ese radio no entra.' }; Object.assign(f, g); } /* tirar del redondeo hacia afuera lo achica */
  else { const k = f.op === 'resta' ? -1 : 1; const r = f.circ.r + d * k; if (r < MIN) return { err: 'El radio no puede ser menor.' }; f.circ.r = r; }
  /* lo dibujado sobre esa cara va con ella */
  if (c.tipo !== 'r' && c.tipo !== 'q') { const D = mul(nVis, d), hs = new Set([...hijosDe(sol, tag), ...(c.cont !== sol ? hijosDe(c.cont, c.local) : [])]); for (const h of hs) correr(h, D); }
  return { sol };
}
/* cuánto se movió una cara entre dos estados del mismo sólido (para mostrar la medida) no hace falta: la interfaz lleva la cuenta de d */

/* Extruir un boceto una distancia d (con signo, a lo largo de la normal de su plano).
   Sobre la cara de un sólido: hacia afuera suma material, hacia adentro lo saca. Suelto: nace un sólido nuevo. */
export function extruir(bo, d, host, idNuevo, nombre) {
  if (Math.abs(d) < MIN) return { err: 'Muy poco: menos de 1 mm.' };
  const f = { id: 'f1', op: 'base', pl: copiar(bo.pl), perfil: bo.circ ? null : copiar(bo.perfil), circ: bo.circ ? copiar(bo.circ) : null, a: Math.min(0, d), b: Math.max(0, d) };
  if (host && bo.sobre) { const sol = copiar(host); let k = 1; while (sol.feats.some(x => x.id === 'f' + k)) k++; f.id = 'f' + k; f.op = d > 0 ? 'suma' : 'resta'; f.sobre = bo.sobre; sol.feats.push(f); return { sol }; }
  return { sol: { id: idNuevo, nombre: nombre || idNuevo, feats: [f] } };
}
/* Modo «+» de empujar / tirar (Maxi 13/12/2026, el Ctrl de SketchUp): en vez de mover la cara, arma sobre ella una sección nueva
   con su mismo contorno. Devuelve el boceto de esa cara (para extruir()), visto con la normal nVis; null en caras curvas. */
export function seccionDeCara(sol, tag, nVis) {
  const c = cara(sol, tag); if (!c || !c.plana) return null; const f = c.f, k = Math.sign(dot(nVis, c.n)) || 1, n = mul(c.n, k), pl = plano(c.contorno[0], n);
  if (f.circ && c.tipo !== 's') { const q = aPlano(pl, aMundo(f.pl, f.circ.c[0], f.circ.c[1], f[c.tipo])); return { id: '+', pl, perfil: null, circ: { c: [q[0], q[1]], r: f.circ.r }, host: sol.id, sobre: tag }; }
  const p = perfil(c.contorno.map(P => { const q = aPlano(pl, P); return [q[0], q[1]]; })); return p ? { id: '+', pl, perfil: p, circ: null, host: sol.id, sobre: tag } : null;
}
/* Escala pareja de un sólido alrededor de un punto (Maxi 13/12/2026). Pareja porque los prismas siguen siendo prismas; estirar un solo eje
   se hace con Estirar, y achicar una sola cara (un tronco de pirámide) todavía no se puede representar. */
const escalarFeat = (f, c, k) => { if (f.sol) { for (const g of f.sol.feats) escalarFeat(g, c, k); if (f.red) for (const x of f.red.lista) x.r *= k; if (f.vac) f.vac.t *= k; return; } f.pl.o = add(c, mul(sub(f.pl.o, c), k)); f.a *= k; f.b *= k; if (f.circ) { f.circ.c = [f.circ.c[0] * k, f.circ.c[1] * k]; f.circ.r *= k; } if (f.perfil) f.perfil = f.perfil.map(p => [p[0] * k, p[1] * k]); if (f.fil) { f.fil.E = f.pl.o; f.fil.largo *= k; f.fil.r *= k; } };
function escalar0(sol0, c, k) { if (!(k > 0.001)) return { err: 'El factor tiene que ser mayor que cero.' }; const sol = copiar(sol0); for (const f of sol.feats) escalarFeat(f, c, k); return { sol }; }
export function escalarBoceto(bo0, c, k) { const bo = copiar(bo0); bo.pl.o = add(c, mul(sub(bo.pl.o, c), k)); if (bo.circ) { bo.circ.c = [bo.circ.c[0] * k, bo.circ.c[1] * k]; bo.circ.r *= k; } if (bo.perfil) bo.perfil = bo.perfil.map(p => [p[0] * k, p[1] * k]); return bo; }
/* Escalar una sola cara o un solo segmento (Maxi 13/12/2026). Como todo es prisma: una tapa se escala agrandando o achicando el perfil de su
   prisma alrededor del centro (las dos tapas van juntas: no hay conicidad); un costado, su lado del perfil y el alto, alrededor de su centro;
   un segmento, ese lado del perfil alrededor de su punto medio (los vecinos se inclinan). */
const centro2 = p => p.reduce((c, q) => [c[0] + q[0] / p.length, c[1] + q[1] / p.length], [0, 0]);
function escalarLado(pts, i, k) { const n = pts.length, a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = pts.map(x => [x[0], x[1]]); q[i] = [m[0] + (a[0] - m[0]) * k, m[1] + (a[1] - m[1]) * k]; q[(i + 1) % n] = [m[0] + (b[0] - m[0]) * k, m[1] + (b[1] - m[1]) * k]; return area(q) > 1e-4 && simple(q) ? q : null; }
function escalarCara0(sol0, tag, k) { if (!(k > 0.001)) return { err: 'El factor tiene que ser mayor que cero.' }; const sol = copiar(sol0), c = cara(sol, tag); if (!c) return { err: 'Esa cara no se puede escalar.' }; const f = c.f;
  if (c.tipo === 'q') { const g = featFilete({ ...f.fil, r: f.fil.r * k }, f.id); if (!g) return { err: 'Ese radio no entra.' }; Object.assign(f, g); }
  else if (f.circ) { if (c.tipo === 'r' || c.tipo === 'a' || c.tipo === 'b') f.circ.r *= k; }
  else if (c.tipo === 'a' || c.tipo === 'b') { const m = centro2(f.perfil); f.perfil = f.perfil.map(p => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]); }
  else if (c.tipo === 's') { const q = escalarLado(f.perfil, c.i, k); if (!q) return { err: 'Así el contorno se cruza.' }; f.perfil = q; const m = (f.a + f.b) / 2, h = (f.b - f.a) / 2 * k; if (2 * h < MIN) return { err: 'No queda espesor.' }; f.a = m - h; f.b = m + h; }
  return { sol }; }
function escalarSegmento0(sol0, seg, k) { const sol = copiar(sol0), f = sol.feats.find(x => x.id === seg.fid); if (!f || !f.perfil || seg.tipo !== 'lado') return { err: 'Ese segmento no se puede escalar.' }; const q = escalarLado(f.perfil, seg.i, k); if (!q) return { err: 'Así el contorno se cruza.' }; f.perfil = q; return { sol }; }
export function escalarSegmentoBoceto(bo0, seg, k) { const bo = copiar(bo0); if (!bo.perfil) return { err: 'Un círculo no tiene segmentos.' }; const q = escalarLado(bo.perfil, seg.i, k); if (!q) return { err: 'Así el contorno se cruza.' }; bo.perfil = q; return { bo }; }

/* ---------- molduras: un tercer sólido en el encuentro de dos (Maxi 13/12/2026) ----------
   Donde un sólido apoya contra otro (o en un rincón del mismo sólido) queda un diedro entrante. La moldura es un sólido NUEVO y separado, un
   prisma que corre por esa arista, con la sección que se elija: bisel (triángulo), cuarto redondo, caveto, o el perfil de un boceto. No une
   nada: los dos sólidos siguen como estaban. */
/* el encuentro en la arista a–b del sólido ps: dos direcciones, t1 y t2, a lo largo de cada cara, alejándose de la arista. otros: los demás sólidos armados */
export function junta(ps, a, b, otros) { const k = aristaCaras(ps, a, b); if (k && !k.saliente) return { e: k.e, t1: k.t1, t2: k.t2 }; if (!k) return null;
  const M = mul(add(a, b), .5), e = k.e, enPoli = (p, Q) => { if (Math.abs(dot(p.n, Q) - p.w) > 1e-4) return false; for (let i = 0; i < p.v.length; i++) { const x = p.v[i], y = p.v[(i + 1) % p.v.length]; if (dot(cross(sub(y, x), sub(Q, x)), p.n) < -1e-6) return false; } return true; };
  for (const psB of otros) for (const p of psB) { if (Math.abs(dot(p.n, e)) > 1e-4 || !enPoli(p, M)) continue; const nB = p.n;
    /* una de las dos caras de A en esa arista es la que apoya contra B (mira al revés que la de B); la otra es la que forma el rincón */
    const apoya = dot(k.n1, nB) < -1 + 1e-6 ? 1 : dot(k.n2, nB) < -1 + 1e-6 ? 2 : 0; if (!apoya) continue; const nA = apoya === 1 ? k.n2 : k.n1; if (Math.abs(dot(nA, nB)) > 1 - 1e-6) continue;
    let tB = norm(cross(e, nB)); if (dot(tB, nA) < 0) tB = mul(tB, -1); let tA = norm(cross(e, nA)); if (dot(tA, nB) < 0) tA = mul(tA, -1);
    /* tiene que haber cara de B hacia ese lado (si la arista de A coincide con el borde de B, no hay rincón) */
    if (!psB.some(q => dot(q.n, nB) > 1 - 1e-6 && enPoli(q, add(M, mul(tB, .01))))) continue; return { e, t1: tB, t2: tA }; }
  return null; }
export const MOLDURAS = { bisel: 'Bisel', cuarto: 'Cuarto redondo', caveto: 'Caveto', boceto: 'Sección de un boceto' };
export function moldura(a, b, j, tipo, d, seccion, id) { const pl = { o: a, n: j.e, u: j.t1 }, v = ejeV(pl), c2 = [dot(j.t2, j.t1), dot(j.t2, v)], th = Math.atan2(c2[1], c2[0]), T1 = [d, 0], T2 = [c2[0] * d, c2[1] * d]; let p;
  const arco = (c, a0, a1, r) => { let sw = a1 - a0; while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI; const n = Math.max(3, Math.ceil(Math.abs(sw) / (2 * Math.PI / SEG))), o = []; for (let i = 1; i < n; i++) { const t = a0 + sw * i / n; o.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } return o; };
  if (tipo === 'cuarto') p = [[0, 0], T1, ...arco([0, 0], 0, th, d), T2];
  else if (tipo === 'caveto') { const C = [T1[0] + T2[0], T1[1] + T2[1]], r = Math.hypot(C[0] - T1[0], C[1] - T1[1]); p = [[0, 0], T1, ...arco(C, Math.atan2(T1[1] - C[1], T1[0] - C[0]), Math.atan2(T2[1] - C[1], T2[0] - C[0]), r), T2]; }
  else if (tipo === 'boceto' && seccion && seccion.length >= 3) { const x0 = Math.min(...seccion.map(q => q[0])), y0 = Math.min(...seccion.map(q => q[1])); p = seccion.map(q => [(q[0] - x0) + (q[1] - y0) * c2[0], (q[1] - y0) * c2[1]]); }
  else p = [[0, 0], T1, T2];
  p = perfil(p); if (!p) return { err: 'Con esa sección no sale una moldura.' }; const largo = Math.hypot(...sub(b, a)); if (largo < MIN) return { err: 'La arista es demasiado corta.' };
  return { sol: { id, nombre: id, feats: [{ id: 'f1', op: 'base', pl, perfil: p, circ: null, a: 0, b: largo, mold: { tipo, d, t2: j.t2, largo } }] } }; }
function mover0(sol0, D) { const sol = copiar(sol0); for (const f of sol.feats) correr(f, D); return sol; }
export function moverBoceto(bo0, D) { const bo = copiar(bo0); bo.pl.o = add(bo.pl.o, D); if (Math.abs(dot(D, bo.pl.n)) > 1e-6) { bo.host = null; bo.sobre = null; } return bo; }

/* ---------- mover segmentos (Maxi 13/12/2026) ----------
   Un segmento es un lado del perfil (tipo 'lado', índice i: va del vértice i al i+1) o, en un sólido, una arista que acompaña la extrusión
   (tipo 'vert': el vértice i del perfil). Se mueve derecho a lo largo de un eje del mundo; los lados vecinos se inclinan o se estiran.
   Sólo dentro del plano del perfil: sacarlo de ese plano dejaría de ser un prisma. */
function moverPuntos(pl, pts, idx, eje, d) {
  if (Math.abs(dot(eje, pl.n)) > 1e-6) return { err: 'En ese eje no: el segmento se saldría del plano de su perfil. Probá otro eje con Tab.' };
  const dx = dot(eje, pl.u) * d, dy = dot(eje, ejeV(pl)) * d, q = pts.map((p, k) => idx.includes(k) ? [p[0] + dx, p[1] + dy] : [p[0], p[1]]);
  if (area(q) <= 1e-4 || !simple(q)) return { err: 'Hasta ahí no llega: el contorno se cruzaría.' };
  for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) return { err: 'Hasta ahí no llega: dos puntos quedarían encimados.' }; }
  return { pts: q };
}
/* los segmentos que se pueden agarrar, con sus extremos en el mundo: [{ fid, tipo, i, a, b }] (sólo prismas propios y sin círculos) */
export function segmentos(sol) { const out = []; for (const f of sol.feats) { if (f.sol || f.circ) continue; const p = f.perfil, W = (q, t) => aMundo(f.pl, q[0], q[1], t);
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; out.push({ fid: f.id, tipo: 'lado', i, a: W(a, f.a), b: W(b, f.a) }, { fid: f.id, tipo: 'lado', i, a: W(a, f.b), b: W(b, f.b) }, { fid: f.id, tipo: 'vert', i, a: W(a, f.a), b: W(a, f.b) }); } } return out; }
export const segmentosBoceto = bo => bo.circ ? [] : bo.perfil.map((a, i) => ({ tipo: 'lado', i, a: aMundo(bo.pl, a[0], a[1]), b: aMundo(bo.pl, bo.perfil[(i + 1) % bo.perfil.length][0], bo.perfil[(i + 1) % bo.perfil.length][1]) }));
function moverSegmento0(sol0, seg, eje, d) { const sol = copiar(sol0), f = sol.feats.find(x => x.id === seg.fid); if (!f || !f.perfil) return { err: 'Ese segmento no se puede mover.' };
  const n = f.perfil.length, r = moverPuntos(f.pl, f.perfil, seg.tipo === 'vert' ? [seg.i] : [seg.i, (seg.i + 1) % n], eje, d); if (r.err) return r; f.perfil = r.pts; return { sol }; }
export function moverSegmentoBoceto(bo0, seg, eje, d) { const bo = copiar(bo0); if (!bo.perfil) return { err: 'Un círculo no tiene segmentos.' }; const n = bo.perfil.length, r = moverPuntos(bo.pl, bo.perfil, [seg.i, (seg.i + 1) % n], eje, d); if (r.err) return r; bo.perfil = r.pts; return { bo }; }

/* ---------- formas 2D (la caja de bocetos, Maxi 13/12/2026) ----------
   Todas devuelven un contorno de puntos (las curvas van facetadas, como el círculo); crearlas como entidades con restricciones queda en DEUDA. */
const N2 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1]], add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, k) => [a[0] * k, a[1] * k], len: a => Math.hypot(a[0], a[1]), dot: (a, b) => a[0] * b[0] + a[1] * b[1], perp: a => [-a[1], a[0]] };
export const rectCentro = (c, q) => { const d = N2.sub(q, c); return [[c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], [c[0] - d[0], c[1] + d[1]]]; };
/* distancia con signo de q a la recta a–b (positiva a la izquierda de a→b) */
export const aLaRecta = (a, b, q) => { const d = N2.sub(b, a), L = N2.len(d) || 1; return N2.dot(N2.sub(q, a), N2.perp(d)) / L; };
export const rect3 = (a, b, w) => { const d = N2.sub(b, a), L = N2.len(d) || 1, n = N2.mul(N2.perp(d), w / L); return [a, b, N2.add(b, n), N2.add(a, n)]; };
export const poligono = (c, q, n) => { const r = N2.len(N2.sub(q, c)), a0 = Math.atan2(q[1] - c[1], q[0] - c[0]); return Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(a0 + i * 2 * Math.PI / n), c[1] + r * Math.sin(a0 + i * 2 * Math.PI / n)]); };
export const elipse = (c, p, b, n = SEG) => { const d = N2.sub(p, c), a = N2.len(d) || 1, u = N2.mul(d, 1 / a), v = N2.perp(u); return Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return [c[0] + u[0] * a * Math.cos(t) + v[0] * b * Math.sin(t), c[1] + u[1] * a * Math.cos(t) + v[1] * b * Math.sin(t)]; }); };
export const ranura = (c1, c2, w, n = SEG / 2) => { const d = N2.sub(c2, c1), L = N2.len(d) || 1, a0 = Math.atan2(d[1], d[0]), out = []; for (let i = 0; i <= n; i++) { const t = a0 - Math.PI / 2 + i * Math.PI / n; out.push([c2[0] + w * Math.cos(t), c2[1] + w * Math.sin(t)]); } for (let i = 0; i <= n; i++) { const t = a0 + Math.PI / 2 + i * Math.PI / n; out.push([c1[0] + w * Math.cos(t), c1[1] + w * Math.sin(t)]); } return out; };
export function circ3(a, b, c) { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-9) return null; const A = a[0] * a[0] + a[1] * a[1], B = b[0] * b[0] + b[1] * b[1], Cc = c[0] * c[0] + c[1] * c[1];
  const x = (A * (b[1] - c[1]) + B * (c[1] - a[1]) + Cc * (a[1] - b[1])) / d, y = (A * (c[0] - b[0]) + B * (a[0] - c[0]) + Cc * (b[0] - a[0])) / d; return { c: [x, y], r: Math.hypot(a[0] - x, a[1] - y) }; }
/* arco de a hasta b que pasa por m: los puntos después de a, hasta b inclusive */
export function arco3(a, b, m) { const k = circ3(a, m, b); if (!k) return [b]; const ang = p => Math.atan2(p[1] - k.c[1], p[0] - k.c[0]), ta = ang(a), tm = ang(m), tb = ang(b), nor = t => ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccw = nor(tm - ta) < nor(tb - ta), sw = ccw ? nor(tb - ta) : -nor(ta - tb), n = Math.max(2, Math.ceil(Math.abs(sw) / (2 * Math.PI / SEG))), out = []; for (let i = 1; i < n; i++) { const t = ta + sw * i / n; out.push([k.c[0] + k.r * Math.cos(t), k.c[1] + k.r * Math.sin(t)]); } out.push(b); return out; }
/* curva cerrada y suave que pasa por los puntos (Catmull–Rom) */
export function spline(P, porTramo = 10) { const n = P.length; if (n < 3) return P.slice(); const out = []; for (let i = 0; i < n; i++) { const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n]; for (let k = 0; k < porTramo; k++) { const t = k / porTramo, t2 = t * t, t3 = t2 * t;
    out.push([0, 1].map(j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } return out; }
/* redondea (r) o achaflana (chaflan: true, r = distancia) el vértice i de un contorno; null si no entra */
export function esquina2(p, i, r, chaflan) { const n = p.length, a = p[(i - 1 + n) % n], v = p[i], b = p[(i + 1) % n], u1 = N2.sub(a, v), u2 = N2.sub(b, v), l1 = N2.len(u1), l2 = N2.len(u2); if (l1 < 1e-9 || l2 < 1e-9) return null;
  const e1 = N2.mul(u1, 1 / l1), e2 = N2.mul(u2, 1 / l2), th = Math.acos(Math.max(-1, Math.min(1, N2.dot(e1, e2)))); if (th < 1e-3 || Math.PI - th < 1e-3) return null;
  const L = chaflan ? r : r / Math.tan(th / 2); if (L > l1 - 1e-6 || L > l2 - 1e-6) return null; const T1 = N2.add(v, N2.mul(e1, L)), T2 = N2.add(v, N2.mul(e2, L)); let mid = [];
  if (!chaflan) { const bis = N2.add(e1, e2), bl = N2.len(bis), c = N2.add(v, N2.mul(bis, r / Math.sin(th / 2) / bl)), a1 = Math.atan2(T1[1] - c[1], T1[0] - c[0]); let sw = Math.atan2(T2[1] - c[1], T2[0] - c[0]) - a1; while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(sw) / (2 * Math.PI / SEG))); for (let j = 1; j < k; j++) { const t = a1 + sw * j / k; mid.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } }
  const out = [...p.slice(0, i), T1, ...mid, T2, ...p.slice(i + 1)]; return perfil(out); }
/* contorno paralelo a distancia d (positiva: hacia afuera), con esquinas vivas */
export function paralelo2(p, d) { const n = p.length, out = []; for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], v = p[i], b = p[(i + 1) % n], e1 = N2.sub(v, a), e2 = N2.sub(b, v), l1 = N2.len(e1) || 1, l2 = N2.len(e2) || 1, n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2];
    const den = 1 + N2.dot(n1, n2); if (den < 1e-6) return null; out.push([v[0] + (n1[0] + n2[0]) * d / den, v[1] + (n1[1] + n2[1]) * d / den]); } const q = perfil(out); return q && area(out) > 0 ? q : null; }

/* ---------- redondear o achaflanar una arista de un sólido (Maxi 13/12/2026) ----------
   La arista recta entre dos caras planas se come con un prisma que corre a lo largo de ella: su perfil es la esquina menos el arco (o el
   triángulo del chaflán). Es un prisma más del sólido (op 'resta', con .fil), así que se deshace, se mueve con el sólido y su radio se
   cambia estirando la cara curva. Por ahora sólo aristas salientes; donde se juntan tres redondeos no queda la esquina esférica. */
export function featFilete(fil, id) { const { E, e, t1, t2, largo, r, chaflan } = fil, th = Math.acos(Math.max(-1, Math.min(1, dot(t1, t2)))); if (th < 1e-3 || Math.PI - th < 1e-3) return null;
  const pl = { o: E, n: e, u: t1 }, v = ejeV(pl), c2 = [dot(t2, t1), dot(t2, v)], L = chaflan ? r : r / Math.tan(th / 2), T1 = [L, 0], T2 = [c2[0] * L, c2[1] * L]; let mid = [];
  if (!chaflan) { const bis = [1 + c2[0], c2[1]], bl = Math.hypot(bis[0], bis[1]), c = [bis[0] * r / Math.sin(th / 2) / bl, bis[1] * r / Math.sin(th / 2) / bl], a1 = Math.atan2(T1[1] - c[1], T1[0] - c[0]); let sw = Math.atan2(T2[1] - c[1], T2[0] - c[0]) - a1; while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
    const k = Math.max(3, Math.ceil(Math.abs(sw) / (2 * Math.PI / SEG))); for (let j = 1; j < k; j++) { const t = a1 + sw * j / k; mid.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); } }
  let p = [[0, 0], T1, ...mid, T2]; if (area(p) < 0) p = [[0, 0], T2, ...mid.reverse(), T1]; if (Math.abs(area(p)) < 1e-6) return null;
  return { id, op: 'resta', pl, perfil: p, circ: null, a: 0, b: largo, fil: { ...fil, arco: !chaflan } }; }
/* las dos caras que se juntan en la arista a–b del sólido ya armado (ps), y hacia dónde se extiende cada una */
export function aristaCaras(ps, a, b) { const M = mul(add(a, b), .5), e = norm(sub(b, a)), enPoli = (p, Q) => { if (Math.abs(dot(p.n, Q) - p.w) > 1e-4) return false; for (let i = 0; i < p.v.length; i++) { const x = p.v[i], y = p.v[(i + 1) % p.v.length]; if (dot(cross(sub(y, x), sub(Q, x)), p.n) < -1e-6) return false; } return true; };
  const ns = []; for (const p of ps) if (enPoli(p, M) && !ns.some(n => dot(n, p.n) > 1 - 1e-6)) ns.push(p.n); if (ns.length !== 2) return null; if (Math.abs(dot(ns[0], e)) > 1e-4 || Math.abs(dot(ns[1], e)) > 1e-4) return null;
  const hacia = n => { const t = norm(cross(e, n)); for (const s of [1, -1]) { const Q = add(M, mul(t, .01 * s)); if (ps.some(p => dot(p.n, n) > 1 - 1e-6 && enPoli(p, Q))) return mul(t, s); } return null; };
  const t1 = hacia(ns[0]), t2 = hacia(ns[1]); if (!t1 || !t2) return null; const en = (n, Q) => ps.some(p => dot(p.n, n) > 1 - 1e-6 && enPoli(p, Q));
  return { n1: ns[0], n2: ns[1], t1, t2, e, M, saliente: dot(t1, ns[1]) < -1e-6 && dot(t2, ns[0]) < -1e-6, entra: L => en(ns[0], add(M, mul(t1, L - 1e-3))) && en(ns[1], add(M, mul(t2, L - 1e-3))) }; }
export function filete(sol0, a, b, r, chaflan) { const ps = armar(sol0), k = aristaCaras(ps, a, b); if (!k) return { err: 'Ahí no hay una arista recta entre dos caras planas.' }; if (!k.saliente) return { err: 'Por ahora sólo se redondean aristas salientes (no los rincones).' };
  const th = Math.acos(Math.max(-1, Math.min(1, dot(k.t1, k.t2)))), L = chaflan ? r : r / Math.tan(th / 2); if (!k.entra(L)) return { err: (chaflan ? 'Ese chaflán' : 'Ese radio') + ' no entra: se pasa de la cara.' };
  const sol = copiar(sol0); let i = 1; while (sol.feats.some(x => x.id === 'f' + i)) i++; const f = featFilete({ E: a, e: k.e, t1: k.t1, t2: k.t2, largo: Math.hypot(...sub(b, a)), r, chaflan: !!chaflan }, 'f' + i); if (!f) return { err: 'Ese radio no entra en esa arista.' };
  sol.feats.push(f); const V0 = C.volumen(ps), V1 = C.volumen(armar(sol)); if (!(V1 < V0 - 1e-6)) return { err: 'Ese radio no entra en esa arista.' }; marcarFil(sol); return { sol }; }
/* Editar o sacar un redondeo o un chaflán ya hecho (Maxi 13/12/2026: «no se pueden editar una vez hechos»). El feat guarda todo lo que hace
   falta para rehacerlo (.fil), así que cambiarle el radio o pasarlo de redondeo a chaflán es regenerarlo. */
export function editarFilete(sol0, fid, r, chaflan) { const sol = copiar(sol0), f = sol.feats.find(x => x.id === fid); if (!f || !f.fil) return { err: 'Eso no es un redondeo ni un chaflán.' }; if (!(r >= MIN)) return { err: 'La medida tiene que ser mayor.' };
  const sin = { ...sol, feats: sol.feats.filter(x => x !== f) }, ps = armar(sin), a = f.fil.E, b = add(a, mul(f.fil.e, f.fil.largo)), k = aristaCaras(ps, a, b), ch = chaflan == null ? !!f.fil.chaflan : !!chaflan;
  if (k) { const th = Math.acos(Math.max(-1, Math.min(1, dot(k.t1, k.t2)))), L = ch ? r : r / Math.tan(th / 2); if (!k.entra(L)) return { err: 'Esa medida no entra: se pasa de la cara.' }; }
  const g = featFilete({ ...f.fil, r, chaflan: ch }, f.id); if (!g) return { err: 'Esa medida no entra.' }; Object.assign(f, g); return { sol }; }
export function quitarFeat(sol0, fid) { const sol = copiar(sol0), i = sol.feats.findIndex(x => x.id === fid); if (i <= 0) return { err: 'Eso no se puede sacar.' }; const f = sol.feats[i]; sol.feats.splice(i, 1); sol.feats = sol.feats.filter(x => !(x.sobre && (x.sobre.startsWith(f.id + '|') || x.sobre.startsWith(f.id + '/')))); return { sol }; }
/* cambiarle el tamaño o la sección a una moldura ya hecha */
export function remoldurar(sol0, d, tipo, seccion) { const f = sol0.feats[0], m = f && f.mold; if (!m || typeof m !== 'object') return { err: 'Eso no es una moldura.' }; const a = f.pl.o, b = add(a, mul(f.pl.n, m.largo)); return moldura(a, b, { e: f.pl.n, t1: f.pl.u, t2: m.t2 }, tipo || m.tipo, d, seccion, sol0.id); }

/* más booleanas (Maxi 13/12/2026): recortar deja los dos (A sin lo de B); dividir deja tres pedazos: A sin B, B sin A y lo común */
/* ---------- vaciar (shell; lo resuelve el segundo núcleo) ----------
   El sólido entero pasa a ser un sólido anidado con «vac»: así todo lo que ya sabe de sólidos anidados (mover, escalar, estirar sus caras
   de afuera) sigue andando, y el vaciado se rehace solo. abre: los tags de las caras que se sacan; t: el espesor de la pared, hacia adentro. */
export const vaciado = sol => sol.feats.length === 1 && sol.feats[0].sol && sol.feats[0].vac ? sol.feats[0] : null;
export const tieneVaciado = sol => sol.feats.some(f => f.sol && (f.vac || tieneVaciado(f.sol)));
export function vaciar(sol0, tags, t) { if (!(t > 0)) return { err: 'El espesor de la pared tiene que ser mayor que cero.' }; if (!tags || !tags.length) return { err: 'Marcá al menos una cara para abrir.' };
  const sol = copiar(sol0), v = vaciado(sol);
  if (v) { const pre = v.id + '/'; v.vac = { t, abre: [...new Set(tags.map(x => String(x).startsWith(pre) ? String(x).slice(pre.length) : String(x)))] }; }
  else sol.feats = [{ id: 'f1', op: 'base', sol: { feats: sol.feats }, de: sol.id, vac: { t, abre: [...new Set(tags.map(String))] } }];
  if (NUCLEO) { const f = sol.feats[0], h = NUCLEO.operar(f, armar(f.sol)); if (!h) return { err: 'Con ese espesor y esas caras no se puede vaciar.' }; }
  return { sol }; }
export function desvaciar(sol0) { const v = vaciado(sol0); if (!v) return { err: 'Ese sólido no está vaciado.' }; const sol = copiar(sol0); sol.feats = v.sol.feats; return { sol }; }
/* ---------- redondear y achaflanar aristas con el segundo núcleo (Maxi 15/12/2026: el redondeo propio, arista por arista, no resuelve las
   esquinas ni los rincones) ----------
   Todas las aristas redondeadas de un sólido van juntas en una sola envoltura «red», para que OpenCascade arme las esquinas donde se
   encuentran. Cada una se guarda por las dos caras que se juntan en ella, así sigue valiendo si el sólido se mueve, se escala o se estira. */
const enPoliT = (p, Q, tol) => { if (Math.abs(dot(p.n, Q) - p.w) > tol) return false; for (let i = 0; i < p.v.length; i++) { const x = p.v[i], y = p.v[(i + 1) % p.v.length]; if (dot(cross(sub(y, x), sub(Q, x)), p.n) < -tol * Math.hypot(...sub(y, x))) return false; } return true; };
/* los tramos donde la cara de tag ta se encuentra con la de tag tb */
export function bordeEntre(ps, ta, tb) { const B = ps.filter(p => p.tag === tb), out = [];
  for (const p of ps) if (p.tag === ta) for (let i = 0; i < p.v.length; i++) { const u = p.v[i], v = p.v[(i + 1) % p.v.length], m = mul(add(u, v), .5); if (B.some(q => Math.abs(dot(q.n, p.n)) < 1 - 1e-6 && enPoliT(q, m, 1e-4))) out.push([u, v]); }
  return out; }
/* los tags de las dos caras que se encuentran en el tramo a–b */
export function carasDeArista(ps, a, b) { const M = mul(add(a, b), .5), ts = []; for (const p of ps) if (!ts.includes(p.tag) && enPoliT(p, M, 1e-4)) ts.push(p.tag); return ts.length === 2 ? ts : null; }
const envuelto = sol => sol.feats.length === 1 && sol.feats[0].sol && (sol.feats[0].vac || sol.feats[0].red) ? sol.feats[0] : null;
export const tieneNucleo = sol => sol.feats.some(f => f.sol && (f.vac || f.red || tieneNucleo(f.sol)));
/* dónde están los redondeos de un sólido: en la envoltura de afuera, o adentro de un vaciado. pre: lo que hay que sacarle a un tag de lo que se ve */
export function redondeos(sol) { const f = envuelto(sol); if (!f) return null; if (f.red) return { f, pre: f.id + '/', cont: sol }; if (f.vac) { const g = envuelto(f.sol); if (g && g.red) return { f: g, pre: f.id + '/' + g.id + '/', cont: f.sol, vac: f.vac }; } return null; }
const comprobar = sol => { if (!NUCLEO) return true; for (const f of sol.feats) if (f.sol) { if (!comprobar(f.sol)) return false; if ((f.vac || f.red) && !NUCLEO.operar(f, armar(f.sol))) return false; } return true; };
const interno = t => !/\|o\|/.test(t);
function ponerRed(cont, ta, tb, r, ch) { /* cont: { feats } sin vaciar por fuera; ta y tb: tags de lo que arma cont */
  const f = envuelto(cont);
  if (f && f.red) { const pre = f.id + '/'; if (!(ta.startsWith(pre) && tb.startsWith(pre) && interno(ta) && interno(tb))) return 'Esa arista toca un redondeo o un chaflán ya hecho: cambiale la medida o sacalo primero (tocándolo).';
    const a = ta.slice(pre.length), b = tb.slice(pre.length), L = f.red.lista, i = L.findIndex(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); if (i >= 0) { L[i] = { a, b, r, ch }; return i; } L.push({ a, b, r, ch }); return L.length - 1; }
  cont.feats = [{ id: 'f1', op: 'base', sol: { feats: cont.feats }, red: { lista: [{ a: ta, b: tb, r, ch }] } }]; return 0; }   /* devuelve el lugar en la lista, o un texto de error */
export function redondearN(sol0, a, b, r, chaflan) { if (!(r > 0)) return { err: 'Escribí la medida en cm.' }; const ts = carasDeArista(armar(sol0), a, b); if (!ts) return { err: 'Ahí no hay una arista entre dos caras.' };
  const sol = copiar(sol0), f = envuelto(sol); let e;
  /* en un sólido vaciado, las aristas de las caras originales se redondean antes de vaciar: así la pared queda pareja */
  if (f && f.vac && ts.every(t => t.startsWith(f.id + '/') && interno(t))) { const ya = envuelto(f.sol); e = ponerRed(f.sol, ts[0].slice(f.id.length + 1), ts[1].slice(f.id.length + 1), r, !!chaflan);
    if (typeof e === 'number' && !ya) f.vac.abre = f.vac.abre.map(t => f.sol.feats[0].id + '/' + t); }   /* las caras abiertas ahora se nombran a través de la envoltura nueva */
  else { e = ponerRed(sol, ts[0], ts[1], r, !!chaflan); if (typeof e === 'number' && sol.feats[0].sol && !sol.feats[0].de) sol.feats[0].de = sol.id; }
  if (typeof e !== 'number') return { err: e }; const no = { err: (chaflan ? 'Ese chaflán' : 'Ese radio') + ' no entra en esa arista (o choca con otro redondeo).' }; if (!comprobar(sol)) return no;
  if (NUCLEO) { const k = redondeos(sol); if (!k || NUCLEO.caidos(k.f, armar(k.f.sol)).includes(e)) return no; }
  return { sol }; }
const desenvolver = (cont, f) => { cont.feats = f.sol.feats; };
export function editarRed(sol0, i, r, chaflan) { const sol = copiar(sol0), k = redondeos(sol); if (!k || !k.f.red.lista[i]) return { err: 'Ese redondeo ya no está.' }; const x = k.f.red.lista[i]; x.r = r; if (chaflan != null) x.ch = !!chaflan;
  if (!comprobar(sol) || (NUCLEO && NUCLEO.caidos(k.f, armar(k.f.sol)).includes(i))) return { err: (x.ch ? 'Ese chaflán' : 'Ese radio') + ' no entra en esa arista.' }; return { sol }; }
export function quitarRed(sol0, i) { const sol = copiar(sol0), k = redondeos(sol); if (!k || !k.f.red.lista[i]) return { err: 'Ese redondeo ya no está.' }; k.f.red.lista.splice(i, 1); if (!k.f.red.lista.length) { desenvolver(k.cont, k.f); if (k.vac) k.vac.abre = k.vac.abre.map(t => t.startsWith(k.f.id + '/') ? t.slice(k.f.id.length + 1) : t); }
  return { sol }; }
/* para elegir uno ya hecho: cada redondeo con los tramos de su arista original, en el mundo */
/* cuántos redondeos de un sólido no se pueden aplicar con la forma que tiene ahora (siguen guardados) */
export function redondeosCaidos(sol) { if (!NUCLEO) return 0; let n = 0; const ver = c => { for (const f of c.feats) if (f.sol) { ver(f.sol); if (f.red) n += NUCLEO.caidos(f, armar(f.sol)).length; } }; ver(sol); return n; }
export function aristasRed(sol) { const k = redondeos(sol); if (!k) return []; const ps = armar(k.f.sol); return k.f.red.lista.map((x, i) => ({ i, r: x.r, ch: !!x.ch, segs: bordeEntre(ps, x.a, x.b) })); }
export function recortar(A, B) { return booleana(A, B, 'resta'); }
export function dividir(A, B, idComun) { const comun = booleana(A, B, 'inter'); comun.id = idComun; comun.nombre = idComun; return { a: booleana(A, B, 'resta'), b: booleana(B, A, 'resta'), comun }; }

/* medidas para la ficha */
export function medidas(ps) { if (!ps.length) return null; const { lo, hi } = C.caja(ps); return { x: hi[0] - lo[0], y: hi[1] - lo[1], z: hi[2] - lo[2], lo, hi, vol: C.volumen(ps) }; }

/* malla y aristas para el visor. geo.userData.tags[k] es la cara de origen del triángulo k (hit.faceIndex del raycaster). */
export function geometria(THREE, ps) {
  const P = [], N = [], tags = [];
  for (const p of ps) for (let i = 1; i < p.v.length - 1; i++) { for (const q of [p.v[0], p.v[i], p.v[i + 1]]) { P.push(q[0], q[1], q[2]); N.push(p.n[0], p.n[1], p.n[2]); } tags.push(p.tag); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.userData.tags = tags;
  const E = []; for (const [a, b] of aristasDe(ps)) E.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const bordes = new THREE.BufferGeometry(); bordes.setAttribute('position', new THREE.Float32BufferAttribute(E, 3));
  return { geo, bordes };
}

/* ---------- los redondeos y chaflanes del núcleo propio siguen a su arista (Maxi 15/12/2026: «cuando estiro una cara me elimina todos los
   redondeos») ----------
   Un redondeo propio es un prisma que se resta, puesto donde estaba la arista; si después la cara se estira, quedaba en el aire. Ahora cada
   uno guarda las dos caras que se juntan en su arista (fil.ta, fil.tb) y, después de cada operación que cambia la forma, se vuelve a hacer
   sobre esa arista donde haya quedado y con el largo que tenga. Si la arista ya no existe o la medida no entra, ese redondeo se va. */
const sinFil = sol => ({ ...sol, feats: sol.feats.filter(f => !f.fil) });
function marcarFil(sol) { let ps = null; for (const f of sol.feats) if (f.fil && !f.fil.ta) { ps = ps || armar(sinFil(sol)); const a = f.fil.E, b = add(a, mul(f.fil.e, f.fil.largo)), ts = carasDeArista(ps, a, b); if (ts) { f.fil.ta = ts[0]; f.fil.tb = ts[1]; } } return sol; }
function seguirFil(sol) { if (!sol || !sol.feats || !sol.feats.some(f => f.fil && f.fil.ta)) return sol; const ps = armar(sinFil(sol)), out = [];
  for (const f of sol.feats) { if (!(f.fil && f.fil.ta)) { out.push(f); continue; }
    const segs = bordeEntre(ps, f.fil.ta, f.fil.tb); if (!segs.length) continue;
    const o = segs[0][0], e0 = norm(sub(segs[0][1], o)); let lo = 1e9, hi = -1e9; for (const sg of segs) for (const q of sg) { const t = dot(sub(q, o), e0); lo = Math.min(lo, t); hi = Math.max(hi, t); }
    const a = add(o, mul(e0, lo)), b = add(o, mul(e0, hi)), k = aristaCaras(ps, a, b); if (!k || !k.saliente || hi - lo < MIN) continue;
    const th = Math.acos(Math.max(-1, Math.min(1, dot(k.t1, k.t2)))), L = f.fil.chaflan ? f.fil.r : f.fil.r / Math.tan(th / 2); if (!k.entra(L)) continue;
    const g = featFilete({ ...f.fil, E: dot(sub(b, a), k.e) > 0 ? a : b, e: k.e, t1: k.t1, t2: k.t2, largo: hi - lo }, f.id); if (g) out.push(g); }
  sol.feats = out; return sol; }
const conFil = op => (sol0, ...resto) => { const tiene = sol0 && sol0.feats && sol0.feats.some(f => f.fil); if (!tiene) return op(sol0, ...resto); const r = op(marcarFil(copiar(sol0)), ...resto); if (r && r.sol) r.sol = seguirFil(r.sol); else if (r && r.feats) return seguirFil(r); return r; };
export const empujar = conFil(empujar0), escalar = conFil(escalar0), escalarCara = conFil(escalarCara0), escalarSegmento = conFil(escalarSegmento0), moverSegmento = conFil(moverSegmento0), mover = conFil(mover0);
