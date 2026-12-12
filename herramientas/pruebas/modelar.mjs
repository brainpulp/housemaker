/* Prueba del modelado libre en el navegador (casas/taller): dibujar con el mouse, extruir, hueco sobre una cara, mover una cara, medidas escritas y deshacer.
   Uso: bash herramientas/armar.sh taller --prueba; python3 -m http.server 8765 --directory dist &
        URL=http://localhost:8765/taller/_prueba.html CHROMIUM=<chrome> node herramientas/pruebas/modelar.mjs [carpeta de capturas] */
import { chromium } from 'playwright';
const OUT = process.argv[2];
const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1300, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/TUNNEL|fonts|favicon|404|ERR_/.test(m.text())) errs.push('C ' + m.text().slice(0, 300)); });
await p.goto(process.env.URL || 'http://localhost:8765/taller/_prueba.html', { waitUntil: 'load', timeout: 120000 });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('carhue-calidad', 'minimo'); }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__ok3d && window.__modelar, null, { timeout: 120000 }); await p.waitForTimeout(3000);
let ok = true; const check = (c, t) => { console.log((c ? 'ok  ' : 'MAL ') + t); if (!c) ok = false; };
const foto = async n => { if (OUT) { await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/modelar-${n}.png` }); } };
const scr = P => p.evaluate(P => { const v = window.__visor, c = new v.THREE.Vector3(...P).project(v.camera), r = v.renderer.domElement.getBoundingClientRect(); return [r.left + (c.x + 1) / 2 * r.width, r.top + (1 - c.y) / 2 * r.height]; }, P);
const clic = async P => { const s = await scr(P); await p.mouse.move(s[0], s[1]); await p.waitForTimeout(120); await p.mouse.click(s[0], s[1]); await p.waitForTimeout(250); };
const arrastrar = async (A, B) => { const a = await scr(A), c = await scr(B); await p.mouse.move(a[0], a[1]); await p.waitForTimeout(150); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(a[0] + (c[0] - a[0]) * i / 8, a[1] + (c[1] - a[1]) * i / 8); await p.waitForTimeout(60); } await p.mouse.up(); await p.waitForTimeout(400); };
const herr = t => p.evaluate(t => window.__modelar.setTool(t), t);
const st = () => p.evaluate(async () => { const S = await import('./solidos.js'), E = window.__modelar.estado, o = {}; for (const s of Object.values(E.solidos)) { const m = S.medidas(S.armar(s)); o[s.id] = { x: +m.x.toFixed(2), y: +m.y.toFixed(2), z: +m.z.toFixed(2), vol: Math.round(m.vol), feats: s.feats.map(f => f.op).join(',') }; } return { sol: o, bo: Object.values(E.bocetos).map(b => ({ id: b.id, host: b.host, sobre: b.sobre, n: b.circ ? 'r' + b.circ.r : b.perfil.length })), partes: window.__visor.parts.map(x => x.id), tool: window.__modelar.tool }; });
/* una vista fija, para que los clics caigan siempre igual */
await p.evaluate(() => { const v = window.__visor; v.camera.position.set(330, 300, 330); v.controls.target.set(50, 20, -30); v.controls.update(); window.__despertar && window.__despertar(); }); await p.waitForTimeout(500);
const s0 = await st(); check(Object.keys(s0.sol).length === 0 && await p.evaluate(() => window.__modelar.abierto), 'carga vacía y con el panel abierto');
check(await p.evaluate(() => ['linea', 'rect', 'circulo', 'empujar'].every(k => document.querySelector(`#toolbar3d .tb[data-k=${k}]`))), 'la barra de herramientas tiene los cuatro botones');

/* 1. rectángulo de 100 × 60 en el piso */
await herr('rect'); await clic([0, 0, 0]); await clic([100, 0, -60]); let s = await st(); check(s.bo.length === 1 && s.bo[0].n === 4 && !s.bo[0].host, 'rectángulo en el piso → boceto: ' + JSON.stringify(s.bo)); await foto(1);
/* 2. extruir arrastrando, y corregir a 40 exactos escribiendo */
await herr('empujar'); await arrastrar([50, 0, -30], [50, 37, -30]); s = await st(); check(s.sol['SO-01'] && s.bo.length === 0 && s.sol['SO-01'].y > 25 && s.sol['SO-01'].y < 50, 'arrastrar el boceto lo extruye: ' + JSON.stringify(s.sol));
await p.keyboard.type('40'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); s = await st(); check(s.sol['SO-01'].y === 40 && s.sol['SO-01'].vol === 240000 && s.partes.includes('SO-01'), 'escribir 40 + Enter deja el alto exacto: ' + JSON.stringify(s.sol['SO-01'])); await foto(2);
/* 3. rectángulo sobre la tapa, con medidas escritas, y hueco de 10 */
await herr('rect'); await clic([20, 40, -20]); { const m = await scr([45, 40, -45]); await p.mouse.move(m[0], m[1]); await p.waitForTimeout(150); } await p.keyboard.type('20x20'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
s = await st(); check(s.bo.length === 1 && s.bo[0].host === 'SO-01' && s.bo[0].sobre === 'f1|b', 'rectángulo sobre la tapa, «20x20»: ' + JSON.stringify(s.bo)); await foto(3);
await herr('empujar'); await arrastrar([30, 40, -30], [30, 31, -30]); await p.keyboard.type('10'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
s = await st(); check(s.sol['SO-01'].feats === 'base,resta' && s.sol['SO-01'].vol === 236000, 'empujar hacia adentro hace un hueco de 20 × 20 × 10: ' + JSON.stringify(s.sol['SO-01'])); await foto(4);
/* 4. tirar de un costado 20 */
await arrastrar([100, 15, -30], [122, 15, -30]); await p.keyboard.type('20'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); s = await st(); check(s.sol['SO-01'].x === 120 && s.sol['SO-01'].vol === 240000 * 1.2 - 4000, 'tirar del costado: ' + JSON.stringify(s.sol['SO-01'])); await foto(5);
/* 5. deshacer vuelve a 100 */
await p.keyboard.press('Control+z'); await p.waitForTimeout(400); s = await st(); check(s.sol['SO-01'].x === 100, 'deshacer: ' + JSON.stringify(s.sol['SO-01']));
/* 6. círculo con radio escrito, sobre el piso, y extruirlo: otro sólido */
await herr('circulo'); await clic([170, 0, -30]); { const m = await scr([190, 0, -30]); await p.mouse.move(m[0], m[1]); await p.waitForTimeout(150); } await p.keyboard.type('25'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
await herr('empujar'); await arrastrar([170, 0, -30], [170, 30, -30]); await p.keyboard.type('60'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); s = await st();
check(s.sol['SO-02'] && s.sol['SO-02'].y === 60 && Math.abs(s.sol['SO-02'].x - 50) < .01, 'círculo r 25 extruido 60 → SO-02: ' + JSON.stringify(s.sol['SO-02'])); await foto(6);
/* 7. línea: triángulo con largos escritos y cierre en el primer punto */
await herr('linea'); await clic([0, 0, 60]); { const m = await scr([50, 0, 60]); await p.mouse.move(m[0], m[1]); await p.waitForTimeout(150); } await p.keyboard.type('80'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
await clic([80, 0, 110]); await clic([0, 0, 60]); s = await st(); check(s.bo.length === 1 && s.bo[0].n === 3, 'línea: tres puntos y cierre en el primero → boceto: ' + JSON.stringify(s.bo)); await foto(7);
/* 8. seleccionar y borrar */
await herr(''); await clic([100, 20, -30]); await foto('8a'); await clic([170, 60, -30]); check(await p.evaluate(() => window.__visor.selected) === 'SO-02', 'con Seleccionar, el clic elige el sólido'); await p.keyboard.press('Delete'); await p.waitForTimeout(400); s = await st(); check(!s.sol['SO-02'] && !s.partes.includes('SO-02'), 'Supr lo borra'); await foto(8);
/* 9. recargar: lo guardado vuelve (sin base, del navegador) */
await p.waitForTimeout(900); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__ok3d && window.__modelar, null, { timeout: 120000 }); await p.waitForTimeout(2500); s = await st(); check(s.sol['SO-01'] && s.sol['SO-01'].vol === 236000 && s.bo.length === 1, 'después de recargar sigue todo: ' + JSON.stringify(s.sol));
check(!errs.length, 'sin errores en la consola' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await b.close(); console.log(ok ? '\ntodo bien' : '\nhay pruebas MAL'); process.exit(ok ? 0 : 1);
