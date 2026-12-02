/* Cámara a la vista (Maxi 2/12/2026): «un display muy sutil que cuando saco una captura de pantalla diga exactamente la ubicación,
   la orientación y rotación de la cámara, para que cuando te lo presento sepas exactamente de dónde es sin que yo lo tenga que aclarar».
   · Abajo a la izquierda del 3D, en letra chica y apagada, dos renglones:
       cám x 12,34 y 5,60 z 3,20 · mira a x 8,00 y 4,50 z 1,20 · rumbo 135° · incl −18° · 35 mm
       hm1 carhue 1234 560 320 800 450 120 f35
     El primero es para leer (metros, coordenadas de planta: x, y en planta y z altura desde el piso de PB).
     El segundo es el código de cámara (cm enteros, mismo orden). La cámara nunca se inclina de costado (el horizonte queda siempre derecho),
     así que posición + punto al que mira + lente la definen entera. Si es paralela lleva «h<alto visible>»; si hay cortes, «xmin…», «zmax…» y «n<corte por nivel>».
   · Tocar el código lo copia. Pegarlo (Ctrl/Cmd+V sobre la página, fuera de un campo) o escribirlo en Vistas → «Ir a un código de cámara» vuelve a esa vista.
   · También por dirección: «#cam=hm1_carhue_1234_…» (la cáscara del hub lleva a la casa) o «?cam=…» en las páginas de prueba.
   Lo arranca createVisor (visor3d.js) en todas las casas. */

const C6K = ['xmin', 'xmax', 'ymin', 'ymax', 'zmin', 'zmax'];
const r1 = v => Math.round(v * 10) / 10;
const fmt = v => String(r1(v)).replace(/\.0$/, '');

/* casa actual: la del hub, o la carpeta de la página (dist/<casa>/_prueba.html) */
export function casaActual() {
  if (window.__casa) return window.__casa;
  const seg = location.pathname.split('/').filter(Boolean);
  return (seg.length >= 2 ? seg[seg.length - 2] : 'casa').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'casa';
}

/* estado → código. e = { casa, p:[x,y,z], t:[x,y,z] (planta, cm), fov, h?, c6?:{xmin:…}, n? } */
export function codificar(e) {
  const tk = ['hm1', e.casa, ...e.p.map(Math.round), ...e.t.map(Math.round), 'f' + fmt(e.fov)];
  if (e.h) tk.push('h' + Math.round(e.h));
  for (const k of C6K) if (e.c6 && e.c6[k] != null) tk.push(k + Math.round(e.c6[k]));
  if (e.n && +e.n) tk.push('n' + Math.round(+e.n));
  return tk.join(' ');
}

