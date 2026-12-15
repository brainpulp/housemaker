/* Segundo núcleo: OpenCascade (el de FreeCAD), compilado a WebAssembly, por medio de replicad (Maxi 14/12/2026).
   El núcleo propio (csg.js + solidos.js: prismas y BSP) sigue siendo el de todos los días. Este entra sólo para lo que el propio no da:
   por ahora el vaciado (shell). Se carga del CDN; adentro de un artifact de claude.ai el binario no baja (ver docs/DEUDA.md, 1c), así que
   ahí queda apagado y todo lo demás sigue igual. En GitHub Pages (brainpulp.github.io/housemaker/taller/) sí carga.

   El puente: un sólido nuestro (lista de prismas con suma / resta / intersección, y sólidos anidados) se rehace en OpenCascade con sus
   mismos prismas —los círculos, como círculos de verdad—, se opera allá, y vuelve como polígonos con tag, que es lo que el resto del
   motor ya sabe dibujar, medir y cortar. */
import * as S from './solidos.js';

const CDN = 'https://cdn.jsdelivr.net/npm/';
export const FUENTES = { nucleo: CDN + 'replicad-opencascadejs@1.2.1/dist/replicad_single.js', binario: CDN + 'replicad-opencascadejs@1.2.1/dist/replicad_single.wasm', replicad: CDN + 'replicad@1.2.2/dist/replicad.js' };
let R = null, estadoTxt = 'apagado', promesa = null, motivo = '';
export const listo = () => !!R;
export const estado = () => ({ listo: !!R, estado: estadoTxt, motivo });

/* arranca con las piezas ya traídas (lo usan las pruebas en node) */
export async function iniciar(fabrica, replicad, binario) { const OC = await fabrica(binario ? { wasmBinary: binario } : {}); replicad.setOC(OC); R = replicad; estadoTxt = 'listo'; S.usarNucleo({ operar, caidos }); return true; }
/* en el navegador: baja el núcleo (unos 7 MB comprimidos) la primera vez; después lo guarda el navegador. Nunca tira: devuelve true o false. */
export function cargar() {
  if (promesa) return promesa;
  if (typeof window !== 'undefined' && window.__OCC && window.__OCC.apagado) { estadoTxt = 'no'; motivo = 'apagado para la prueba'; return Promise.resolve(false); }   /* las pruebas del núcleo propio */
  const F = { ...FUENTES, ...(typeof window !== 'undefined' && window.__OCC || {}) }; estadoTxt = 'cargando';
  promesa = (async () => {
    try { const [m, rep, bin] = await Promise.all([import(F.nucleo), import(F.replicad), fetch(F.binario).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })]);
      await iniciar(m.default, rep, bin); return true;
    } catch (e) { estadoTxt = 'no'; motivo = String(e && e.message || e).slice(0, 160); return false; }
  })();
  return promesa;
}

/* ---------- de nuestros prismas a OpenCascade ---------- */
const basura = [];   /* lo intermedio se libera al terminar cada operación: el wasm no tiene recolector */
const T = x => { if (x && typeof x.delete === 'function') basura.push(x); return x; };
const limpiar = () => { for (const x of basura.splice(0)) { try { x.delete(); } catch (e) {} } };
function prismaOC(f) {
  const n = f.pl.n, W = (q, t) => S.aMundo(f.pl, q[0], q[1], t), alto = f.b - f.a;
  let cara;
  if (f.circ) cara = T(R.makeFace(T(R.assembleWire([T(R.makeCircle(f.circ.r, W(f.circ.c, f.a), n))]))));
  else cara = T(R.makePolygon(f.perfil.map(q => W(q, f.a))));
  return T(R.basicFaceExtrusion(cara, T(new R.Vector(S.mul(n, alto)))));
}
function solidoOC(sol) { let s = null;
  for (const f of sol.feats) { let q = f.sol ? solidoOC(f.sol) : prismaOC(f); if (f.sol && (f.vac || f.red)) q = f.vac ? vaciarOC(f, q, S.armar(f.sol)) : redondearOC(f, q, S.armar(f.sol));
    s = !s ? q : T(f.op === 'resta' ? s.cut(q) : f.op === 'inter' ? s.intersect(q) : s.fuse(q)); }
  return s; }

