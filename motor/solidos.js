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
  return { o: limpio(mul(n, dot(n, p))), n, u };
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
  const p = perfilDe(f), ps = [], W = (q, t) => aMundo(f.pl, q[0], q[1], t), lado = i => f.circ ? `${f.id}|r` : `${f.id}|s|${i}`;
  for (const t of triangular(p)) { const a = C.poligono(t.map(i => W(p[i], f.b)), `${f.id}|b`); if (a) ps.push(a); const b = C.poligono(t.map(i => W(p[i], f.a)).reverse(), `${f.id}|a`); if (b) ps.push(b); }
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; const q = C.poligono([W(a, f.a), W(b, f.a), W(b, f.b), W(a, f.b)], lado(i)); if (q) ps.push(q); }
  return ps;
}
export function armar(sol) { let ps = []; for (const f of sol.feats) { const q = prisma(f); ps = f.op === 'resta' ? C.resta(ps, q) : C.union(ps, q); } return ps; }
export const volumen = C.volumen, caja = C.caja;
export const copiar = o => JSON.parse(JSON.stringify(o));

/* qué cara es «tag»: su prisma, su tipo (a, b: tapas; s: lado i; r: lado de un círculo), su normal hacia afuera del prisma y su contorno en el mundo */
export function cara(sol, tag) {
  const [fid, tipo, i] = String(tag || '').split('|'), f = sol.feats.find(x => x.id === fid); if (!f) return null;
  const p = perfilDe(f), v = ejeV(f.pl), W = (q, t) => aMundo(f.pl, q[0], q[1], t);
  if (tipo === 'a' || tipo === 'b') return { f, tipo, n: tipo === 'b' ? f.pl.n : mul(f.pl.n, -1), contorno: p.map(q => W(q, f[tipo])), plana: true };
  if (tipo === 's') { const k = +i, a = p[k], b = p[(k + 1) % p.length]; if (!a) return null; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    return { f, tipo, i: k, n: add(mul(f.pl.u, m[0]), mul(v, m[1])), contorno: [W(a, f.a), W(b, f.a), W(b, f.b), W(a, f.b)], plana: true }; }
  if (tipo === 'r') return { f, tipo, n: null, contorno: null, plana: false };
  return null;
}
const hijosDe = (sol, tag) => { const out = [], ver = t => { for (const f of sol.feats) if (f.sobre === t && !out.includes(f)) { out.push(f); for (const g of sol.feats) if (g.sobre && g.sobre.startsWith(f.id + '|')) ver(g.sobre); } }; ver(tag); return out; };

/* Empujar o tirar la cara «tag» una distancia d a lo largo de nVis, la normal con que se ve la cara en el sólido armado
   (en un hueco, la cara mira hacia adentro del prisma que lo cortó). Devuelve { sol } o { err }. No toca el original. */
export function empujar(sol0, tag, nVis, d) {
  const sol = copiar(sol0), c = cara(sol, tag); if (!c) return { err: 'Esa cara no se puede mover.' }; const f = c.f;
  if (c.tipo === 'a' || c.tipo === 'b') { const k = Math.sign(dot(nVis, f.pl.n)) || 1; f[c.tipo] += d * k; if (f.b - f.a < MIN) return { err: 'No queda espesor.' }; }
  else if (c.tipo === 's') { const k = Math.sign(dot(nVis, c.n)) || 1; const q = correrLado(f.perfil, c.i, d * k); if (!q) return { err: 'Hasta ahí no llega: el contorno se cruzaría.' }; f.perfil = q; }
  else { const k = f.op === 'resta' ? -1 : 1; const r = f.circ.r + d * k; if (r < MIN) return { err: 'El radio no puede ser menor.' }; f.circ.r = r; }
  /* lo dibujado sobre esa cara va con ella */
  if (c.tipo !== 'r') { const D = mul(nVis, d); for (const h of hijosDe(sol, tag)) h.pl.o = add(h.pl.o, D); }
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
export function mover(sol0, D) { const sol = copiar(sol0); for (const f of sol.feats) f.pl.o = add(f.pl.o, D); return sol; }

/* medidas para la ficha */
export function medidas(ps) { if (!ps.length) return null; const { lo, hi } = C.caja(ps); return { x: hi[0] - lo[0], y: hi[1] - lo[1], z: hi[2] - lo[2], lo, hi, vol: C.volumen(ps) }; }

/* malla y aristas para el visor. geo.userData.tags[k] es la cara de origen del triángulo k (hit.faceIndex del raycaster). */
export function geometria(THREE, ps) {
  const P = [], N = [], tags = [];
  for (const p of ps) for (let i = 1; i < p.v.length - 1; i++) { for (const q of [p.v[0], p.v[i], p.v[i + 1]]) { P.push(q[0], q[1], q[2]); N.push(p.n[0], p.n[1], p.n[2]); } tags.push(p.tag); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.userData.tags = tags;
  const E = []; for (const [a, b] of C.aristas(ps, t => /\|r$/.test(t))) E.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  const bordes = new THREE.BufferGeometry(); bordes.setAttribute('position', new THREE.Float32BufferAttribute(E, 3));
  return { geo, bordes };
}
