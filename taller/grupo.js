/* Modo grupo (Maxi 29/11: «si doble-click, se desagrupe y pueda ver las medidas de los elementos de cada grupo, modificar los colores, etc.
   y que al hacer click elsewhere vuelva a agruparse»). Funciona igual en todas las casas:
   · Muebles (lo llama equipamiento.js): doble clic sobre un mueble entra al mueble, como en Figma o Illustrator. La casa y los otros muebles
     se atenúan, cada parte del mueble se elige con un clic (o desde la lista de la barra), muestra su ancho, fondo y alto (cotas naranjas en el 3D
     y en la barra) y se le cambia el material o el color. Un clic afuera del mueble o Esc lo vuelve a agrupar (Esc lo deja elegido).
     Lo pintado se guarda en el mueble, con su escenario: item.pz = {k: {m?: material de la paleta, c?: '#color'}}, k = número de la parte
     en el orden de mallasGrupo(). aplicarPz lo vuelve a poner en cada armado.
   · Piezas del edificio con partes (tablas, cabios, vidrios…): el doble clic lo maneja pintura.js, que usa cajaOrientada, dibujarCaja y
     visor.setFocus de acá para atenuar el resto y medir la parte. */

/* partes de un mueble: las mallas visibles, sin el ícono, sin la caja provisoria de los modelos 3D y sin lo que agrega este módulo */
export function mallasGrupo(g){const r=[];g.traverse(o=>{if(o.isMesh&&!o.isSprite&&!o.userData.ph&&!o.userData.grupoOv)r.push(o);});return r;}

/* aplica item.pz a las mallas del grupo; se puede llamar las veces que haga falta (primero deshace lo anterior) */
export function aplicarPz(THREE,g,m,{MAT,MADERAS,uvMadera}){
  if(g.userData.pzMats){for(const x of g.userData.pzMats)x.dispose();}g.userData.pzMats=[];
  const ms=mallasGrupo(g);for(const o of ms)if(o.userData.mat0){o.material=o.userData.mat0;delete o.userData.mat0;}
  const pz=m&&m.pz;if(!pz||typeof pz!=='object')return;
  for(const [k,v] of Object.entries(pz)){const o=ms[+k];if(!o||!v)continue;o.userData.mat0=o.material;let mat=o.material;
    if(v.m&&MAT[v.m]&&!Array.isArray(mat)){mat=MAT[v.m];if(MADERAS[v.m]&&!o.userData.glb&&uvMadera){try{uvMadera(THREE,o.geometry);}catch(e){}}}
    if(v.c){const tinta=x=>{const c=x.clone();c.color&&c.color.set(v.c);g.userData.pzMats.push(c);return c;};mat=Array.isArray(mat)?mat.map(tinta):tinta(mat);}
    o.material=mat;}}

/* caja de una malla (o de un tramo de sus triángulos: a, n en índices): con ejes dados (p. ej. los del mueble) o, si no, los que salen
   de las aristas de los triángulos (la dirección que más se repite y la que más se repite a 90° de ella): así un cabio inclinado mide su largo real */
export function cajaOrientada(THREE,o,a=0,n=null,ejes=null){
  const geo=o.geometry,P=geo&&geo.attributes.position;if(!P)return null;const I=geo.index;o.updateMatrixWorld(true);const M=o.matrixWorld;
  const tot=I?I.count:P.count,fin=n==null?tot:Math.min(tot,a+n);const ix=i=>I?I.getX(i):i;
  const V=i=>new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(M);
  const usados=new Set(),pts=[];const paso=Math.max(1,Math.floor((fin-a)/3/30000))*3;/* hasta ~30.000 triángulos */
  const votos=new Map();
  for(let t=a;t+2<fin;t+=paso){const q=[ix(t),ix(t+1),ix(t+2)],W=q.map(V);for(let j=0;j<3;j++)if(!usados.has(q[j])){usados.add(q[j]);pts.push(W[j]);}
    if(ejes)continue;
    for(let j=0;j<3;j++){const d=W[(j+1)%3].clone().sub(W[j]);const L=d.length();if(L<1e-3)continue;d.divideScalar(L);
      if(d.x<-1e-6||(Math.abs(d.x)<=1e-6&&(d.y<-1e-6||(Math.abs(d.y)<=1e-6&&d.z<0))))d.negate();
      const k=d.x.toFixed(2)+','+d.y.toFixed(2)+','+d.z.toFixed(2);const e=votos.get(k);if(e)e.n++;else votos.set(k,{n:1,d});}}
  if(!pts.length)return null;
  let E=ejes;
  if(!E){const vs=[...votos.values()].sort((x,y)=>y.n-x.n);const d1=vs[0]&&vs[0].d;const v2=d1&&vs.find(v=>Math.abs(v.d.dot(d1))<.05);
    if(d1&&v2){const d3=new THREE.Vector3().crossVectors(d1,v2.d).normalize(),d2=new THREE.Vector3().crossVectors(d3,d1).normalize();E=[d1.clone(),d2,d3];}
    else E=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];}
  const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(const p of pts)for(let i=0;i<3;i++){const s=p.dot(E[i]);if(s<mn[i])mn[i]=s;if(s>mx[i])mx[i]=s;}
  return {ejes:E,min:mn,max:mx,tam:mx.map((v,i)=>v-mn[i])};}

