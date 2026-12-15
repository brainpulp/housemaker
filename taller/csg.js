/* Sólidos por árbol BSP: unión, resta e intersección de mallas cerradas hechas de polígonos convexos planos.
   Es la base del modelado libre (motor/solidos.js): cada sólido es una lista de prismas que se suman o se restan.
   Sin dependencias (no usa three): se prueba con node (herramientas/pruebas/solidos.mjs).

   Un polígono es { v: [[x,y,z], …] (convexo, antihorario visto desde afuera), n: [nx,ny,nz], w, tag }.
   «tag» viaja con cada pedazo cuando el polígono se parte: así, después de cualquier operación, cada cara
   sabe de qué prisma y de qué cara de ese prisma salió (es lo que deja empujar y tirar caras). */
const EPS = 1e-5;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function poligono(v, tag) {
  /* normal por Newell: aguanta vértices casi alineados */
  let n = [0, 0, 0];
  for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  const L = Math.hypot(n[0], n[1], n[2]); if (L < 1e-12) return null; n = [n[0] / L, n[1] / L, n[2] / L];
  return { v, n, w: dot(n, v[0]), tag };
}
const voltear = p => ({ v: p.v.slice().reverse(), n: [-p.n[0], -p.n[1], -p.n[2]], w: -p.w, tag: p.tag });

/* parte «p» por el plano (n, w): lo que queda delante, detrás o en el plano */
function partir(n, w, p, coF, coB, F, B) {
  let tipo = 0; const T = [];
  for (const q of p.v) { const t = dot(n, q) - w; const k = t < -EPS ? 2 : t > EPS ? 1 : 0; tipo |= k; T.push(k); }
  if (tipo === 0) (dot(n, p.n) > 0 ? coF : coB).push(p);
  else if (tipo === 1) F.push(p);
  else if (tipo === 2) B.push(p);
  else {
    const f = [], b = [];
    for (let i = 0; i < p.v.length; i++) {
      const j = (i + 1) % p.v.length, ti = T[i], tj = T[j], vi = p.v[i], vj = p.v[j];
      if (ti !== 2) f.push(vi); if (ti !== 1) b.push(vi);
      if ((ti | tj) === 3) { const t = (w - dot(n, vi)) / dot(n, sub(vj, vi)); const m = lerp(vi, vj, t); f.push(m); b.push(m); }
    }
    if (f.length >= 3) F.push({ v: f, n: p.n, w: p.w, tag: p.tag });
    if (b.length >= 3) B.push({ v: b, n: p.n, w: p.w, tag: p.tag });
  }
}

class Nodo {
  constructor(ps) { this.n = null; this.w = 0; this.f = null; this.b = null; this.ps = []; if (ps && ps.length) this.armar(ps); }
  invertir() { this.ps = this.ps.map(voltear); if (this.n) { this.n = [-this.n[0], -this.n[1], -this.n[2]]; this.w = -this.w; } if (this.f) this.f.invertir(); if (this.b) this.b.invertir(); const t = this.f; this.f = this.b; this.b = t; }
  recortar(ps) { if (!this.n) return ps.slice(); let F = [], B = []; for (const p of ps) partir(this.n, this.w, p, F, B, F, B); if (this.f) F = this.f.recortar(F); B = this.b ? this.b.recortar(B) : []; return F.concat(B); }
  recortarCon(o) { this.ps = o.recortar(this.ps); if (this.f) this.f.recortarCon(o); if (this.b) this.b.recortarCon(o); }
  todos() { let r = this.ps.slice(); if (this.f) r = r.concat(this.f.todos()); if (this.b) r = r.concat(this.b.todos()); return r; }
  armar(ps) {
    if (!ps.length) return; if (!this.n) { this.n = ps[0].n.slice(); this.w = ps[0].w; }
    const F = [], B = []; for (const p of ps) partir(this.n, this.w, p, this.ps, this.ps, F, B);
    if (F.length) { if (!this.f) this.f = new Nodo(); this.f.armar(F); }
    if (B.length) { if (!this.b) this.b = new Nodo(); this.b.armar(B); }
  }
}