/* ---------- de OpenCascade a polígonos con tag ---------- */
const enPoli = (p, Q, tol) => { if (Math.abs(S.dot(p.n, Q) - p.w) > tol) return false; const v = p.v; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; if (S.dot(S.cross(S.sub(b, a), S.sub(Q, a)), p.n) < -tol * Math.hypot(...S.sub(b, a))) return false; } return true; };
const C3 = (a, b, c) => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
/* Cada cara que vuelve hereda el tag de la cara nuestra sobre la que cae (así se la puede seguir estirando); las caras nuevas
   —las de adentro del vaciado— llevan «<id>|o|<n>», y si son curvas terminan en «|q», que es como el motor reconoce lo redondo. */
function aPoligonos(shape, id, viejos, pre) {
  const m = shape.mesh({ tolerance: 0.02, angularTolerance: 0.13 }), V = m.vertices, I = m.triangles, P = i => [V[3 * i], V[3 * i + 1], V[3 * i + 2]], ps = [];
  const { lo, hi } = S.caja(viejos), tolC = Math.max(0.05, 0.004 * Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  let orden = 0; for (const g of m.faceGroups) { const tris = [], nro = ++orden; for (let k = g.start; k < g.start + g.count; k += 3) tris.push([P(I[k]), P(I[k + 1]), P(I[k + 2])]);
    if (!tris.length) continue;
    const n0 = S.norm(S.cross(S.sub(tris[0][1], tris[0][0]), S.sub(tris[0][2], tris[0][0]))), w0 = S.dot(n0, tris[0][0]);
    const plana = tris.every(t => t.every(q => Math.abs(S.dot(n0, q) - w0) < 1e-4));
    /* de qué cara nuestra es. Una plana: alcanza con que el centro de uno de sus triángulos caiga sobre un polígono viejo que mire para el
       mismo lado. Una curva (nuestras curvas son facetas): tienen que caer casi todos sobre la misma cara; si no, es una cara nueva
       —un redondeo arranca tangente a la cara de al lado y sus primeros triángulos se le parecen— */
    let tag = null; const paso = Math.max(1, Math.floor(tris.length / 16)), votos = {}; let n = 0;
    for (let k = 0; k < tris.length; k += paso) { const t = tris[k], c = C3(...t), nc = S.norm(S.cross(S.sub(t[1], t[0]), S.sub(t[2], t[0]))); n++;
      for (const p of viejos) if (S.dot(p.n, nc) > (plana ? 0.9999 : 0.98) && enPoli(p, c, plana ? 1e-3 : tolC)) { votos[p.tag] = (votos[p.tag] || 0) + 1; break; }
      if (plana && Object.keys(votos).length) break; }
    { const g = Object.entries(votos).sort((a, b) => b[1] - a[1])[0]; if (g && (plana || g[1] >= 0.9 * n)) tag = pre + g[0]; }
    if (!tag) tag = `${id}|o|${nro}` + (plana ? '' : '|q');
    for (const t of tris) { const q = S.poligonoCSG(t, tag); if (q) ps.push(q); } }
  return ps;
}

/* ---------- vaciar ---------- */
const memo = new Map();
function vaciarOC(f, q, viejos) { const pts = [];
  for (const tag of f.vac.abre || []) { let mejor = null, A = 0; for (const p of viejos) if (p.tag === tag) { let a = 0; for (let i = 1; i < p.v.length - 1; i++) a += Math.hypot(...S.cross(S.sub(p.v[i], p.v[0]), S.sub(p.v[i + 1], p.v[0]))); if (a > A) { A = a; mejor = p; } }
    if (mejor) pts.push(mejor.v.reduce((s, x) => S.add(s, x), [0, 0, 0]).map(x => x / mejor.v.length)); }
  if (!pts.length) throw new Error('sin caras abiertas');
  return T(q.shell(SIGNO * Math.abs(f.vac.t), c => c.either(pts.map(p => g => g.containsPoint(p))))); }
const valido = sh => { const OC = R.getOC(); let an = null; try { an = new OC.BRepCheck_Analyzer(sh.wrapped, true, false, false); return (an.IsValid_2 ? an.IsValid_2() : an.IsValid()); } catch (e) { return true; } finally { if (an) an.delete(); } };
const SIGNO = 1;    /* en replicad, positivo es hacia adentro: las medidas de afuera no cambian */
/* ---------- redondear y achaflanar ---------- */
function redondearOC(f, q, viejos) { const { lo, hi } = S.caja(viejos), diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const L = f.red.lista.map(x => { const segs = S.bordeEntre(viejos, x.a, x.b); if (!segs.length) throw new Error('arista perdida');
    /* cada tramo marca su arista por el punto medio; en una arista curva nuestros tramos son cuerdas, así que se busca con un poco de holgura */
    return { r: x.r, ch: !!x.ch, pts: segs.map(([u, v]) => ({ m: S.mul(S.add(u, v), .5), tol: Math.max(1e-3, Math.min(0.004 * diag, 0.2 * Math.hypot(...S.sub(v, u)))) })) }; });
  const medida = ch => e => { for (const x of L) if (x.ch === ch) for (const p of x.pts) if (new R.EdgeFinder().withinDistance(p.tol, p.m).shouldKeep(e)) return x.r; return null; };
  if (L.some(x => !x.ch)) q = T(q.fillet(medida(false)));
  if (L.some(x => x.ch)) q = T(q.chamfer(medida(true)));
  return q; }
/* la operación que usa solidos.armar: f es un sólido anidado con vac o con red; viejos, los polígonos de f.sol sin esa operación.
   Devuelve los polígonos (con el tag ya prefijado con el camino) o null si no se pudo. */
export function operar(f, viejos) {
  const k = JSON.stringify([f.id, f.sol.feats, f.vac || 0, f.red || 0]); if (memo.has(k)) return memo.get(k).ps;
  /* un intento: con todo, o (lista) con sólo algunos de los redondeos */
  const intento = lista => { let ps = null;
    try { const q0 = solidoOC(f.sol), v = f.vac ? vaciarOC(f, q0, viejos) : redondearOC(lista ? { ...f, red: { lista } } : f, q0, viejos); if (!valido(v)) throw new Error('no entra'); const Voc = R.measureVolume(v); ps = aPoligonos(v, f.id, viejos, f.id + '/'); if (!ps.length) throw new Error('quedó vacío');
      /* ni un vaciado hacia adentro ni un redondeo se salen de la caja del original, y la malla tiene que coincidir con el sólido: si no,
         la medida no entraba y OpenCascade devolvió cualquier cosa */
      const V0 = S.volumen(viejos), V1 = S.volumen(ps), A = S.caja(viejos), B = S.caja(ps), e = 1e-3;
      if (!(V1 > 1e-6) || (f.vac && V1 > V0 - 1e-6) || (f.red && Math.abs(V1 - V0) < 1e-9) || Math.abs(Voc - V1) > 0.02 * V0 || [0, 1, 2].some(i => B.lo[i] < A.lo[i] - e || B.hi[i] > A.hi[i] + e)) throw new Error('no entra'); }
    catch (e) { ps = null; }
    limpiar(); return ps; };
  let ps = intento(null), caidos = [];
  /* Un redondeo que dejó de entrar (o cuya arista ya no existe) no se tiene que llevar puestos a los demás (Maxi 15/12/2026: «cuando estiro
     una cara me elimina todos los redondeos»): se van sumando de a uno y quedan todos los que andan. Los que no, siguen guardados y vuelven
     solos cuando la forma lo permite. */
  if (!ps && f.red && f.red.lista.length > 1) { const van = []; for (let i = 0; i < f.red.lista.length; i++) { const t = intento([...van.map(j => f.red.lista[j]), f.red.lista[i]]); if (t) { van.push(i); ps = t; } else caidos.push(i); } }
  else if (!ps && f.red) caidos = f.red.lista.map((x, i) => i);
  if (!ps && typeof console !== 'undefined') console.warn(f.vac ? 'vaciar: no se pudo' : 'redondear: no se pudo');
  if (memo.size > 60) memo.delete(memo.keys().next().value); memo.set(k, { ps, caidos }); return ps;
}
/* cuáles de los redondeos de f no se pudieron aplicar con la forma que tiene ahora (índices de f.red.lista) */
export function caidos(f, viejos) { if (!f.red) return []; operar(f, viejos); const m = memo.get(JSON.stringify([f.id, f.sol.feats, f.vac || 0, f.red || 0])); return m ? m.caidos : []; }