/* código → estado (o null). Tolera «#cam=», «?cam=», guiones bajos, comas, %20 y texto alrededor. */
export function decodificar(s) {
  if (!s) return null;
  try { s = decodeURIComponent(String(s)); } catch (e) { s = String(s); }
  const i = s.indexOf('hm1'); if (i < 0) return null;
  const tk = s.slice(i).replace(/[_~+,;|]/g, ' ').trim().split(/\s+/);
  const casa = (tk[1] || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  const num = tk.slice(2, 8).map(Number);
  if (!casa || num.length < 6 || num.some(v => !Number.isFinite(v))) return null;
  const e = { casa, p: num.slice(0, 3), t: num.slice(3, 6), fov: 35, c6: {} };
  for (const t of tk.slice(8)) {
    let m;
    if ((m = /^(xmin|xmax|ymin|ymax|zmin|zmax)(-?\d+(?:\.\d+)?)$/.exec(t))) e.c6[m[1]] = +m[2];
    else if ((m = /^f(\d+(?:\.\d+)?)$/.exec(t))) e.fov = +m[1];
    else if ((m = /^h(\d+(?:\.\d+)?)$/.exec(t))) e.h = +m[1];
    else if ((m = /^n(-?\d+(?:\.\d+)?)$/.exec(t))) e.n = +m[1];
    else break; /* lo que sigue ya no es del código */
  }
  return e;
}

export function initCamara(visor, view) {
  const casa = casaActual();
  /* estado actual en coordenadas de planta (3D: X = x, Y = altura, Z = y) */
  function estado() {
    const v = visor.getView(), est = visor.vistas && visor.vistas.estado ? visor.vistas.estado() : null;
    return { casa, p: [v.p[0], v.p[2], v.p[1]], t: [v.t[0], v.t[2], v.t[1]], fov: r1(visor.camera.fov), h: v.par ? v.h : 0, c6: est ? est.c6 : {}, n: est ? est.corte : 0 };
  }

  /* ---- el rótulo ---- */
  const host = view.parentElement || view;
  const hud = document.createElement('div'); hud.id = 'camHud';
  hud.style.cssText = 'position:absolute;left:6px;bottom:4px;z-index:5;font-family:var(--f-mono,ui-monospace,monospace);font-size:9px;line-height:1.3;color:var(--muted,#777);opacity:.6;pointer-events:none;white-space:nowrap;max-width:calc(100% - 96px)';
  hud.innerHTML = '<div id="camHudL" style="overflow:hidden;text-overflow:ellipsis"></div><div style="white-space:normal;overflow-wrap:anywhere"><span id="camHudC" title="Código de cámara: tocalo para copiarlo; pegalo en esta página (o en Vistas) para volver a esta vista" style="pointer-events:auto;cursor:copy;user-select:all"></span></div>';
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.appendChild(hud);
  const L = hud.querySelector('#camHudL'), C = hud.querySelector('#camHudC');
  const m = v => (v / 100).toFixed(2).replace('.', ',').replace('-', '−');
  let ult = '';
  function pintar() {
    const e = estado(), cod = codificar(e);
    if (cod === ult) return; ult = cod;
    const dx = e.t[0] - e.p[0], dy = e.t[1] - e.p[1], dz = e.t[2] - e.p[2];
    const rumbo = Math.round(((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360), incl = Math.round(Math.atan2(dz, Math.hypot(dx, dy)) * 180 / Math.PI);
    const lente = e.h ? `paralela, alto ${m(e.h)} m` : `${Math.round(12 / Math.tan(e.fov * Math.PI / 360))} mm (${fmt(e.fov)}°)`;
    L.textContent = `cám x ${m(e.p[0])} y ${m(e.p[1])} z ${m(e.p[2])} · mira a x ${m(e.t[0])} y ${m(e.t[1])} z ${m(e.t[2])} · rumbo ${rumbo}° · incl ${String(incl).replace('-', '−')}° · ${lente}`;
    C.textContent = cod;
  }
  /* 4 veces por segundo, sin despertar el dibujo */
  setInterval(() => { try { pintar(); } catch (e) {} }, 250); pintar();

  /* ---- copiar ---- */
  function copiar(t) {
    const ok = () => avisar('Código de cámara copiado');
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, () => viejo(t)); return; } } catch (e) {}
    viejo(t);
    function viejo(t) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) { avisar('No pude copiar: seleccioná el código'); } a.remove(); }
  }
  C.addEventListener('click', e => { e.stopPropagation(); copiar(C.textContent); });
  C.addEventListener('pointerdown', e => e.stopPropagation());
  let toast = null;
  function avisar(t) { if (!toast) { toast = document.createElement('div'); toast.style.cssText = 'position:absolute;left:6px;bottom:30px;z-index:6;font:11px/1.3 var(--f-mono,monospace);background:var(--panel,#fff);color:var(--ink,#222);border:1px solid var(--rule,#ccc);border-radius:3px;padding:3px 7px;pointer-events:none'; host.appendChild(toast); } toast.textContent = t; toast.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { toast.hidden = true; }, 2200); }

  /* ---- volver a una cámara ---- */
  function aplicar(s) {
    const e = typeof s === 'string' ? decodificar(s) : s;
    if (!e) return 'Eso no es un código de cámara (empieza con «hm1»).';
    if (e.casa !== casa) {
      if (window.__casa) { location.href = new URL('.', location.href).href + '?casa=' + e.casa + '#cam=' + codificar(e).replace(/ /g, '_'); return 'Abriendo ' + e.casa + '…'; }
      return 'Ese código es de «' + e.casa + '» y esta es «' + casa + '».';
    }
    const cam = { p: [e.p[0], e.p[2], e.p[1]], t: [e.t[0], e.t[2], e.t[1]], fov: e.fov, par: !!e.h, h: e.h || undefined };
    visor.setParalela(!!e.h);
    if (visor.vistas && visor.vistas.aplicarCodigo) visor.vistas.aplicarCodigo({ cam, c6: e.c6 || {}, corte: e.n ? String(e.n) : '0' });
    else visor.fly(cam.p, cam.t, cam);
    window.__despertar && window.__despertar();
    return 'Listo: cámara ' + codificar(e);
  }

  /* pegar el código en cualquier lugar de la página (fuera de un campo de texto) */
  document.addEventListener('paste', ev => {
    const t = ev.target; if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable)) return;
    const s = (ev.clipboardData || window.clipboardData || { getData: () => '' }).getData('text');
    if (!s || s.indexOf('hm1') < 0) return; ev.preventDefault(); avisar(aplicar(s));
  });

  /* al abrir: #cam=… o ?cam=… (se espera a que las vistas y el recorrido de arranque terminen) */
  {
    const h = /(?:^|[#&])cam=([^&]+)/.exec(location.hash), q = new URLSearchParams(location.search).get('cam');
    const s = (h && h[1]) || q;
    if (s && decodificar(s)) setTimeout(() => avisar(aplicar(s)), 1800);
  }

  const api = { estado, codigo: () => codificar(estado()), aplicar, codificar, decodificar };
  visor.camara = api; window.__camara = api;
  return api;
}