/* contorno naranja de la caja y sus tres cotas, en las aristas que salen de la esquina más cercana a la cámara; todo en el grupo «capa» (en la escena) */
export function dibujarCaja(visor,capa,caja,textos){
  const {THREE,camera}=visor;if(!caja)return;const E=caja.ejes;
  const P=(s0,s1,s2)=>E[0].clone().multiplyScalar(s0).addScaledVector(E[1],s1).addScaledVector(E[2],s2);
  const c=[];for(const i of [0,1])for(const j of [0,1])for(const k of [0,1])c.push(P(i?caja.max[0]:caja.min[0],j?caja.max[1]:caja.min[1],k?caja.max[2]:caja.min[2]));
  const ar=[[0,4],[1,5],[2,6],[3,7],[0,2],[1,3],[4,6],[5,7],[0,1],[2,3],[4,5],[6,7]];/* x, y, z */
  const pts=[];for(const [a,b] of ar)pts.push(c[a],c[b]);
  const ls=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xff7a00,depthTest:false,transparent:true,opacity:.95}));ls.renderOrder=2001;ls.raycast=()=>{};capa.add(ls);
  if(!visor.etiqueta)return;let ci=0,dm=Infinity;c.forEach((p,i)=>{const d=p.distanceTo(camera.position);if(d<dm){dm=d;ci=i;}});
  const bi=[(ci>>2)&1,(ci>>1)&1,ci&1];
  for(let ax=0;ax<3;ax++){if(caja.tam[ax]<.05)continue;const s=[0,1,2].map(i=>i===ax?(caja.min[i]+caja.max[i])/2:(bi[i]?caja.max[i]:caja.min[i]));
    visor.etiqueta(textos?textos[ax]:visor.f1(caja.tam[ax]),P(...s).toArray(),'edge',capa,true);}}

