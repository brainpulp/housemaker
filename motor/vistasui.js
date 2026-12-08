/* Vistas: lista de vistas fijas y guardadas (ir, ⟳ actualizar, × borrar) más «Guardar vista actual».
   La dibuja la barra de herramientas en su desplegable; por debajo usa el desplegable oculto #vistasSel y su lógica. */
export function initVistasUI(){
  const sel=document.getElementById('vistasSel');if(!sel)return null;
  const fire=v=>{sel.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function html(){const groups=[...sel.querySelectorAll('optgroup')];let h='';
    for(const g of groups){const ops=[...g.querySelectorAll('option')];h+=`<div class="fyg">${esc(g.label)}</div>`;
      h+=ops.length?ops.map(o=>`<div class="fyi"><button class="fyb" data-v="${esc(o.value)}">${esc(o.textContent)}</button>${o.value.startsWith('__')?'':`<button class="fyx" data-cut="${esc(o.value)}" data-tip="Cortes de «${esc(o.textContent)}»|Abre las seis reglas; lo que muevas queda guardado en esta vista">✂</button>`}${o.value.startsWith('__')?'':`<button class="fyx" data-upd="${esc(o.value)}" data-tip="Actualizar «${esc(o.textContent)}»|Toma la cámara, cortes y capas de ahora; conserva el nombre">⟳</button><button class="fyx" data-del="${esc(o.value)}" data-tip="Borrar «${esc(o.textContent)}»">×</button>`}</div>`).join(''):'<div class="fye">Ninguna todavía.</div>';}
    return h+`<div class="fysep"></div><button class="fyb fyacc" data-save>＋ Guardar vista actual…</button>`;}
  /* Maxi 2/12 («dame más control de la luz, en la herramienta de vistas»): sol, cielo, relleno y exposición; se guardan en este navegador, por casa */
  const LZ=[['lSol','Sol',0,3,.05,'Luz directa del sol: más = sombras más marcadas'],['lCielo','Cielo',0,2,.05,'Luz pareja del cielo: menos = más contraste, sombras más oscuras'],['lRel','Relleno',0,2,.05,'Luces de relleno sin sombra: menos = más volumen'],['lExp','Exposición',-2,2,.1,'Brillo general (en pasos de diafragma)']];
  function luzHtml(sinTit){const N=window.__visor&&window.__visor.noche;if(!N||!N.luz)return '';const v=N.luz();
    return (sinTit?'':`<div class="fysep"></div><div class="fyg">Luz</div>`)+LZ.map(([k,n,a,b,st,tip])=>`<label class="fyi" style="display:flex;align-items:center;gap:6px;padding:2px 8px" data-tip="${esc(n)}|${esc(tip)}"><span style="width:72px;font-size:12px">${n}</span><input type="range" min="${a}" max="${b}" step="${st}" value="${v[k]}" data-lz="${k}" style="flex:1"><span data-lzv="${k}" style="width:34px;text-align:right;font:11px var(--mono,monospace)">${(+v[k]).toFixed(k==='lExp'?1:2)}</span></label>`).join('')+`<button class="fyb" data-lzr>Luz por defecto</button>`;}
  function luzBind(el){el.oninput=e=>{const t=e.target.closest('[data-lz]');if(!t)return;const N=window.__visor&&window.__visor.noche;if(!N)return;const k=t.dataset.lz;N.luz({[k]:+t.value});const o=el.querySelector(`[data-lzv="${k}"]`);if(o)o.textContent=(+t.value).toFixed(k==='lExp'?1:2);};
    const r=el.querySelector('[data-lzr]');if(r)r.onclick=e=>{e.stopPropagation();const N=window.__visor&&window.__visor.noche;if(!N)return;const v=N.luz('reset');for(const [k] of LZ){const i=el.querySelector(`[data-lz="${k}"]`),o=el.querySelector(`[data-lzv="${k}"]`);if(i)i.value=v[k];if(o)o.textContent=(+v[k]).toFixed(k==='lExp'?1:2);}};}
  function renderInto(el,close){el.innerHTML=html()+luzHtml();luzBind(el);el.onclick=e=>{const t=e.target.closest('[data-v],[data-cut],[data-upd],[data-del],[data-save]');if(!t)return;close&&close();
      if(t.dataset.v!==undefined)fire(t.dataset.v);else if(t.dataset.cut!==undefined){sel.dataset.cur=t.dataset.cut;fire('__cut');}else if(t.dataset.upd!==undefined){sel.dataset.cur=t.dataset.upd;fire('__upd');}
      else if(t.dataset.del!==undefined){sel.dataset.cur=t.dataset.del;fire('__del');}else fire('__save');};}
  /* en el panel de Capas: un submenú plegable por grupo (Vistas fijas, Ambientes, Guardadas) */
  function renderGrupos(el,close,abiertos={},guardar){const groups=[...sel.querySelectorAll('optgroup')];let h='';
    for(const g of groups){const nom=g.label.replace(/\s*\(.*\)$/,'');const ops=[...g.querySelectorAll('option')];
      h+=`<details class="cpsub" data-g="${esc(nom)}"${abiertos[nom]?' open':''}><summary>${esc(nom)} <span style="color:var(--muted);font-size:11px">${ops.length}</span></summary>`+(ops.length?ops.map(o=>`<div class="fyi"><button class="fyb" data-v="${esc(o.value)}">${esc(o.textContent)}</button>${o.value.startsWith('__')?'':`<button class="fyx" data-cut="${esc(o.value)}" data-tip="Cortes de «${esc(o.textContent)}»">✂</button><button class="fyx" data-upd="${esc(o.value)}" data-tip="Actualizar «${esc(o.textContent)}»|Toma la cámara, cortes y capas de ahora">⟳</button><button class="fyx" data-del="${esc(o.value)}" data-tip="Borrar «${esc(o.textContent)}»">×</button>`}</div>`).join(''):'<div class="fye">Ninguna todavía.</div>')+'</details>';}
    el.innerHTML=h+'<button class="fyb fyacc" data-save>＋ Guardar vista actual…</button>';
    el.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{abiertos[d.dataset.g]=d.open;guardar&&guardar();}));
    el.onclick=e=>{const t=e.target.closest('[data-v],[data-cut],[data-upd],[data-del],[data-save]');if(!t)return;
      if(t.dataset.v!==undefined)fire(t.dataset.v);else if(t.dataset.cut!==undefined){sel.dataset.cur=t.dataset.cut;fire('__cut');}else if(t.dataset.upd!==undefined){sel.dataset.cur=t.dataset.upd;fire('__upd');}
      else if(t.dataset.del!==undefined){sel.dataset.cur=t.dataset.del;fire('__del');}else fire('__save');close&&close();};}
  /* Maxi 3/12: Escenas en pestañas (una por grupo de #vistasSel), con buscador; las acciones aparecen al pasar por la fila */
  function renderTabs(el,st,guardar,close){const groups=[...sel.querySelectorAll('optgroup')];if(!groups.length){el.innerHTML='<div class="fye">Sin escenas.</div>';return;}
    const nom=g=>g.label.replace(/\s*\(.*\)$/,'');if(!st.tab||!groups.some(g=>nom(g)===st.tab))st.tab=nom(groups[0]);const q=(st.q||'').toLowerCase();
    const g=groups.find(x=>nom(x)===st.tab),ops=[...g.querySelectorAll('option')].filter(o=>!q||o.textContent.toLowerCase().includes(q));
    const row=o=>`<div class="fyi"><button class="fyb" data-v="${esc(o.value)}" title="${esc(o.textContent)}">${esc(o.textContent)}</button>${o.value.startsWith('__')?'':`<button class="fyx" data-cut="${esc(o.value)}" data-tip="Cortes de «${esc(o.textContent)}»|Abre las seis reglas; lo que muevas queda guardado en esta escena">✂</button><button class="fyx" data-upd="${esc(o.value)}" data-tip="Actualizar «${esc(o.textContent)}»|Toma la cámara, cortes, capas y lo escondido de ahora; conserva el nombre">⟳</button><button class="fyx" data-del="${esc(o.value)}" data-tip="Borrar «${esc(o.textContent)}»">×</button>`}</div>`;
    el.innerHTML=`<div class="esct">${groups.map(x=>`<button data-tab="${esc(nom(x))}" aria-pressed="${nom(x)===st.tab}">${esc(nom(x))} <small style="color:var(--muted)">${x.querySelectorAll('option').length}</small></button>`).join('')}</div>`
      +`<input class="escq" type="search" placeholder="Buscar escena…" value="${esc(st.q||'')}"><div class="escl">${ops.length?ops.map(row).join(''):'<div class="fye">Ninguna.</div>'}</div><button class="fyacc" data-save>＋ Guardar esta escena…</button>`;
    const inp=el.querySelector('.escq');inp.addEventListener('input',()=>{st.q=inp.value;const pos=inp.selectionStart;renderTabs(el,st,guardar,close);const i2=el.querySelector('.escq');i2.focus();try{i2.setSelectionRange(pos,pos);}catch(e){}});
    ['keydown','pointerdown'].forEach(ev=>inp.addEventListener(ev,e=>e.stopPropagation()));
    /* Maxi 8/12: las filas se arrastran para ordenar la pestaña; ← → recorren las escenas en ese orden (vistas.js) */
    const VA=window.__visor&&window.__visor.vistas,list=el.querySelector('.escl');
    if(!q&&VA&&VA.reordenar&&list){let drag=null;
      list.querySelectorAll('.fyi').forEach(r=>{const b=r.querySelector('[data-v]');if(!b||b.dataset.v.startsWith('__'))return;r.draggable=true;r.dataset.id=b.dataset.v;
        r.addEventListener('dragstart',e=>{drag=r;r.classList.add('escarr');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',r.dataset.id);}catch(_){}});
        r.addEventListener('dragend',()=>{r.classList.remove('escarr');drag=null;});
        r.addEventListener('dragover',e=>{if(!drag||drag===r)return;e.preventDefault();const bb=r.getBoundingClientRect();list.insertBefore(drag,e.clientY>bb.top+bb.height/2?r.nextSibling:r);});});
      list.addEventListener('dragover',e=>{if(drag)e.preventDefault();});
      list.addEventListener('drop',e=>{if(!drag)return;e.preventDefault();VA.reordenar([...list.querySelectorAll('.fyi[data-id]')].map(r=>r.dataset.id));});
      if(!document.getElementById('escarrCss')){const c=document.createElement('style');c.id='escarrCss';c.textContent='.escl .fyi[draggable=true]{cursor:grab}.escl .fyi.escarr{opacity:.35}.eschint{font-size:11px;color:var(--muted);padding:4px 8px 0}';document.head.appendChild(c);}
      list.insertAdjacentHTML('afterend','<div class="eschint">Arrastrá las filas para ordenarlas. Con una escena elegida, ← → pasan a la anterior y a la siguiente.</div>');}
    el.onclick=e=>{const tb=e.target.closest('[data-tab]');if(tb){st.tab=tb.dataset.tab;guardar&&guardar();renderTabs(el,st,guardar,close);return;}
      const t=e.target.closest('[data-v],[data-cut],[data-upd],[data-del],[data-save]');if(!t)return;
      if(t.dataset.v!==undefined)fire(t.dataset.v);else if(t.dataset.cut!==undefined){sel.dataset.cur=t.dataset.cut;fire('__cut');}else if(t.dataset.upd!==undefined){sel.dataset.cur=t.dataset.upd;fire('__upd');}
      else if(t.dataset.del!==undefined){sel.dataset.cur=t.dataset.del;fire('__del');}else fire('__save');close&&close();};}
  /* los controles de luz solos, para el panel de Vistas (toolbar.js); si la luz de día todavía no arrancó, reintenta */
  const LZEL=new Set();window.addEventListener('hm-prefs',e=>{if(e.detail.keys.includes('carhue-sol'))for(const el of LZEL)luzInto(el);});/* Maxi 4/12: prefs.js */
  function luzInto(el,n=0){LZEL.add(el);const h=luzHtml(true);if(!h){if(n<40)setTimeout(()=>luzInto(el,n+1),250);return;}el.innerHTML=h;luzBind(el);}
  return {renderInto,renderGrupos,renderTabs,luzInto,grupos:true};
}
