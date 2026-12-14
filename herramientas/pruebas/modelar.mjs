/* Prueba del modelado libre en el navegador (casas/taller): dibujar con el mouse, extruir, hueco sobre una cara, mover una cara, medidas escritas y deshacer.
   Uso: bash herramientas/armar.sh taller --prueba; python3 -m http.server 8765 --directory dist &
        URL=http://localhost:8765/taller/_prueba.html CHROMIUM=<chrome> node herramientas/pruebas/modelar.mjs [carpeta de capturas] */
import { chromium } from 'playwright';
const OUT = process.argv[2];
const b = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1300, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message + ' @ ' + String(e.stack).split('\n').slice(1, 4).join(' < '))); p.on('console', m => { if (m.type() === 'error' && !/TUNNEL|fonts|favicon|404|ERR_/.test(m.text())) errs.push('C ' + m.text().slice(0, 300)); });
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
check(await p.evaluate(() => ['linea', 'rect', 'circulo', 'estirar', 'mover'].every(k => document.querySelector(`#toolbar3d .tb[data-k=${k}]`)) && !document.querySelector('#toolbar3d .tb[data-k=empujar]')), 'la barra de herramientas tiene Línea, Rectángulo, Círculo, Mover y un solo Estirar');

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
/* 4b. modo +: tocar Ctrl y tirar de la tapa agrega una sección; deshacer la saca */
await p.keyboard.press('Control'); check(await p.evaluate(() => window.__modelar.mas), 'tocar Ctrl prende el modo +');
await arrastrar([80, 40, -30], [80, 62, -30]); await p.keyboard.type('15'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); s = await st(); check(s.sol['SO-01'].feats === 'base,resta,suma' && s.sol['SO-01'].y === 55, 'modo +: sección nueva de 15 sobre la tapa: ' + JSON.stringify(s.sol['SO-01'])); await foto('4b');
await p.keyboard.press('Control'); check(!(await p.evaluate(() => window.__modelar.mas)), 'tocar Ctrl otra vez lo apaga'); await p.keyboard.press('Control+z'); await p.waitForTimeout(400); s = await st(); check(s.sol['SO-01'].feats === 'base,resta' && s.sol['SO-01'].y === 40, 'deshacer saca la sección');
/* 4c. arrancar en la arista de la tapa y seguir sobre el costado: el boceto cae en el costado */
await herr('rect'); await clic([20, 40, 0]); await clic([50, 15, 0]); s = await st(); check(s.bo.length === 1 && s.bo[0].sobre === 'f1|s|0', 'rectángulo desde la arista de arriba hacia el frente: cae en el frente: ' + JSON.stringify(s.bo)); await foto('4c');
await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await p.keyboard.press('p'); check((await st()).tool === 'empujar', 'la tecla P elige Empujar / tirar');
/* 4d. enganche: tirar del costado y apoyar el cursor en un vértice de otro sólido lo lleva justo hasta ahí */
await p.evaluate(async () => { const S = await import('./solidos.js'); const r = S.extruir({ id: 'B', pl: S.plano([0, 0, 0], [0, 1, 0]), perfil: S.perfil([[143.7, 0], [170, 0], [170, 20], [143.7, 20]]), circ: null }, 30, null, 'SO-09'); window.__modelar.cambiar(s => { s.solidos['SO-09'] = r.sol; }); }); await p.waitForTimeout(500);
await herr('empujar'); await arrastrar([120, 15, -30], [143.7, 30, 0]); s = await st(); check(Math.abs(s.sol['SO-01'].x - 143.7) < 1e-6, 'enganche a un vértice de otro sólido: el costado llega a x = 143,7: ' + s.sol['SO-01'].x); await foto('4d');
await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await p.evaluate(() => window.__modelar.borrarSolido('SO-09')); await p.waitForTimeout(300);
/* 4e. mover: se elige con un clic, aparece el gizmo; flecha = un eje, cuadradito = dos ejes, cuerpo = sobre el piso con enganche */
const loDe = id => p.evaluate(async id => { const S = await import('./solidos.js'); const m = S.medidas(S.armar(window.__modelar.estado.solidos[id])); return [m.lo, m.hi]; }, id);
const gz = async (dir, px) => { const g = await p.evaluate(() => window.__modelar.gizmo()); return g.c.map((v, i) => v + dir[i] * px * g.k); };
await p.keyboard.press('m'); check((await st()).tool === 'mover', 'la tecla M elige Mover'); check(!(await p.evaluate(() => window.__modelar.gizmo().visible)), 'sin nada elegido no hay gizmo');
const caja0 = (await loDe('SO-01'))[0];
await arrastrar([60, 20, 0], [90, 20, 0]); check(Math.abs((await loDe('SO-01'))[0][0] - caja0[0]) < 1e-6, 'sin elegirlo, arrastrar sobre el sólido no lo mueve (orbita)');
await p.evaluate(() => { const v = window.__visor; v.camera.position.set(330, 300, 330); v.controls.target.set(50, 20, -30); v.controls.update(); }); await p.waitForTimeout(400);
await clic([60, 20, 0]); check(await p.evaluate(() => window.__modelar.elegido === 'SO-01' && window.__modelar.gizmo().visible), 'un clic lo elige y aparece el gizmo'); await foto('4e');
{ const a = await gz([1, 0, 0], 50); await arrastrar(a, [a[0] + 30, a[1], a[2]]); await p.keyboard.type('30'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); const lo = (await loDe('SO-01'))[0]; check(Math.abs(lo[0] - caja0[0] - 30) < 1e-6 && Math.abs(lo[1] - caja0[1]) < 1e-6 && Math.abs(lo[2] - caja0[2]) < 1e-6, 'flecha x: 30 en x y nada más: ' + JSON.stringify(lo)); await p.keyboard.press('Control+z'); await p.waitForTimeout(400); }
check(await p.evaluate(() => window.__modelar.elegido === 'SO-01' && window.__modelar.gizmo().visible), 'después de deshacer sigue elegido, con su gizmo');
{ const a = await gz([0, 1, 0], 50); await arrastrar(a, [a[0], a[1] + 25, a[2]]); await p.keyboard.type('25'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); const lo = (await loDe('SO-01'))[0]; check(Math.abs(lo[1] - 25) < 1e-6 && Math.abs(lo[0] - caja0[0]) < 1e-6, 'flecha de alto: sube 25: ' + JSON.stringify(lo)); await p.keyboard.press('Control+z'); await p.waitForTimeout(400); }
{ const a = await gz([30 / 50, 0, 30 / 50], 50); await arrastrar(a, [a[0] + 20, a[1], a[2] + 10]); let lo = (await loDe('SO-01'))[0]; check(Math.abs(lo[1] - caja0[1]) < 1e-6 && Math.abs(lo[0] - caja0[0]) > 5 && Math.abs(lo[2] - caja0[2]) > 2, 'cuadradito del piso: se mueve en x e y a la vez: ' + JSON.stringify(lo));
  await p.keyboard.type('20x10'); await p.keyboard.press('Enter'); await p.waitForTimeout(400); lo = (await loDe('SO-01'))[0]; check(Math.abs(lo[0] - caja0[0] - 20) < 1e-6 && Math.abs(lo[2] - caja0[2] - 10) < 1e-6, '«20x10» + Enter lo deja exacto: ' + JSON.stringify(lo)); await p.keyboard.press('Control+z'); await p.waitForTimeout(400); }
{ const a = await gz([30 / 50, 30 / 50, 0], 50); await arrastrar(a, [a[0] + 15, a[1] + 20, a[2]]); const lo = (await loDe('SO-01'))[0]; check(Math.abs(lo[2] - caja0[2]) < 1e-6 && lo[1] > 5 && lo[0] - caja0[0] > 3, 'cuadradito vertical: x y alto a la vez, sin correrse en y: ' + JSON.stringify(lo)); await foto('4f'); await p.keyboard.press('Control+z'); await p.waitForTimeout(400); }
/* esquina con esquina: agarro el cuerpo de la esquina de arriba y lo apoyo en la esquina de otro sólido */
await p.evaluate(async () => { const S = await import('./solidos.js'); const r = S.extruir({ id: 'B', pl: S.plano([0, 0, 0], [0, 1, 0]), perfil: S.perfil([[157.3, -40], [190, -40], [190, -10], [157.3, -10]]), circ: null }, 40, null, 'SO-07'); window.__modelar.cambiar(s => { s.solidos['SO-07'] = r.sol; }); }); await p.waitForTimeout(500);
await arrastrar([120, 40, 0], [157.3, 40, 40]); { const [lo, hi] = await loDe('SO-01'); check(Math.abs(hi[0] - 157.3) < 1e-6 && Math.abs(hi[2] - 40) < 1e-6 && Math.abs(lo[1] - caja0[1]) < 1e-6, 'esquina con esquina: la esquina de SO-01 queda en (157,3 · 40): ' + JSON.stringify(hi)); } await foto('4f2');
await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await p.evaluate(() => window.__modelar.borrarSolido('SO-07')); await p.waitForTimeout(300);
/* un boceto apoyado en el sólido va con él */
await herr('rect'); await clic([60, 40, -10]); await clic([80, 40, -25]); await p.keyboard.press('m'); await clic([60, 20, 0]); { const a = await gz([1, 0, 0], 50); await arrastrar(a, [a[0] + 15, a[1], a[2]]); } await p.keyboard.type('15'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
{ const bx = await p.evaluate(() => { const b = Object.values(window.__modelar.estado.bocetos)[0]; return b ? [b.pl.o, b.perfil.map(q => q[0]), b.host] : null; }); check(bx && bx[2] === 'SO-01' && Math.abs(Math.min(...bx[1]) + bx[0][0] - 75) < 1e-6, 'el boceto dibujado sobre el sólido se mueve con él: ' + JSON.stringify(bx)); }
await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
await p.keyboard.press('Escape'); check(await p.evaluate(() => window.__modelar.elegido === null && !window.__modelar.gizmo().visible), 'Esc suelta lo elegido y el gizmo se va');
/* 4g. booleana: un cubo que se pisa con la caja, restado */
await p.evaluate(async () => { const S = await import('./solidos.js'); const r = S.extruir({ id: 'B', pl: S.plano([0, 0, 0], [0, 1, 0]), perfil: S.perfil([[100, 10], [150, 10], [150, 30], [100, 30]]), circ: null }, 40, null, 'SO-08'); window.__modelar.cambiar(s => { s.solidos['SO-08'] = r.sol; }); }); await p.waitForTimeout(500);
check(await p.evaluate(() => !!document.querySelector('#toolbar3d .tbg[data-g=unir] .tb[data-k=unir]')), 'la barra de herramientas tiene el grupo de booleanas'); await p.evaluate(() => window.__modelar.bool('union')); await p.waitForTimeout(700); check(await p.evaluate(() => window.__modelar.tool === 'bool' && document.querySelector('#toolbar3d .tb[data-k=unir]').getAttribute('aria-pressed') === 'true'), 'Unir queda marcado en la barra');
await p.click('#modPanel [data-bool=resta]'); await clic([60, 40, -50]); await clic([145, 40, -20]); s = await st(); check(!s.sol['SO-08'] && s.sol['SO-01'].vol === 284000 - 20 * 20 * 40 && s.sol['SO-01'].feats === 'base,resta,resta', 'Restar: SO-08 le saca su parte a SO-01 y desaparece: ' + JSON.stringify(s.sol)); await foto('4g');
await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await p.evaluate(() => window.__modelar.borrarSolido('SO-08')); await p.waitForTimeout(300); await herr('empujar');
/* 4h. Tab con una herramienta de dibujo: plano vertical en el aire */
await herr('rect'); await p.keyboard.press('Tab'); await clic([-60, 0, 40]); { const m = await scr([-30, 30, 40]); await p.mouse.move(m[0], m[1]); await p.waitForTimeout(150); } await p.keyboard.type('30x20'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); s = await st();
{ const b = await p.evaluate(() => Object.values(window.__modelar.estado.bocetos).map(b => b.pl.n)); check(b.length === 1 && Math.abs(b[0][2]) === 1, 'Tab: el rectángulo queda en un plano vertical: normal ' + JSON.stringify(b)); } await foto('4h');
await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Control+z'); await p.waitForTimeout(300); await herr('empujar');
/* 5. deshacer vuelve a 100 */
await arrastrar([120, 15, -30], [100, 15, -30]); s = await st(); check(s.sol['SO-01'].x === 100, 'empujar el costado de vuelta: ' + JSON.stringify(s.sol['SO-01']));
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