export function initGrupo(visor,ctx){
  const {THREE}=visor;const {groups,item,guardar,MAT,MADERAS,MATERIALES,PALETA}=ctx;
  const f1=visor.f1||(n=>String(Math.round(n*10)/10));
  const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let G=null;/* {id, g, k} */
  const capa=new THREE.Group();capa.name='grupoCotas';visor.scene.add(capa);
  const fantasma=new THREE.MeshBasicMaterial({color:0x9aa0a6,transparent:true,opacity:.07,depthWrite:false});
  let fant=[],ov=null,focoPrev=null;
  const desp=()=>{window.__despertar&&window.__despertar();};

  /* ---- atenuar lo demás ---- */
  function atenuar(){for(const [id,g] of groups){if(G&&id===G.id)continue;g.traverse(o=>{if(o.userData.grF)return;if(o.isSprite){o.userData.grF={v:o.visible};o.visible=false;fant.push(o);return;}
      if(o.isMesh){o.userData.grF={m:o.material};o.material=fantasma;fant.push(o);}});}}
  function desatenuar(){for(const o of fant){const f=o.userData.grF;if(!f)continue;if('v' in f)o.visible=f.v;else o.material=f.m;delete o.userData.grF;}fant=[];}

  /* ---- la parte elegida ---- */
  const ejesDe=g=>{g.updateMatrixWorld(true);const q=g.getWorldQuaternion(new THREE.Quaternion());return [new THREE.Vector3(1,0,0).applyQuaternion(q),new THREE.Vector3(0,1,0).applyQuaternion(q),new THREE.Vector3(0,0,1).applyQuaternion(q)];};
  const medida=(o,g)=>cajaOrientada(THREE,o,0,null,ejesDe(g));
  /* ancho (x del mueble), fondo (z) y alto (y), en cm */
  const txt=c=>c?`${f1(c.tam[0])} × ${f1(c.tam[2])} × ${f1(c.tam[1])}`:'';
  function marcar(){if(ov){ov.parent&&ov.parent.remove(ov);ov=null;}visor.quitarEtiquetas&&visor.quitarEtiquetas(capa);
    for(const c of [...capa.children]){capa.remove(c);c.geometry&&c.geometry.dispose();}
    if(!G)return desp();const ms=mallasGrupo(G.g),o=G.k!=null&&ms[G.k];
    if(o){ov=new THREE.Mesh(o.geometry,new THREE.MeshBasicMaterial({color:0xff7a00,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
      ov.userData.grupoOv=true;ov.raycast=()=>{};ov.renderOrder=5;o.add(ov);
      const c=medida(o,G.g);if(c){dibujarCaja(visor,capa,c,[`ancho ${f1(c.tam[0])}`,`alto ${f1(c.tam[1])}`,`fondo ${f1(c.tam[2])}`]);}}
    else if(ms.length){/* sin parte elegida: el contorno del mueble entero */const c=cajaGrupo(ms,ejesDe(G.g));if(isFinite(c.tam[0]))dibujarCaja(visor,capa,c);}
    desp();}
  function cajaGrupo(ms,E){const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(const o of ms){const c=cajaOrientada(THREE,o,0,null,E);if(!c)continue;for(let i=0;i<3;i++){mn[i]=Math.min(mn[i],c.min[i]);mx[i]=Math.max(mx[i],c.max[i]);}}return {ejes:E,min:mn,max:mx,tam:mx.map((v,i)=>v-mn[i])};}

  /* ---- panel en la barra derecha ---- */
  const el=document.createElement('div');el.id='grupoPanel';el.hidden=true;el.className='sbx';
  if(!document.getElementById('grupoCss')){const s=document.createElement('style');s.id='grupoCss';s.textContent=`#grupoPanel{font-size:10.5px;line-height:1.35}#grupoPanel .gr-h{display:flex;align-items:center;gap:6px}#grupoPanel .gr-h b{flex:1;font-size:11.5px}
#grupoPanel .gr-x{border:1px solid var(--rule);background:none;border-radius:3px;cursor:pointer;font-size:10px;padding:1px 6px;color:inherit}#grupoPanel .gr-hint{color:var(--muted);margin:4px 0 6px}
#grupoPanel .gr-sel{border-top:1px solid var(--rule);padding:6px 0}#grupoPanel .gr-sel .gr-med{font:11px var(--f-mono,monospace);margin:2px 0 6px}
#grupoPanel .gr-sw{display:flex;flex-wrap:wrap;gap:4px}#grupoPanel .gr-sw button{flex:0 0 22px;width:22px;height:22px;padding:0;margin:0;border:1px solid var(--rule);border-radius:3px;cursor:pointer}#grupoPanel .gr-sw button.on{outline:2px solid var(--accent,#c0461f);outline-offset:1px}
#grupoPanel .gr-cl{display:flex;align-items:center;gap:6px;margin-top:5px}#grupoPanel .gr-cl input{width:40px;height:22px;padding:0;border:0}
#grupoPanel .gr-l{border-top:1px solid var(--rule);padding-top:4px;max-height:34vh;overflow:auto}#grupoPanel .gr-r{display:flex;gap:6px;padding:1px 4px;cursor:pointer;border-radius:3px;white-space:nowrap}#grupoPanel .gr-r:hover{background:var(--accent-soft)}#grupoPanel .gr-r.on{background:var(--accent-soft);font-weight:600}
#grupoPanel .gr-r .n{width:18px;color:var(--muted);text-align:right;flex:none}#grupoPanel .gr-r .t{flex:1;overflow:hidden;text-overflow:ellipsis}#grupoPanel .gr-r .m{font:10px var(--f-mono,monospace);color:var(--muted)}#grupoPanel .gr-r .p{width:8px;height:8px;border-radius:2px;margin-top:3px;flex:none;border:1px solid var(--rule)}`;document.head.appendChild(s);}
  let secOk=false;
  function asegurarSec(){if(secOk)return;const sd=window.__side;if(sd&&sd.add){sd.add('grupo','Dentro del mueble',el,()=>!!G,()=>salir(false));secOk=true;}else{el.style.cssText='position:absolute;right:8px;top:8px;z-index:20;background:var(--panel,#fff);border:1px solid var(--rule,#ccc);border-radius:4px;padding:6px 8px;width:210px';const st=visor.renderer.domElement.parentElement;st&&st.appendChild(el);secOk=true;}}
  const colorDe=k=>(MADERAS[k]&&MADERAS[k][0])||(MATERIALES[k]&&MATERIALES[k][0])||(MAT[k]&&MAT[k].color?'#'+MAT[k].color.getHexString():'#999');
  /* material de fábrica de la parte (el de antes de pintarla) */const matKey=o=>{let m=o.userData.mat0||o.material;if(Array.isArray(m))m=m[0];return Object.keys(MAT).find(x=>MAT[x]===m)||o.userData.mk||null;};
  const nomMat=k=>k?(PALETA[k]||k):'modelo 3D';
  const hex=o=>{const m=Array.isArray(o.material)?o.material[0]:o.material;return m&&m.color?'#'+m.color.getHexString():'#ffffff';};
  function pintarPanel(){if(!G){el.hidden=true;return;}el.hidden=false;const m=item(G.id),ms=mallasGrupo(G.g),pz=(m&&m.pz)||{};const nm=ctx.nombre?ctx.nombre(G.id):G.id;
    const o=G.k!=null&&ms[G.k];let sel='';
    if(o){const c=medida(o,G.g),v=pz[G.k],mk=(v&&v.m)||matKey(o);
      sel=`<div class="gr-sel"><b>Parte ${G.k+1} de ${ms.length}</b> · ${esc(nomMat(mk))}${v?' · <i>cambiada</i>':''}
        <div class="gr-med">ancho ${f1(c?c.tam[0]:0)} · fondo ${f1(c?c.tam[2]:0)} · alto ${f1(c?c.tam[1]:0)} cm</div>
        <div class="gr-sw">${Object.keys(PALETA).filter(k=>MAT[k]).map(k=>`<button data-gr="m" data-m="${k}" title="${esc(PALETA[k])}" class="${(v&&v.m===k)?'on':''}" style="background:${colorDe(k)}"></button>`).join('')}</div>
        <label class="gr-cl">Color <input type="color" data-gr="c" value="${(v&&v.c)||hex(o)}"><span style="flex:1"></span>${v?'<button class="gr-x" data-gr="x" title="Vuelve al material original">quitar</button>':''}</label></div>`;}
    const MAXR=80;const filas=ms.slice(0,MAXR).map((x,i)=>{const c=medida(x,G.g),v=pz[i];return `<div class="gr-r${i===G.k?' on':''}" data-k="${i}"><span class="n">${i+1}</span><span class="p" style="background:${v&&v.c?v.c:colorDe((v&&v.m)||matKey(x))}"></span><span class="t">${esc(nomMat((v&&v.m)||matKey(x)))}</span><span class="m">${txt(c)}</span></div>`;}).join('')+(ms.length>MAXR?`<div class="gr-hint">y ${ms.length-MAXR} partes más (elegilas en el 3D)</div>`:'');
    el.innerHTML=`<div class="gr-h"><b>${esc(nm)}</b><button class="gr-x" data-gr="salir" title="Volver a agrupar (Esc)">agrupar</button></div>
      <div class="gr-hint">${ms.length} partes. Clic en una parte para ver sus medidas y cambiarle el color. Clic afuera del mueble o Esc lo vuelve a agrupar.</div>${sel}
      <div class="gr-l">${ms.length?filas:'<div class="gr-hint">El modelo todavía está cargando.</div>'}</div>`;
    const on=el.querySelector('.gr-r.on');if(on)on.scrollIntoView({block:'nearest'});}
  el.addEventListener('click',e=>{if(!G)return;const r=e.target.closest('.gr-r');if(r){G.k=+r.dataset.k;marcar();pintarPanel();return;}
    const b=e.target.closest('[data-gr]');if(!b)return;const a=b.dataset.gr;if(a==='salir'){salir(false);return;}
    const m=item(G.id),g=G.g;if(!m||G.k==null)return;
    if(a==='x'){if(m.pz){delete m.pz[G.k];if(!Object.keys(m.pz).length)delete m.pz;}}
    else if(a==='m'){m.pz={...(m.pz||{}),[G.k]:{m:b.dataset.m}};}
    else return;
    ctx.aplicar(g,m);guardar(g.userData.amb,g.userData.capa);marcar();pintarPanel();});
  el.addEventListener('input',e=>{const t=e.target;if(!G||t.dataset.gr!=='c'||G.k==null)return;const m=item(G.id);if(!m)return;m.pz={...(m.pz||{}),[G.k]:{...((m.pz||{})[G.k]||{}),c:t.value}};ctx.aplicar(G.g,m);marcar();desp();});
  el.addEventListener('change',e=>{const t=e.target;if(!G||t.dataset.gr!=='c')return;guardar(G.g.userData.amb,G.g.userData.capa);pintarPanel();});

  /* ---- entrar y salir ---- */
  function entrar(id,malla){const g=groups.get(id);if(!g||g.userData.capa==='veg')return false;
    if(G)salir(false,true);
    ctx.soltar&&ctx.soltar();visor.resetSel&&visor.resetSel();focoPrev=visor.focus;visor.setFocus&&visor.setFocus([]);visor.quitarCotas&&visor.quitarCotas();
    const ms=mallasGrupo(g);const k=malla?ms.indexOf(malla):-1;G={id,g,k:k>=0?k:null};atenuar();asegurarSec();marcar();pintarPanel();
    const st=document.getElementById('stTool');if(st)st.innerHTML=`Dentro de <b>${esc(ctx.nombre?ctx.nombre(id):id)}</b> · clic en una parte · clic afuera o Esc para agrupar`;
    window.__side&&window.__side.sync&&window.__side.sync();return true;}
  function salir(deseleccionar,sinElegir){if(!G)return;const id=G.id;G=null;desatenuar();marcar();pintarPanel();visor.setFocus&&visor.setFocus(focoPrev);focoPrev=null;
    const st=document.getElementById('stTool');if(st)st.innerHTML='';
    if(!sinElegir){if(deseleccionar){visor.resetSel&&visor.resetSel();ctx.soltar&&ctx.soltar();}else ctx.elegir&&ctx.elegir(id);}
    window.__side&&window.__side.sync&&window.__side.sync();desp();}

  /* ---- toques ---- */
  const view=visor.renderer.domElement,rc=new THREE.Raycaster(),mv=new THREE.Vector2();
  const okClip=ctx.okClip||(()=>true);
  function parteBajo(e){const r=view.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);rc.setFromCamera(mv,visor.camera);
    const ms=mallasGrupo(G.g).filter(o=>{for(let q=o;q;q=q.parent)if(q.visible===false)return false;return true;});
    const h=rc.intersectObjects(ms,false).find(okClip);return h?ms.indexOf(h.object):-1;}
  /* el visor no elige piezas de la casa mientras se está dentro de un mueble */
  {const prev=visor.pick;visor.pick=(h,r)=>{if(G)return true;return prev?prev(h,r):false;};}
  let pd=null;view.addEventListener('pointerdown',e=>{pd=e.button===0?[e.clientX,e.clientY]:null;},true);
  view.addEventListener('pointerup',e=>{if(!G||!pd||e.button!==0)return;const mvd=Math.hypot(e.clientX-pd[0],e.clientY-pd[1])>5;pd=null;if(mvd)return;
    const k=parteBajo(e);if(k>=0){if(k!==G.k){G.k=k;marcar();pintarPanel();}}else setTimeout(()=>salir(true),0);/* después del visor, que con el mueble abierto no elige nada */});
  /* el doble clic se resuelve después del toque simple del equipamiento (que elige el mueble en un setTimeout), si no lo pisaría */
  view.addEventListener('dblclick',e=>{if(G)return;const ev={clientX:e.clientX,clientY:e.clientY};setTimeout(()=>{if(G)return;const h=ctx.tocar&&ctx.tocar(ev);const id=h&&h.object&&h.object.userData.item;if(!id)return;const g=groups.get(id);if(!g)return;
    let malla=h.object;if(malla.isSprite)malla=null;entrar(id,malla);},0);});
  addEventListener('keydown',e=>{if(!G||e.key!=='Escape')return;if(/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))return;salir(false);});
  /* si el equipamiento se rearma (otro escenario, un parámetro de la ficha), sigue dentro del mueble nuevo */
  addEventListener('equip-cambio',()=>{if(!G)return;const g=groups.get(G.id);if(!g){salir(false,true);return;}desatenuar();G.g=g;const n=mallasGrupo(g).length;if(G.k!=null&&G.k>=n)G.k=null;atenuar();marcar();pintarPanel();});
  const api={get on(){return !!G;},get id(){return G&&G.id;},entrar,salir:()=>salir(false)};visor.grupo=api;return api;
}