export function union(A, B) { if (!A.length) return B.slice(); if (!B.length) return A.slice(); const a = new Nodo(A), b = new Nodo(B); a.recortarCon(b); b.recortarCon(a); b.invertir(); b.recortarCon(a); b.invertir(); a.armar(b.todos()); return a.todos(); }
export function resta(A, B) { if (!A.length || !B.length) return A.slice(); const a = new Nodo(A), b = new Nodo(B); a.invertir(); a.recortarCon(b); b.recortarCon(a); b.invertir(); b.recortarCon(a); b.invertir(); a.armar(b.todos()); a.invertir(); return a.todos(); }
export function interseccion(A, B) { if (!A.length || !B.length) return []; const a = new Nodo(A), b = new Nodo(B); a.invertir(); b.recortarCon(a); b.invertir(); a.recortarCon(b); b.recortarCon(a); a.armar(b.todos()); a.invertir(); return a.todos(); }

/* volumen encerrado (teorema de la divergencia): sirve para probar que el resultado es el que tiene que ser */
export function volumen(ps) { let V = 0; for (const p of ps) for (let i = 1; i < p.v.length - 1; i++) V += dot(p.v[0], cross(p.v[i], p.v[i + 1])); return V / 6; }
export function caja(ps) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of ps) for (const q of p.v) for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } return { lo, hi }; }

/* Aristas para dibujar: el contorno de cada región plana. Los polígonos que comparten plano se juntan y de sus lados
   se cancelan los que tienen otro al lado en sentido contrario, aunque estén partidos en tramos distintos
   (el BSP deja uniones en T). «suave(tag)» dice qué caras son facetas de una misma superficie curva: se juntan por tag y no
   se dibujan las aristas entre facetas. «clave(tag)» separa regiones del mismo plano: dos caras al ras con clave distinta
   conservan la arista que las divide. Devuelve [[a, b], …]. */
export function aristas(ps, suave, clave) {
  const Q = 1e-3, grupos = new Map();
  for (const p of ps) { const k = suave && suave(p.tag) ? 's|' + p.tag : p.n.map(x => Math.round(x / Q)).join(',') + '|' + Math.round(p.w / Q) + (clave ? '|' + clave(p.tag) : ''); let g = grupos.get(k); if (!g) grupos.set(k, g = []); g.push(p); }
  const out = [];
  for (const g of grupos.values()) {
    /* rectas del grupo: cada una con su dirección, un punto y los tramos (t0, t1, ±1) */
    const R = [];
    for (const p of g) for (let i = 0; i < p.v.length; i++) {
      const a = p.v[i], b = p.v[(i + 1) % p.v.length]; let d = sub(b, a); const L = Math.hypot(d[0], d[1], d[2]); if (L < 1e-7) continue; d = [d[0] / L, d[1] / L, d[2] / L];
      let r = null, s = 1;
      for (const x of R) { const c = dot(x.d, d); if (Math.abs(c) < 1 - 1e-7) continue; const e = sub(a, x.o), pe = dot(e, x.d); const h = Math.hypot(e[0] - x.d[0] * pe, e[1] - x.d[1] * pe, e[2] - x.d[2] * pe); if (h < 1e-4) { r = x; s = c > 0 ? 1 : -1; break; } }
      if (!r) { r = { d, o: a, t: [] }; R.push(r); }
      const ta = dot(sub(a, r.o), r.d), tb = dot(sub(b, r.o), r.d); r.t.push([Math.min(ta, tb), Math.max(ta, tb), s]);
    }
    for (const r of R) {
      const ev = []; for (const [t0, t1, s] of r.t) { ev.push([t0, s]); ev.push([t1, -s]); } ev.sort((x, y) => x[0] - y[0]);
      let c = 0, ini = null;
      for (let i = 0; i < ev.length;) { const t = ev[i][0]; let j = i; while (j < ev.length && ev[j][0] - t < 1e-4) { c += ev[j][1]; j++; }
        if (c !== 0 && ini == null) ini = t; else if (c === 0 && ini != null) { if (t - ini > 1e-4) out.push([[r.o[0] + r.d[0] * ini, r.o[1] + r.d[1] * ini, r.o[2] + r.d[2] * ini], [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t, r.o[2] + r.d[2] * t]]); ini = null; }
        i = j; }
    }
  }
  return out;
}
