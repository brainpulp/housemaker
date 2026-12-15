/* Interfaz del CAD (3D):
   · Barra de herramientas a la izquierda, en grupos, con íconos (icons.js) y subcomandos desplegables (▸).
   · Tooltips propios, a los 250 ms: nombre, atajo y qué hace.
   · Capas: inspector flotante, arrastrable y plegable.
   · Cortes y Vistas: desplegables de la barra.
   · Variantes: tarjeta en el panel derecho cuando lo elegido pertenece a una zona con opciones; lista de zonas en la barra.
   · Barra de abajo: sólo estado (herramienta activa, qué hacer, GLB, fps).
   · Planta / 3D arriba a la izquierda; pestañas del panel derecho plegables. */
import { icon } from './icons.js';
import { initCaminar } from './caminar.js';

export function initToolbar(stage,visor,{vistas,zonas=[]}={}){
  const $=id=>document.getElementById(id);
  const M3=$('modo-3d');
  const LS={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};

  /* ---------- tooltips ---------- */
  const tip=document.createElement('div');tip.id='tip';tip.hidden=true;document.body.appendChild(tip);let tT=null,tEl=null;
  const tipOf=el=>{if(el.title){el.dataset.tip=el.dataset.tip||el.title;el.removeAttribute('title');}return el.dataset.tip;};
  function showTip(el){const t=tipOf(el);if(!t)return;const [h,...rest]=t.split('|');const k=el.dataset.key;
    tip.innerHTML=`<b>${h}</b>${k?`<kbd>${k}</kbd>`:''}${rest.length?`<div>${rest.join('|')}</div>`:''}`;tip.hidden=false;
    const r=el.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;let x,y;
    if(el.closest('#toolbar3d,#tbFly')){x=r.right+8;y=r.top+r.height/2-th/2;}else{x=r.left+r.width/2-tw/2;y=r.bottom+6;if(y+th>innerHeight-4)y=r.top-th-6;}
    tip.style.left=Math.max(4,Math.min(innerWidth-tw-4,x))+'px';tip.style.top=Math.max(4,y)+'px';}
  const hideTip=()=>{clearTimeout(tT);tT=null;tEl=null;tip.hidden=true;};
  document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const el=e.target.closest&&e.target.closest('[data-tip],[title]');if(!el||!M3.contains(el)&&!el.closest('#tbFly,#capasPanel'))return;if(el===tEl)return;hideTip();tEl=el;tipOf(el);tT=setTimeout(()=>showTip(el),250);});
  document.addEventListener('pointerout',e=>{if(tEl&&!tEl.contains(e.relatedTarget))hideTip();});
  document.addEventListener('pointerdown',hideTip,true);addEventListener('keydown',hideTip,true);

  /* ---------- herramientas ---------- */
  const click=id=>{const b=$(id);if(b)b.click();};
  const PAN={editarTg:'edPanel',senalarTg:'senPanel',marcarTg:'marcasPanel',medirTg:'medPanel'};
  const isOpen=id=>{const p=$(PAN[id]);return p&&!p.hidden;};
  const open=id=>{if(!isOpen(id))click(id);},close=id=>{if(isOpen(id))click(id);};
  const ALL=Object.keys(PAN),only=id=>{ALL.filter(x=>x!==id).forEach(close);open(id);};
  const edTool=t=>{['senalarTg','marcarTg','medirTg'].forEach(close);open('editarTg');const b=document.querySelector(`#edPanel [data-tool="${t}"]`);if(b)b.click();};
  const MO=()=>visor.modelar;
  /* página con modelado libre y sin editor de piezas (Taller): Mover y Estirar son los del modelador (Maxi 13/12: un solo botón de estirar, no dos) */
  const soloMO=()=>!!MO()&&!document.getElementById('editarTg');
  const T={
    nav:{ic:'nav',n:'Navegar',k:'Esc',d:'Orbitar, desplazar y hacer zoom (hacia el cursor). Cierra la herramienta activa (también muebles y luces).',run:()=>{ALL.forEach(close);MO()&&MO().setTool('');/* Maxi 3/12: una sola herramienta a la vez: navegar suelta el mueble y cierra el modo muebles o luces */if(visor.equip&&visor.equip.open)visor.equip.toggle();}},
    caminar:{ic:'persona',n:'Caminar hasta acá',k:'W',d:'Cada clic es un destino: si estás en el aire, baja; después camina hasta ahí con los ojos a 1,70 m. W (tocada) prende y apaga; mantenida, avanza.',run:()=>CAM.set(true)},
    sel:{ic:'sel',n:'Seleccionar',d:'Tocá una pieza: ves su ficha, sus variantes y los códigos de puntos y aristas.',run:()=>{MO()&&MO().setTool('');edTool('');}},
    mover:{ic:'mover',n:'Mover',k:'M',d:'Arrastrá una flecha para mover en ese eje, o la pieza sobre el piso (Shift: sube o baja).',run:()=>{if(soloMO())return MO().setTool('mover');edTool('mover');}},
    ab:{ic:'ab',n:'Mover punto a punto',d:'Un punto de la pieza elegida y el punto donde tiene que quedar.',run:()=>edTool('ab')},
    estirar:{ic:'estirar',n:'Estirar',k:'T',d:'Empujá o tirá una cara plana de la pieza elegida.',run:()=>{if(soloMO())return MO().setTool('empujar');edTool('estirar');}},
    undo:{ic:'undo',n:'Deshacer',k:'Ctrl/⌘ Z',d:'Deshace el último cambio de las herramientas de edición.',run:()=>{if(MO()&&!$('editarTg')){MO().deshacer();return;}open('editarTg');click('edUndoAll');}},
    medir:{ic:'medir',n:'Medir',d:'Dos puntos: distancia real y lo que avanza en x, y y altura.',run:()=>only('medirTg')},
    senalar:{ic:'senalar',n:'Vértices, aristas y caras',d:'Como en un CAD: elegí vértices, aristas o caras (Shift suma). Coordenadas, largos, áreas; con dos, distancia o ángulo. Códigos para pasármelos.',run:()=>only('senalarTg')},
    marcar:{ic:'marcar',n:'Marcar',d:'Dibujá líneas y puntos con una nota; quedan guardados (K-xx).',run:()=>only('marcarTg')},
    /* modelar (motor/modelar.js, Maxi 12/12): sólo en las páginas que lo prenden */
    linea:{ic:'linea',n:'Línea',k:'L',d:'Dibujá un perfil punto por punto, sobre el piso o sobre una cara. Volvé al primer punto para cerrarlo. Un número y Enter fija el largo del tramo.',run:()=>MO().setTool('linea')},
    rect:{ic:'rect',n:'Rectángulo',k:'R',d:'Una esquina y la opuesta. Después del primer clic, «120x60» y Enter.',run:()=>MO().setTool('rect')},
    circulo:{ic:'circulo',n:'Círculo',k:'C',d:'El centro y un punto del borde. Después del primer clic, el radio y Enter.',run:()=>MO().setTool('circulo')},
    spline:{ic:'spline',n:'Spline',d:'Curva suave y cerrada por los puntos que marques. Volvé al primero para cerrarla.',run:()=>MO().setTool('spline')},
    rectc:{ic:'rectc',n:'Rectángulo por el centro',d:'El centro y una esquina.',run:()=>MO().setTool('rectc')},
    rect3:{ic:'rect3',n:'Rectángulo por 3 puntos',d:'Dos clics marcan un lado, que puede ir girado, y el tercero el ancho.',run:()=>MO().setTool('rect3')},
    ranura:{ic:'ranura',n:'Ranura',d:'Los dos centros de las puntas y el ancho.',run:()=>MO().setTool('ranura')},
    poli:{ic:'poli',n:'Polígono',d:'Polígono regular: el centro y un vértice. Los lados se eligen en el panel Modelar.',run:()=>MO().setTool('poli')},
    circ2:{ic:'circ2',n:'Círculo por 2 puntos',d:'Los dos extremos de un diámetro.',run:()=>MO().setTool('circ2')},
    circ3:{ic:'circ3',n:'Círculo por 3 puntos',d:'Tres puntos del borde.',run:()=>MO().setTool('circ3')},
    elipse:{ic:'elipse',n:'Elipse',d:'El centro, la punta de un semieje y el otro semieje.',run:()=>MO().setTool('elipse')},
    paralelo:{ic:'paralelo',n:'Paralelo',d:'Tocá un boceto: sale una copia a la distancia del panel (negativa: hacia adentro).',run:()=>MO().setTool('paralelo')},
    redondear:{ic:'redondear',n:'Redondear',d:'Tocá la esquina de un boceto o la arista de un sólido. El radio está en el panel; otro número + Enter lo cambia.',run:()=>MO().setTool('redondear')},
    chaflan:{ic:'chaflan',n:'Chaflán',d:'Tocá la esquina de un boceto o la arista de un sólido. La distancia está en el panel; otro número + Enter la cambia.',run:()=>MO().setTool('chaflan')},
    vaciar:{ic:'vaciar',n:'Vaciar',d:'Tocá la cara que querés abrir: el sólido queda hueco, con la pared del espesor que dice «Radio / distancia». Lo hace el núcleo OpenCascade.',run:()=>MO().setTool('vaciar')},
    moldura:{ic:'moldura',n:'Moldura / bisel entre sólidos',d:'Tocá la arista donde un sólido apoya contra otro: nace un sólido aparte con la sección elegida en el panel (bisel, cuarto redondo, caveto o un boceto).',run:()=>MO().setTool('moldura')},
    escala:{ic:'escala',n:'Escalar',d:'Tocá un sólido y escribí el factor + Enter, o arrastrá su cuerpo. Agranda o achica parejo.',run:()=>MO().setTool('escala')},
    recortar:{ic:'recortar',n:'Recortar',d:'Como restar, pero el sólido que corta sigue existiendo.',run:()=>MO().bool('recortar')},
    dividir:{ic:'dividir',n:'Dividir',d:'Deja tres pedazos: cada sólido sin el otro, y lo común aparte.',run:()=>MO().bool('dividir')},
    unir:{ic:'unir',n:'Unir',d:'Junta dos sólidos en uno: tocá el que queda y después el otro.',run:()=>MO().bool('union')},
    restar:{ic:'restar',n:'Restar',d:'Le saca a un sólido lo que ocupa otro: tocá el que queda y después el que corta.',run:()=>MO().bool('resta')},
    inter:{ic:'inter',n:'Intersección',d:'Deja sólo lo que dos sólidos comparten: tocá uno y después el otro.',run:()=>MO().bool('inter')},
    empujar:{ic:'empujar',n:'Empujar / tirar',k:'P',d:'Arrastrá un boceto para darle volumen o una cara de un sólido para moverla. Ctrl: modo +, agrega una sección nueva. Después de soltar, la medida exacta y Enter.',run:()=>MO().setTool('empujar')},
  };
  const CAM=initCaminar(visor,{activo:()=>!M3.hidden});CAM.alPrender=()=>{ALL.forEach(close);closeFly&&closeFly();};CAM.alCambiar=()=>sync();
  /* la barra: herramientas sueltas y grupos con subcomandos; los paneles (vistas, cortes, capas, variantes) al final */
  /* Maxi 3/12: a la izquierda sólo las herramientas de trabajo; escenas, cámara y luz, capas, variantes y análisis van arriba (barra #topBar) */
  const BAR=[['nav'],['caminar'],'|',['sel'],'filtros',['mover','ab'],['estirar'],'|',['medir'],['marcar'],'corte','|','equip','luces','personas','|',['undo']];
  if(soloMO()){T.estirar.k='P';T.estirar.d='Arrastrá un boceto para darle volumen o una cara de un sólido para moverla. Ctrl: modo +, agrega una sección nueva. Si el cursor se apoya en un vértice o una arista, llega justo hasta ahí. Después de soltar, la medida exacta y Enter.';T.mover.d='Arrastrá un sólido y se mueve entero, derecho por un eje: Tab cambia entre X, altura y Z. Agarrado de una esquina, se engancha a vértices y aristas de lo demás.';}
  if(MO()){const i=BAR.indexOf('|');/* la caja de bocetos (2D) arriba; redondear, escalar y booleanas después de Estirar */BAR.splice(i+1,0,['linea','spline'],['rect','rectc','rect3','ranura','poli'],['circulo','circ2','circ3','elipse'],['paralelo'],'|');const j=BAR.findIndex(g=>Array.isArray(g)&&g.includes('estirar'));BAR.splice(j+1,0,['redondear','chaflan','moldura','vaciar'],['escala'],['unir','restar','inter','recortar','dividir']);}
  /* en el Taller no hay muebles, luces ni personas: esos botones no van (y la barra no entra en pantallas bajas) */
  if(soloMO()){for(const k of ['equip','luces','personas']){const i=BAR.findIndex(g=>g===k||(Array.isArray(g)&&g.includes(k)));if(i>=0)BAR.splice(i,1);}for(let i=BAR.length-1;i>0;i--)if(BAR[i]==='|'&&BAR[i-1]==='|')BAR.splice(i,1);}
  addEventListener('hm:modelar',()=>{ALL.forEach(close);CAM.set(false);if(visor.equip&&visor.equip.open)visor.equip.toggle();});
  const PANELS={filtros:{ic:'filtro',n:'Filtros de selección',d:'Qué toma el toque: objeto entero, vértice, arista o cara. Después se suman otros filtros.'},
    vistas:{ic:'video',n:'Vistas',d:'Perspectiva o paralela, lente (ojo de pez, gran angular, normal, tele) y vistas fijas, de ambientes y guardadas.'},
    corte:{ic:'corte',n:'Cortes',d:'Corte horizontal por nivel y cortes verticales norte–sur y este–oeste.'},
    capas:{ic:'capas',n:'Capas',d:'Techos, entrepiso, entorno, muebles, foliage, cotas, mostrar lo escondido, luz, explotar.'},
    variantes:{ic:'variantes',n:'Variantes de diseño',d:'Zonas con opciones (escalera al altillo…): ir a una y ver sus variantes.'},
    equip:{ic:'sofa',n:'Equipamiento',d:'Muebles por ambiente con escenarios intercambiables: elegir, mover, girar, agregar, duplicar. Se guarda solo.'},
    luces:{ic:'lampara',n:'Luces',d:'Artefactos de iluminación por ambiente (sets de spots, tiras LED, colgantes, apliques, lámparas, exterior) con escenarios; prende la noche.'},
    termica:{ic:'termometro',n:'Térmica',d:'Simulación térmica por ambiente: temperaturas a lo largo del día, mapa en 3D, consumo de cada sistema (capa «Calor»).'},
    estructura:{ic:'viga',n:'Estructura',d:'Cálculo estructural (prototipo): vigas de acero con sus apoyos y cargas de techo; % de uso por pieza, diagramas y mapa de uso en el 3D.'},
    personas:{ic:'persona',n:'Personas',d:'Figuras de 1,70 para controlar alturas libres: se arrastran por cualquier piso y pueden caminar solas.'},
    proy:{ic:'proy',n:'Perspectiva / paralela',k:'P',d:'Cambia entre perspectiva y proyección paralela (axonométrica). P tocada hace lo mismo; P mantenida + rueda o dos dedos cambia el lente (en paralela, el zoom).'}};
  const cur=LS.get('carhue-tb-cur',{});
  const bar=document.createElement('div');bar.id='toolbar3d';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Herramientas');
  const btn=(k,d,extra='')=>`<button class="tb${extra}" data-k="${k}" data-tip="${d.n}|${d.d}"${d.k?` data-key="${d.k}"`:''} aria-label="${d.n}">${icon(d.ic)}</button>`;
  bar.innerHTML=BAR.map(g=>{if(g==='|')return '<span class="tbsep"></span>';if(typeof g==='string')return btn(g,PANELS[g],' tbpanel');
    const k=g.length>1&&g.includes(cur[g[0]])?cur[g[0]]:g[0];return g.length>1?`<span class="tbg" data-g="${g[0]}">${btn(k,T[k],' tbfly')}</span>`:btn(k,T[k]);}).join('');
  stage.appendChild(bar);
  const group=k=>BAR.find(g=>Array.isArray(g)&&g.includes(k));

  /* ---------- desplegable junto a la barra ---------- */
  const fly=document.createElement('div');fly.id='tbFly';fly.hidden=true;document.body.appendChild(fly);let flyFor=null;
  function openFly(b,fill){if(typeof corteBox!=='undefined'&&fly.contains(corteBox))corteHold.appendChild(corteBox);fly.innerHTML='';fly.className='';fly.style.cssText='';fill(fly);fly.hidden=false;flyFor=b;const r=b.getBoundingClientRect();
    /* Maxi 17/11: el menú nunca se sale de la pantalla: alto máximo con scroll, y se reacomoda cuando crece (al desplegar una zona) */
    fly.style.maxHeight=(innerHeight-12)+'px';fly.style.overflowY='auto';const arriba=!!b.closest('#topBar');fly.style.left=(arriba?r.left:r.right+6)+'px';const ubicar=()=>{fly.style.top=(arriba?r.bottom+6:Math.max(6,Math.min(innerHeight-fly.offsetHeight-6,r.top-4)))+'px';if(arriba)fly.style.maxHeight=(innerHeight-r.bottom-14)+'px';};ubicar();
    if(window.ResizeObserver){if(fly._ro)fly._ro.disconnect();fly._ro=new ResizeObserver(()=>{if(!fly.hidden)ubicar();});fly._ro.observe(fly);}bar.querySelectorAll('.tb').forEach(x=>x.classList.toggle('flyon',x===b));}
  const closeFly=()=>{if(typeof corteBox!=='undefined'&&fly.contains(corteBox))corteHold.appendChild(corteBox);fly.hidden=true;flyFor=null;bar.querySelectorAll('.flyon').forEach(x=>x.classList.remove('flyon'));};
  document.addEventListener('pointerdown',e=>{if(!fly.hidden&&!fly.contains(e.target)&&!bar.contains(e.target)&&!(e.target.closest&&e.target.closest('#topBar')))closeFly();});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!fly.hidden)closeFly();});
  addEventListener('keydown',e=>{if(e.key!=='Escape'||M3.hidden)return;const a=document.activeElement;if(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;if(visor.equip&&visor.equip.open&&visor.editorTool==='mover'){T.nav.run();sync&&sync();}});
  addEventListener('resize',closeFly);

  function subMenu(b,g){openFly(b,el=>{el.className='fymenu';el.innerHTML=g.map(k=>`<button class="fyb fyrow${k===b.dataset.k?' on':''}" data-sub="${k}"${T[k].k?` data-key="${T[k].k}"`:''}>${icon(T[k].ic,16)}<span>${T[k].n}</span>${T[k].k?`<kbd>${T[k].k}</kbd>`:''}</button>`).join('');
    el.onclick=e=>{const s=e.target.closest('[data-sub]');if(!s)return;closeFly();setSub(g,s.dataset.sub);T[s.dataset.sub].run();sync();};});}
  function setSub(g,k){cur[g[0]]=k;LS.set('carhue-tb-cur',cur);const w=bar.querySelector(`.tbg[data-g="${g[0]}"]`);if(w){w.innerHTML=btn(k,T[k],' tbfly');}}

  /* cortes: muevo acá los controles que ya existen (corte por nivel y cortes X / Y) */
  const corteBox=document.createElement('div');corteBox.className='fypanel';const corteHold=document.createElement('div');corteHold.hidden=true;corteHold.appendChild(corteBox);stage.appendChild(corteHold);visor.corteBox=corteBox;
  {const lv=$('q-corte');const l=lv&&lv.closest('label');
    corteBox.innerHTML='<div class="fyg">Corte horizontal</div><div class="fyrowc" id="cLv"></div><div class="fyg">Cortes por eje</div><div class="fyrowc" id="cXY"></div><p class="fyh">Seis cortes, dos por eje: X de sur a norte (fondo → pileta), Y de oeste a este (patio → jardín), Z en altura. Lo que queda es lo que está entre «desde» y «hasta». En Vistas → Ambientes, cada local se aísla solo.</p>';
    if(l){l.firstChild&&l.firstChild.nodeType===3&&(l.firstChild.textContent='Nivel ');corteBox.querySelector('#cLv').appendChild(l);}
    document.querySelectorAll('#modo-3d .bottombar .clip').forEach(s=>corteBox.querySelector('#cXY').appendChild(s));}
  const corteActivo=()=>{const v=$('q-corte');return (v&&v.value!=='0')||!!document.querySelector('.clip input[type=checkbox]:checked');};

  /* ---------- capas: inspector flotante ---------- */
  const cp=document.createElement('div');cp.id='capasPanel';cp.hidden=!LS.get('carhue-capas-on',false);
  cp.innerHTML=`<div class="cph"><b>Capas</b><button class="cpb" data-cp="x" data-tip="Cerrar">${icon('x',14)}</button></div><div class="cpbody"><div class="cpg">Mostrar</div><div class="cplist" id="cpShow"></div><div class="cpg">Ver</div><div class="cplist" id="cpVer"></div></div>`;
  stage.appendChild(cp);
  {const take=(id,where,txt)=>{const el=$(id);const l=el&&el.closest('label');if(!l)return;if(txt){[...l.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.remove());l.append(' '+txt);}cp.querySelector(where).appendChild(l);};
    take('q-techos','#cpShow','Techos');{const l=document.createElement('label');l.innerHTML='<input type="checkbox" id="cpMarcas"> Marcas (K-xx)';cp.querySelector('#cpShow').appendChild(l);const c=l.querySelector('input');const G=visor.marcasGrp;c.checked=!G||G.visible;c.addEventListener('change',()=>{if(visor.marcasGrp)visor.marcasGrp.visible=c.checked;try{localStorage.setItem('carhue-marcas-ver',c.checked?'1':'0');}catch(e){}});}take('q-ep','#cpShow','Entrepiso');take('q-ext','#cpShow','Deck, pileta y entorno');take('q-equip','#cpShow','Muebles');
    {const l=document.createElement('label');l.innerHTML='<input type="checkbox" id="cpVeg"> Foliage';cp.querySelector('#cpShow').appendChild(l);const c=l.querySelector('input');const sy=()=>{c.checked=!!(visor.equip&&visor.equip.vegOn&&visor.equip.vegOn());};setTimeout(sy,800);c.addEventListener('change',()=>{visor.equip&&visor.equip.vegTodo&&visor.equip.vegTodo(c.checked);/* y las variables de la casa que son vegetación (capa:'veg') */const o={};document.querySelectorAll('label[data-capa="veg"] input[type=checkbox][id^="q-"]').forEach(i=>{o[i.id.slice(2)]=c.checked;});if(Object.keys(o).length&&visor.setParams)visor.setParams(o);});}
    {const ql=$('q-calco');const l=ql&&ql.closest('label');if(l)l.style.display='none';}take('tgDim','#cpShow','Cotas');
    {const d=document.createElement('div');d.style.cssText='padding:4px 0 2px';d.innerHTML='<button class="btn mini" id="cpTodo" style="width:100%">Mostrar todo lo escondido</button>';cp.querySelector('#cpShow').after(d);
      const b=d.querySelector('button');const up=()=>{const n=(visor.hidden||[]).length+((visor.equip&&visor.equip.ocultos)?visor.equip.ocultos():0);b.textContent=n?`Mostrar todo (${n} escondida${n>1?'s':''})`:'Mostrar todo';b.disabled=!n;};setInterval(()=>{if(!cp.hidden)up();},800);b.addEventListener('click',()=>{visor.setHidden([]);visor.equip&&visor.equip.mostrarOcultos&&visor.equip.mostrarOcultos();up();});}
    /* capas por nivel (Maxi 22/11: «una capa para esconder el segundo piso, así veo la planta baja»): la casa declara model.niveles=[{label,z}] */
    for(const nv of (visor.niveles||[])){const l=document.createElement('label');l.innerHTML=`<input type="checkbox"> ${nv.label}`;cp.querySelector('#cpShow').appendChild(l);const c=l.querySelector('input'),k='hm-nivel:'+nv.label;c.checked=LS.get(k,true);
      const ap=()=>{visor.setCorte(c.checked?null:nv.z);};c.addEventListener('change',()=>{LS.set(k,c.checked);ap();});if(!c.checked)setTimeout(ap,900);let lp=null;setInterval(()=>{if(!c.checked&&visor.parts!==lp){lp=visor.parts;ap();}},700);}
    const ex=$('explode');if(ex){const l=ex.closest('label');cp.querySelector('#cpVer').appendChild(l);}
    /* el resto de las variables rápidas de la casa (las que no tomó nadie arriba) también van al panel: las del grupo «Ver» bajo «Ver», las demás bajo un título con el nombre de su grupo
       (Maxi 3/11: las llaves por cocina de Cocinas no aparecían en ningún lado; #quick está escondido) */
    {const q=$('quick');if(q){const ver=cp.querySelector('#cpVer'),secs={};for(const l of [...q.querySelectorAll('label')]){if(l.style.display==='none')continue;const g=l.dataset.group||'';{const i=l.querySelector('input[type=checkbox]');if(i)l.prepend(i);}/* casilla adelante, como las demás del panel */
        if(l.dataset.capa==='veg'){/* Maxi 17/11: lo que es vegetación (p. ej. la barrera del fondo) va en la capa Foliage, colgado debajo */const fv=cp.querySelector('#cpVeg');const fl=fv&&fv.closest('label');if(fl){l.style.paddingLeft='18px';fl.after(l);continue;}}
        if(!g||g==='Ver'||g==='General'){ver.appendChild(l);continue;}
        if(!secs[g]){const h=document.createElement('div');h.className='cpg';h.textContent=g;const box=document.createElement('div');box.className='cplist';ver.parentNode.append(h,box);secs[g]=box;}secs[g].appendChild(l);}}}}
  /* «en transparencia» por capa (Maxi 14/10): ◐ al lado de cada una; sirve sobre todo para ver adentro con los techos puestos */
  {const TR=LS.get('carhue-transp',{});const CAPAS={techos:p=>p.group==='Techos'||(p.tags||[]).includes('techos'),ep:p=>p.group==='Entrepiso',ext:p=>p.group==='Exterior',equip:null,veg:null};
    const setOp=(o,on)=>{const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){if(!m)continue;if(m.userData.op0==null){m.userData.op0=m.opacity;m.userData.tr0=m.transparent;m.userData.dw0=m.depthWrite;}
      if(on){m.transparent=true;m.opacity=Math.min(m.userData.op0,.22);m.depthWrite=false;}else{m.opacity=m.userData.op0;m.transparent=m.userData.tr0;m.depthWrite=m.userData.dw0;}m.needsUpdate=true;}};
    function aplicar(){for(const p of visor.parts||[]){let on=false;for(const k of ['techos','ep','ext'])if(TR[k]&&CAPAS[k](p))on=true;p.grp.traverse(o=>{if(o.isMesh)setOp(o,on);});}
      const eq=visor.scene.getObjectByName('equipamiento');if(eq)eq.traverse(o=>{if(o.isMesh)setOp(o,!!TR.equip);});const vg=visor.scene.getObjectByName('vegetacion');if(vg)vg.traverse(o=>{if(o.isMesh)setOp(o,!!TR.veg);});}
    const ids={techos:'q-techos',ep:'q-ep',ext:'q-ext',equip:'q-equip',veg:'cpVeg'};
    for(const [k,id] of Object.entries(ids)){const inp=document.getElementById(id);const l=inp&&inp.closest('label');if(!l)continue;l.style.display='flex';const b=document.createElement('button');b.type='button';b.className='cpb';b.textContent='◐';b.dataset.tip='En transparencia';b.style.cssText='margin-left:auto;font-size:13px;opacity:'+(TR[k]?1:.35);
      b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();TR[k]=!TR[k];LS.set('carhue-transp',TR);b.style.opacity=TR[k]?1:.35;aplicar();});l.appendChild(b);}
    let lp=null,lc=0;setInterval(()=>{if(!Object.values(TR).some(Boolean))return;const eq=visor.scene.getObjectByName('equipamiento'),vg=visor.scene.getObjectByName('vegetacion');const c=(eq?eq.children.length:0)+(vg?vg.children.length:0);if(visor.parts!==lp||c!==lc){lp=visor.parts;lc=c;aplicar();}},500);}
  /* capas al lado de la barra, a la altura de su botón (Maxi 15/10: «la opción de capas debe aparecer al lado del toolbar, no en el inspector») */
  const posCp=()=>{const b=document.querySelector('#toolbar3d .tb[data-k="capas"]'),tb=$('toolbar3d');if(!b||!tb)return;const s=stage.getBoundingClientRect(),r=b.getBoundingClientRect(),t=tb.getBoundingClientRect();
    cp.style.left=(t.right-s.left+8)+'px';cp.style.right='auto';const h=cp.offsetHeight||300;cp.style.top=Math.max(8,Math.min(s.height-h-8,r.top-s.top-6))+'px';};
  addEventListener('resize',()=>{if(!cp.hidden)posCp();});requestAnimationFrame(()=>{if(!cp.hidden)posCp();});
  cp.querySelector('.cph').style.cursor='default';
  /* tocar afuera cierra el panel de capas (Maxi 19/10); no cuando está metido en el inspector, ni al tocar su botón */
  document.addEventListener('pointerdown',e=>{if(cp.hidden||cp.closest('#insp')||cp.closest('#escPanel'))return;const t=e.target;if(cp.contains(t)||(t.closest&&t.closest('#topBar [data-tp="capas"]')))return;cp.hidden=true;LS.set('carhue-capas-on',false);sync();},true);
  cp.addEventListener('click',e=>{const b=e.target.closest('[data-cp]');if(!b)return;if(b.dataset.cp==='x'){cp.hidden=true;LS.set('carhue-capas-on',false);}else{cp.classList.toggle('fold');LS.set('carhue-capas-fold',cp.classList.contains('fold'));}sync();});

  /* ---------- variantes: tarjeta en el panel derecho + lista ---------- */
  const card=document.createElement('div');card.id='varCard';card.hidden=true;const selEl=M3.querySelector('#sel');selEl.after(card);
  const zBox={};let zShown=null,zPinned=null;
  for(const z of zonas){const box=document.createElement('div');box.className='vzbody';box.hidden=true;
    for(const pid of z.params){const el=$('q-'+pid);const l=el&&el.closest('label');if(l)box.appendChild(l);}
    if(z.info){const i=$(z.info);if(i)box.appendChild(i);}
    const pr=document.createElement('label');pr.className='vzpred';pr.innerHTML=`<input type="checkbox" data-pred="${z.params[0]}"> abrir siempre con esta variante`;box.appendChild(pr);
    pr.querySelector('input').addEventListener('change',e=>{visor.togglePred&&visor.togglePred(z.params[0],e.target.checked);});
    zBox[z.id]=box;}
  card.innerHTML=`<div class="vzh">${icon('variantes',14)}<b id="vzName"></b><button class="cpb" id="vzX" data-tip="Cerrar">${icon('x',14)}</button></div>`;Object.values(zBox).forEach(b=>card.appendChild(b));
  $('vzX').addEventListener('click',()=>{zPinned=null;showZone(null,true);});
  /* la tarjeta de variantes ya no se muestra en el inspector (Maxi 14/11: van en el menú de la barra); sigue en el DOM, oculta, porque guarda los controles q-… */
  function showZone(z){zShown=z;card.hidden=true;for(const [id,b] of Object.entries(zBox))b.hidden=!z||id!==z.id;if(z){$('vzName').textContent=z.nombre;visor.syncPred&&visor.syncPred();}}
  const zoneOf=id=>id&&zonas.find(z=>z.piezas.test(id));
  /* botón de alternativas junto a la pieza elegida (Maxi 14/10): un desplegable por variante de su zona, ahí nomás */
  {const vb=document.createElement('div');vb.id='varChip';vb.hidden=true;stage.appendChild(vb);
    const st=document.createElement('style');st.textContent=`#varChip{position:absolute;z-index:8;transform:translate(-50%,-100%);display:flex;gap:4px;align-items:center;background:var(--panel);border:1px solid var(--accent,#c0461f);border-radius:14px;padding:2px 4px 2px 8px;box-shadow:0 3px 10px rgba(0,0,0,.2);font-size:11px;white-space:nowrap;pointer-events:auto}
#varChip b{font:600 10px var(--f-mono);color:var(--accent,#c0461f);letter-spacing:.04em}#varChip select{font-size:11px;max-width:210px;border:0;background:var(--accent-soft);border-radius:10px;padding:2px 4px;cursor:pointer}`;document.head.appendChild(st);
    let zc=null,idc=null;const V3=new visor.THREE.Vector3();
    function armarChip(z){vb.innerHTML=`<b title="Opciones de diseño de ${z.nombre}">⇄</b>`+z.params.map(pid=>{const src=$('q-'+pid);if(!src||src.tagName!=='SELECT')return '';/* Maxi 10/11: una variante puede valer sólo para algunas piezas de la zona (z.solo={param:/regex de piezas/}) */if(z.solo&&z.solo[pid]&&!z.solo[pid].test(visor.selected||''))return '';const l=src.closest('label');if(l&&l.style.display==='none')return '';return `<select data-p="${pid}" title="${(src.closest('label')?.textContent||pid).trim().slice(0,60)}">${[...src.options].map(o=>`<option value="${o.value}"${o.value===src.value?' selected':''}>${o.textContent}</option>`).join('')}</select>`;}).join('');
      vb.querySelectorAll('select').forEach(s=>s.addEventListener('change',()=>{const src=$('q-'+s.dataset.p);if(!src)return;src.value=s.value;src.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(()=>{const z2=zoneOf(visor.selected);if(z2)armarChip(z2);},60);}));
      ['pointerdown','wheel','keydown'].forEach(ev=>vb.addEventListener(ev,e=>e.stopPropagation()));}
    /* Maxi 14/11 lo había sacado («estos menúes inline sólo molestan»); Maxi 22/11: «volvé a poner un dropdown cuando seleccione items que tengan variantes» */
    (function loop(){requestAnimationFrame(loop);const id=visor.selected,z=id&&zoneOf(id);if(!z||!(M3&&!M3.hidden)){if(!vb.hidden)vb.hidden=true;zc=null;return;}
      if(z!==zc||id!==idc){zc=z;idc=id;armarChip(z);}if(!vb.querySelector('select')){vb.hidden=true;return;}
      const p=(visor.parts||[]).find(q=>q.id===id);if(!p||!p.bb||p.bb.isEmpty()){vb.hidden=true;return;}
      V3.set((p.bb.min.x+p.bb.max.x)/2,p.bb.max.y,(p.bb.min.z+p.bb.max.z)/2).project(visor.camera);if(V3.z>1){vb.hidden=true;return;}
      const r=stage.getBoundingClientRect(),cv=visor.renderer.domElement.getBoundingClientRect();let x=cv.left-r.left+(V3.x+1)/2*cv.width,y=cv.top-r.top+(1-V3.y)/2*cv.height-10;
      x=Math.max(110,Math.min(r.width-110,x));y=Math.max(40,Math.min(r.height-10,y));vb.style.left=x+'px';vb.style.top=y+'px';if(vb.hidden)vb.hidden=false;})();}
  let lastSel;setInterval(()=>{const s=visor.selected;if(s===lastSel)return;lastSel=s;const z=zoneOf(s);if(z){zPinned=null;showZone(z);}else if(!zPinned)showZone(null);},250);
  /* Maxi 14/11: las alternativas de diseño viven en este menú, junto a la barra, y en ningún otro lado: nada de tarjeta en el inspector de la derecha.
     Bajo cada zona van TODAS sus variantes (desplegables como lista de opciones, casillas como interruptores); tocar una la aplica y el menú queda abierto.
     Tocar el nombre de la zona la pliega o despliega y lleva la cámara a ella. Si entre todas pasan de 14 opciones, arrancan plegadas. */
  const zAb=new Set();let zAbIni=false;const VEL={};
  function zonasMenu(b){openFly(b,el=>{el.className='fymenu';
    const rot=src=>{const l=src.closest('label');if(!l)return '';const c=l.cloneNode(true);c.querySelectorAll('select,input,button').forEach(x=>x.remove());return c.textContent.trim();};
    /* Maxi 17/11: también deslizadores (type=range), y no las variantes escondidas por showIf (no harían nada) */const fuentes=z=>z.params.map(pid=>[pid,$('q-'+pid)]).filter(([,src])=>{if(!src||!(src.tagName==='SELECT'||src.type==='checkbox'||src.type==='range'))return false;const l=src.closest('label');return !(l&&l.style.display==='none');});
    if(!zAbIni){zAbIni=true;const tot=zonas.reduce((n,z)=>n+fuentes(z).reduce((m,[,src])=>m+(src.tagName==='SELECT'?src.options.length:1),0),0);if(tot<=14)zonas.forEach(z=>zAb.add(z.id));}
    const pintar=()=>{el.innerHTML='<div class="fyg">Variantes de diseño</div>'+zonas.map(z=>{const fs=fuentes(z),p=visor.params[z.params[0]],q=z.params.length?((z.label||{})[p]||p):(z.sub||''),ab=zAb.has(z.id);/* Maxi 2/12: una zona puede no tener variantes y sólo su explicación (z.sub = texto chico) */
        const ops=!ab?'':fs.map(([pid,src])=>(fs.length>1&&src.tagName==='SELECT'?`<div class="fysub">${rot(src)}</div>`:'')+(src.tagName==='SELECT'
          ?[...src.options].map(o=>`<button class="fyb fyopt" data-p="${pid}" data-v="${o.value}" aria-pressed="${o.value===src.value}"><span>${o.value===src.value?'●':'○'} ${o.textContent}</span></button>`).join('')
          :src.type==='range'?`<div class="fyopt fyrng"><span>${rot(src)||pid}</span><input type="range" data-p="${pid}" data-r="1" min="${src.min}" max="${src.max}" step="${src.step||1}" value="${src.value}"><b data-ro="${pid}">${($(src.id+'-o')||{}).textContent||src.value}</b></div>`+animRow(pid,src)
          :`<button class="fyb fyopt" data-p="${pid}" data-c="1" aria-pressed="${src.checked}"><span>${src.checked?'☑':'☐'} ${rot(src)||pid}</span></button>`)).join('');
        /* Maxi 18/11: una zona con z.explica muestra el botón de su explicación animada (motor/explica.js) */const exId=typeof z.explica==='function'?z.explica(visor.params||{}):z.explica,exTx=typeof z.explicaTxt==='function'?z.explicaTxt(visor.params||{}):z.explicaTxt;/* Maxi 8/12: la explicación puede depender de la variante puesta */const ex=ab&&exId&&visor.explica?`<button class="fyb fyopt" data-ex="${exId}"><span>▶ ${exTx||'Ver cómo se arma y funciona'}</span></button>`:'';
        return `<button class="fyb fyrow" data-z="${z.id}">${icon('variantes',16)}<span>${z.nombre} ${ab?'▾':'▸'}<small>${q}</small></span></button>`+ops+ex;}).join('');};
    if(!document.getElementById('fyoptCss')){const st=document.createElement('style');st.id='fyoptCss';st.textContent='.fyopt{padding-left:30px!important;font-size:11px!important;min-height:0!important;line-height:1.5!important}.fyrng{display:flex;align-items:center;gap:6px;padding:3px 8px 3px 30px;font-size:11px}.fyrng input{flex:1;min-width:90px}.fyrng b{font:500 10.5px var(--f-mono);min-width:44px;text-align:right}.fyopt[aria-pressed=true]{color:var(--accent,#c0461f);font-weight:600}.fysub{padding:3px 8px 0 30px;font:500 9.5px var(--f-mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}#tbFly.fymenu{max-height:calc(100vh - 60px);overflow-y:auto}';document.head.appendChild(st);}
    /* Maxi 18/11: un deslizador con q.anim = {vel:[mín,máx,inicial], unidad, botones:[hacia el mínimo, hacia el máximo], nota} se puede animar: dos botones y la velocidad */
    const animRow=(pid,src)=>{if(!src.dataset.anim)return '';let A;try{A=JSON.parse(decodeURIComponent(src.dataset.anim));}catch(e){return '';}const V=A.vel||[1,20,5];if(VEL[pid]==null)VEL[pid]=V[2];const on=visor.animando===pid,bt=A.botones||['◀','▶'];
      return `<div class="fyopt fyrng"><button class="btn mini" data-an="min" data-ap="${pid}">${on?'■ parar':'▼ '+bt[0]}</button><button class="btn mini" data-an="max" data-ap="${pid}">${on?'■ parar':'▲ '+bt[1]}</button></div><div class="fyopt fyrng"><span>velocidad</span><input type="range" data-vel="${pid}" min="${V[0]}" max="${V[1]}" step="${A.paso||1}" value="${VEL[pid]}"><b data-velo="${pid}">${VEL[pid]} ${A.unidad||''}</b></div>${A.nota?`<div class="fysub" style="text-transform:none;letter-spacing:0">${A.nota}</div>`:''}`;};
    const animar=(pid,dir)=>{if(visor.animando){visor.pararAnim();return;}const src=$('q-'+pid);if(!src)return;
      visor.animarParam(pid,dir==='max'?+src.max:+src.min,VEL[pid],(v,fin)=>{const r=el.querySelector(`input[data-p="${pid}"][data-r]`),b=el.querySelector(`[data-ro="${pid}"]`);const vv=Math.round(v);if(r)r.value=vv;if(b)b.textContent=vv+unid(pid);if(fin)setTimeout(pintar,60);});pintar();};
    const unid=pid=>{const o=$('q-'+pid+'-o'),q=$('q-'+pid);return o&&q?o.textContent.replace(String(q.value),''):'';};
    /* Maxi 19/11: pintar va después de definir animRow; antes, con la zona de la altura abierta, reabrir el menú tiraba un error (animRow sin definir todavía) y el menú quedaba vacío */
    pintar();
    el.addEventListener('input',e=>{const r=e.target;if(r.dataset&&r.dataset.vel){const A=JSON.parse(decodeURIComponent(($('q-'+r.dataset.vel)||{dataset:{}}).dataset.anim||'%7B%7D'));VEL[r.dataset.vel]=+r.value;const b=el.querySelector(`[data-velo="${r.dataset.vel}"]`);if(b)b.textContent=r.value+' '+(A.unidad||'');}});
    el.oninput=e=>{const r=e.target;if(!r.dataset||!r.dataset.r)return;const b=el.querySelector(`[data-ro="${r.dataset.p}"]`);if(b)b.textContent=r.value+unid(r.dataset.p);};
    el.onchange=e=>{const r=e.target;if(!r.dataset||!r.dataset.r)return;const src=$('q-'+r.dataset.p);if(!src)return;src.value=r.value;src.dispatchEvent(new Event('input',{bubbles:true}));src.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(pintar,60);};
    el.onclick=e=>{const ex=e.target.closest('[data-ex]');if(ex){closeFly&&closeFly();visor.explica.iniciar(ex.dataset.ex);return;}const an=e.target.closest('[data-an]');if(an){animar(an.dataset.ap,an.dataset.an);return;}const o=e.target.closest('[data-p]');if(o&&o.dataset.r)return;
      if(o){const src=$('q-'+o.dataset.p);if(!src)return;if(o.dataset.c)src.checked=!src.checked;else src.value=o.dataset.v;src.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(pintar,60);return;}
      const t=e.target.closest('[data-z]');if(!t)return;const z=zonas.find(x=>x.id===t.dataset.z);/* Maxi 16/11: abrir una zona o elegir una opción ya no mueve la cámara */if(zAb.has(z.id))zAb.delete(z.id);else zAb.add(z.id);pintar();};});}

  /* ---------- vistas y tours arriba a la derecha, sobre el 3D (Maxi 15/10) ---------- */
  {const tr=document.getElementById('topright');if(tr){const st=document.createElement('style');st.textContent=`#trPop{position:absolute;z-index:20;background:var(--panel);border:1px solid var(--rule);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.18);padding:4px;max-height:calc(100% - 60px);overflow:auto;min-width:220px;font-size:12px}#topright .trb{display:flex;align-items:center;gap:4px}#topright .trb[aria-pressed=true]{background:var(--accent-soft)}`;document.head.appendChild(st);
    /* mismo estilo que el desplegable de la barra: copio sus reglas de #tbFly a #trPop */try{const add=[];for(const ss of document.styleSheets){let rs;try{rs=ss.cssRules;}catch(e){continue;}for(const r of rs)if(r.selectorText&&r.selectorText.includes('#tbFly')&&!r.selectorText.startsWith('#tbFly{')&&r.selectorText!=='#tbFly')add.push(r.cssText.replace(/#tbFly/g,'#trPop'));}const s2=document.createElement('style');s2.textContent=add.join('\n');document.head.appendChild(s2);}catch(e){}
    const pop=document.createElement('div');pop.id='trPop';pop.hidden=true;stage.appendChild(pop);let popFor=null;
    const mk=(k,txt,ic)=>{const b=document.createElement('button');b.className='btn trb';b.dataset.tr=k;b.innerHTML=icon(ic,15)+' '+txt;tr.prepend(b);return b;};
    const bT=mk('tours','Tours','camera'),bV=document.createElement('button');bT.remove();/* Maxi 4/12: los tours van dentro de Escenas (ojo, arriba) */
    const cerrar=()=>{pop.hidden=true;popFor=null;bV.setAttribute('aria-pressed','false');bT.setAttribute('aria-pressed','false');};
    const abrir=(b,fill)=>{if(popFor===b){cerrar();return;}cerrar();pop.innerHTML='';pop.className='fymenu fyvistas';fill(pop);pop.hidden=false;popFor=b;b.setAttribute('aria-pressed','true');
      const s=stage.getBoundingClientRect(),r=b.getBoundingClientRect();pop.style.top=(r.bottom-s.top+6)+'px';pop.style.right=Math.max(6,s.right-r.right)+'px';};
    bV.addEventListener('click',()=>abrir(bV,el=>{vistas&&vistas.renderInto(el,cerrar);}));
    bT.addEventListener('click',()=>abrir(bT,el=>{visor.tours&&visor.tours.appendInto(el,cerrar);}));
    document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!tr.contains(e.target))cerrar();});}}
  /* ---------- filtros de selección (Maxi 9/11): íconos chicos bajo un ícono de filtro; manejan el filtro de senalar.js (#selFiltro, que queda escondido) ---------- */
  const FIL=[['obj','fobj','Objeto','La pieza entera'],['p','fver','Vértice','Toma el punto más cercano'],['a','fari','Arista','Toma la arista'],['c','fcar','Cara','Toma la cara']];
  function filtroActual(){const b=document.querySelector('#selFiltro [aria-checked=true]');return b?b.dataset.f:'obj';}
  function filtrosMenu(b){openFly(b,el=>{el.className='fymenu fyfil';const pinta=()=>{const a=filtroActual();el.innerHTML='<div class="fyg">Seleccionar</div><div class="fyicons">'+FIL.map(([k,ic,n,d])=>`<button class="fyic${k===a?' on':''}" data-fil="${k}" data-tip="${n}|${d}" aria-label="${n}" aria-pressed="${k===a}">${icon(ic,18)}</button>`).join('')+'</div>';};pinta();
    el.onclick=e=>{const t=e.target.closest('[data-fil]');if(!t)return;const f=document.querySelector(`#selFiltro [data-f="${t.dataset.fil}"]`);if(f)f.click();pinta();sync();};});}
  {const s2=document.createElement('style');s2.textContent=`#selFiltro{display:none!important}#tbFly.fyfil{min-width:0}#tbFly .fyicons{display:flex;gap:2px;padding:2px 4px 4px}#tbFly .fyic{width:30px;height:30px;display:grid;place-items:center;border:1px solid transparent;border-radius:5px;background:none;color:var(--ink);cursor:pointer;padding:0}#tbFly .fyic:hover{background:var(--soft)}#tbFly .fyic.on{background:var(--accent);color:#fff}
#capasPanel{font-size:12px}#capasPanel label{font-size:12px}#capasPanel .cpbody{max-height:calc(100vh - 140px);overflow:auto}#capasPanel .cpseg{display:flex;border:1px solid var(--rule);border-radius:6px;overflow:hidden}#capasPanel .cpseg button{flex:1;border:0;background:none;padding:3px 6px;font:inherit;font-size:12px;cursor:pointer;color:var(--muted)}#capasPanel .cpseg button+button{border-left:1px solid var(--rule)}#capasPanel .cpseg button[aria-pressed=true]{background:var(--ink);color:var(--panel)}
#capasPanel details>summary{cursor:pointer;list-style:none;display:flex;align-items:center;gap:4px;padding:2px 0}#capasPanel details>summary::-webkit-details-marker{display:none}#capasPanel details>summary::before{content:'▸';font-size:10px;color:var(--muted);width:10px}#capasPanel details[open]>summary::before{content:'▾'}
#capasPanel .cpvis summary.cpg{margin:6px 0 2px}#capasPanel .cpsub{margin-left:8px}#capasPanel .cpsub>summary{font-size:12px;color:var(--ink)}
#capasPanel .cpvl .fyi{display:flex;align-items:center}#capasPanel .cpvl .fyb{flex:1;text-align:left;background:none;border:0;padding:2px 6px;border-radius:4px;cursor:pointer;color:var(--ink);font:inherit;font-size:12px;line-height:1.3}#capasPanel .cpvl .fyb:hover{background:var(--soft)}#capasPanel .cpvl .fyx{background:none;border:0;color:var(--muted);cursor:pointer;font-size:12px;padding:0 4px}#capasPanel .cpvl .fyx:hover{color:var(--accent)}#capasPanel .cpvl .fye{color:var(--muted);padding:1px 6px 3px;font-size:11.5px}#capasPanel .cpvl .fyacc{color:var(--accent);width:100%;text-align:left}`;document.head.appendChild(s2);}
  /* ---------- Vistas: panel propio al lado de la barra (Maxi 9/11: «separá capas de vistas en el toolbar»): proyección, lente y vistas ---------- */
  const vp=document.createElement('div');vp.id='vistasPanel';vp.hidden=true;vp.innerHTML='<div class="cph"><b>Cámara y luz</b><button class="cpb" data-vp="x" data-tip="Cerrar">'+icon('x',14)+'</button></div><div class="cpbody"></div>';stage.appendChild(vp);
  {/* mismas reglas de estilo que Capas */try{const add=[];for(const ss of document.styleSheets){let rs;try{rs=ss.cssRules;}catch(e){continue;}for(const r of rs)if(r.selectorText&&r.selectorText.includes('#capasPanel'))add.push(r.cssText.replace(/#capasPanel/g,'#vistasPanel'));}const s3=document.createElement('style');s3.textContent=add.join('\n')+'#vistasPanel{width:230px}#vistasPanel .cpseg button{padding:3px 2px;font-size:11px}#vistasPanel .cpseg button:disabled{opacity:.4;cursor:default}';document.head.appendChild(s3);}catch(e){}
    const body=vp.querySelector('.cpbody');
    const pr=document.createElement('div');pr.innerHTML='<div class="cpg">Proyección</div><div class="cpseg" id="cpProy"><button type="button" data-pj="0" data-tip="Perspectiva|P cambia; P mantenida + rueda cambia el lente">Perspectiva</button><button type="button" data-pj="1" data-tip="Paralela (axonométrica)|P cambia; en paralela, la rueda hace zoom">Paralela</button></div>'
      +'<div class="cpg">Lente</div><div class="cpseg" id="cpLente">'+[[110,'Ojo de pez','110° · 6 mm'],[75,'Gran angular','75° · 16 mm'],[45,'Normal','45° · 29 mm'],[20,'Tele','20° · 68 mm']].map(([f,n,d])=>`<button type="button" data-fov="${f}" data-tip="${n}|Campo vertical de ${d} (equivalente 35 mm)">${n}</button>`).join('')+'</div>';body.appendChild(pr);
    {const lz=$('luzReal');const l=lz&&lz.closest('label');if(l){[...l.childNodes].filter(n=>n.nodeType===3).forEach(n=>n.remove());l.append(' Luz realista');const d=document.createElement('div');d.innerHTML='<div class="cpg">Luz</div><div class="cplist"></div>';d.querySelector('.cplist').appendChild(l);const lc=document.createElement('div');lc.className='cplz';d.querySelector('.cplist').appendChild(lc);if(vistas&&vistas.luzInto)vistas.luzInto(lc);/* Maxi 2/12: sol, cielo, relleno y exposición */body.appendChild(d);}}/* Maxi 17/11: la luz realista va en el menú de cámaras */
    const syP=()=>{const on=!!(visor.esParalela&&visor.esParalela());pr.querySelectorAll('[data-pj]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.pj==='1')===on)));const fv=visor.camera.fov;pr.querySelectorAll('[data-fov]').forEach(b=>{b.disabled=on;b.setAttribute('aria-pressed',String(!on&&Math.abs(+b.dataset.fov-fv)<1));});};syP();setInterval(()=>{if(!vp.hidden)syP();},500);
    pr.addEventListener('click',e=>{const b=e.target.closest('[data-pj]');if(b){const want=b.dataset.pj==='1';if(visor.setParalela&&visor.esParalela()!==want)visor.setParalela(want);syP();return;}
      const f=e.target.closest('[data-fov]');if(f&&visor.setFov){visor.setFov(+f.dataset.fov);syP();}});
    if(false&&vistas&&vistas.grupos){const vd=document.createElement('div');vd.innerHTML='<div class="cpg">Vistas</div><div class="cpvl"></div>';body.appendChild(vd);
      const box=vd.querySelector('.cpvl');const abiertos=LS.get('carhue-cp-vgr',{'Vistas fijas':true});
      const pintar=()=>{vistas.renderGrupos(box,()=>setTimeout(pintar,400),abiertos,()=>LS.set('carhue-cp-vgr',abiertos));};pintar();visor.__pintarVistas=pintar;
      new MutationObserver(()=>{if(!vp.hidden)pintar();}).observe(document.getElementById('vistasSel'),{childList:true,subtree:true});}
    if(false&&visor.tours){const tw=document.createElement('div');tw.innerHTML='<div class="cpg">Tours</div><div class="cpvl cptours"></div>';body.appendChild(tw);try{visor.tours.appendInto(tw.querySelector('.cptours'),()=>{});}catch(e){}}
    vp.addEventListener('click',e=>{if(e.target.closest('[data-vp="x"]')){vp.hidden=true;sync();}});
    document.addEventListener('pointerdown',e=>{if(vp.hidden)return;const t=e.target;if(vp.contains(t)||(t.closest&&t.closest('#topBar [data-tp="camara"]')))return;vp.hidden=true;sync();},true);}
  const posVp=()=>{const b=document.querySelector('#toolbar3d .tb[data-k="vistas"]'),tb=$('toolbar3d');if(!b||!tb)return;const s=stage.getBoundingClientRect(),r=b.getBoundingClientRect(),t=tb.getBoundingClientRect();
    vp.style.left=(t.right-s.left+8)+'px';vp.style.right='auto';vp.style.position='absolute';vp.style.zIndex=6;const h=vp.offsetHeight||300;vp.style.top=Math.max(8,Math.min(s.height-h-8,r.top-s.top-6))+'px';};
  /* ---------- barra de arriba (Maxi 3/12): Escenas · Cámara y luz · Capas · Variantes · Análisis, junto a Planta / 3D ---------- */
  const tb2=document.createElement('div');tb2.id='topBar';
  const TOPB=[['escenas','eye','Escenas','Vistas guardadas, tours y capas (techos, entrepiso, entorno, muebles, cotas, explotar)'],['camara','video','Cámara y luz','Perspectiva o paralela, lente, dibujo y luz'],['variantes','variantes','Variantes','Zonas con opciones de diseño y sus explicaciones'],['analisis','termometro','Análisis','Térmica y estructura']];
  tb2.innerHTML=TOPB.map(([k,ic,n,d])=>`<button data-tp="${k}" data-tip="${n}|${d}">${icon(ic,15)}<span>${n}</span>${icon('chev',12)}</button>`).join('');stage.appendChild(tb2);
  /* Escenas: panel con pestañas (los grupos de #vistasSel), buscador y filas anchas */
  const ep=document.createElement('div');ep.id='escPanel';ep.hidden=true;stage.appendChild(ep);const EPS=LS.get('hm-esc-tab',{tab:null});
  /* Maxi 4/12: «tours debe estar dentro de escenas; capas dentro de escenas, y ambas en el toolbar con el ícono del ojo»: arriba del panel, Escenas | Capas */
  ep.innerHTML='<div class="escSw"><button type="button" data-es="esc">Escenas y tours</button><button type="button" data-es="cap">Capas</button></div><div class="escBody"></div>';const epB=ep.querySelector('.escBody');ep.appendChild(cp);
  const modoEsc=m=>{EPS.modo=m;LS.set('hm-esc-tab',EPS);ep.querySelectorAll('[data-es]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.es===m)));epB.hidden=m==='cap';cp.hidden=m!=='cap';if(m!=='cap')pintarEsc();};
  ep.querySelector('.escSw').addEventListener('click',e=>{const b=e.target.closest('[data-es]');if(b)modoEsc(b.dataset.es);});
  const pintarEsc=()=>{if(vistas&&vistas.renderTabs)vistas.renderTabs(epB,EPS,()=>{LS.set('hm-esc-tab',EPS);},()=>setTimeout(pintarEsc,400));if(visor.tours&&!epB.querySelector('.cptours')){const tw=document.createElement('div');tw.className='escTours';tw.innerHTML='<div class="cpvl cptours"></div>';epB.appendChild(tw);try{visor.tours.appendInto(tw.querySelector('.cptours'),()=>{});}catch(e){}}};
  visor.__pintarVistas=pintarEsc;{const vs=document.getElementById('vistasSel');if(vs)new MutationObserver(()=>{if(!ep.hidden)pintarEsc();}).observe(vs,{childList:true,subtree:true});}
  const bajo=(pn,b)=>{const s=stage.getBoundingClientRect(),r=b.getBoundingClientRect();pn.style.position='absolute';pn.style.zIndex=8;pn.style.left=Math.max(6,Math.min(s.width-(pn.offsetWidth||300)-6,r.left-s.left))+'px';pn.style.right='auto';pn.style.top=(r.bottom-s.top+6)+'px';pn.style.maxHeight=(s.height-(r.bottom-s.top)-16)+'px';pn.style.overflow='auto';};
  const PNL={escenas:ep,camara:vp};
  const cerrarTop=x=>{for(const [k,pn] of Object.entries(PNL))if(k!==x&&!pn.hidden){pn.hidden=true;if(k==='capas')LS.set('carhue-capas-on',false);}};
  tb2.addEventListener('click',e=>{const b=e.target.closest('[data-tp]');if(!b)return;const k=b.dataset.tp;CAM.set(false);
    if(PNL[k]){closeFly();cerrarTop(k);const pn=PNL[k];pn.hidden=!pn.hidden;if(k==='capas')LS.set('carhue-capas-on',!pn.hidden);if(!pn.hidden){if(k==='escenas')modoEsc(EPS.modo||'esc');bajo(pn,b);requestAnimationFrame(()=>bajo(pn,b));}}
    else{cerrarTop(null);if(flyFor===b){closeFly();}else if(k==='variantes')zonasMenu(b);
      else if(k==='analisis')openFly(b,el=>{el.className='fymenu';const pinta=()=>{el.innerHTML='<div class="fyg">Análisis</div>'+[['termica','termometro','Térmica',()=>!!(visor.termica&&visor.termica.open)],['estructura','viga','Estructura',()=>!!(visor.estructura&&visor.estructura.open)]].filter(([k2])=>visor[k2]).map(([k2,ic,n,on])=>`<button class="fyb fyrow" data-an2="${k2}" aria-pressed="${on()}">${icon(ic,16)}<span>${n}</span></button>`).join('')||'<div class="fye">Esta casa no tiene análisis.</div>';};pinta();
        el.onclick=e2=>{const t2=e2.target.closest('[data-an2]');if(!t2)return;const k2=t2.dataset.an2;visor[k2]&&visor[k2].toggle();closeFly();sync();};});}
    sync();});
  document.addEventListener('pointerdown',e=>{if(ep.hidden)return;const t=e.target;if(ep.contains(t)||(t.closest&&t.closest('#topBar [data-tp="escenas"]')))return;ep.hidden=true;sync();},true);
  const ubicarTop=()=>{const m=document.getElementById('modeSw');const s=stage.getBoundingClientRect();if(!m||!m.getBoundingClientRect().width){/* escenas sin Planta / 3D (Octet, Taller): al lado de la barra de herramientas, no encima */const b=bar.getBoundingClientRect();if(b.width){tb2.style.left=(b.right-s.left+8)+'px';tb2.style.top=(b.top-s.top)+'px';}return;}const r=m.getBoundingClientRect();tb2.style.left=(r.right-s.left+8)+'px';tb2.style.top=(r.top-s.top)+'px';};
  addEventListener('resize',()=>{ubicarTop();for(const [k,pn] of Object.entries(PNL))if(!pn.hidden){const b=tb2.querySelector(`[data-tp="${k}"]`);if(b)bajo(pn,b);}});
  {const st3=document.createElement('style');st3.textContent=`#topBar{position:absolute;z-index:7;display:flex;gap:6px;flex-wrap:wrap}
#topBar button{display:flex;align-items:center;gap:5px;border:1px solid var(--rule);background:var(--panel);border-radius:7px;padding:4px 9px;font:inherit;font-size:12px;color:var(--ink);cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.1);white-space:nowrap}
#topBar button svg{opacity:.75}#topBar button[aria-pressed=true]{border-color:var(--ink);background:var(--soft,#eee)}
#escPanel{width:340px;background:var(--panel);border:1px solid var(--rule);border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.15);font-size:13px}
#escPanel .esct{display:flex;border-bottom:1px solid var(--rule)}#escPanel .esct button{flex:1;border:0;background:none;padding:8px 4px;font:inherit;font-size:12.5px;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent;white-space:nowrap}
#escPanel .esct button[aria-pressed=true]{color:var(--ink);font-weight:600;border-bottom-color:var(--ink)}
#escPanel .escq{display:block;width:calc(100% - 16px);margin:8px;padding:6px 8px;border:1px solid var(--rule);border-radius:6px;font:inherit;font-size:12.5px;box-sizing:border-box;background:var(--panel);color:var(--ink)}
#escPanel .escl{padding:0 4px 6px}#escPanel .fyi{display:flex;align-items:center;border-radius:5px}#escPanel .fyi:hover{background:var(--soft,#f2f0ec)}
#escPanel .fyi .fyb{flex:1;min-width:0;text-align:left;background:none;border:0;padding:6px 8px;font:inherit;font-size:13px;color:var(--ink);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#escPanel .fyx{font-size:16px;padding:4px 7px;visibility:hidden}#escPanel .fyi:hover .fyx{visibility:visible}
#escPanel .fyacc{display:block;width:100%;text-align:left;border:0;border-top:1px solid var(--rule);background:none;padding:9px 12px;font:inherit;font-size:13px;color:var(--accent,#c0461f);cursor:pointer}
#escPanel .escSw{display:flex;gap:4px;padding:6px 8px 0}#escPanel .escSw button{flex:1;border:1px solid var(--rule);background:none;border-radius:6px;padding:5px 6px;font:inherit;font-size:12.5px;color:var(--muted);cursor:pointer}#escPanel .escSw button[aria-pressed=true]{color:var(--ink);font-weight:600;border-color:var(--ink)}
#escPanel #capasPanel{position:static!important;width:auto!important;border:0!important;box-shadow:none!important;background:none!important;margin:0!important}#escPanel #capasPanel>.cph{display:none}#escPanel #capasPanel .cpbody{max-height:none!important}
#escPanel .escTours{padding:4px 8px 8px;border-top:1px solid var(--rule)}#escPanel .fye{padding:8px 12px;color:var(--muted)}
#vistasPanel{width:300px!important}#capasPanel{width:260px!important}#vistasPanel .cpseg button,#capasPanel .cpseg button{white-space:nowrap}
#capasPanel details>summary::before,#vistasPanel details>summary::before{font-size:13px!important;width:14px!important}`;document.head.appendChild(st3);}
  requestAnimationFrame(ubicarTop);setTimeout(ubicarTop,300);setTimeout(ubicarTop,1500);setInterval(ubicarTop,1000);/* Maxi 4/12: que nunca quede debajo de Planta / 3D */
  /* ---------- clics en la barra ---------- */
  let hold=null;
  bar.addEventListener('pointerdown',e=>{const b=e.target.closest('.tbfly');if(!b)return;hold=setTimeout(()=>{hold='open';subMenu(b,group(b.dataset.k));},350);});
  bar.addEventListener('pointerup',()=>{if(hold&&hold!=='open')clearTimeout(hold);});
  bar.addEventListener('contextmenu',e=>{const b=e.target.closest('.tbfly');if(!b)return;e.preventDefault();subMenu(b,group(b.dataset.k));});
  bar.addEventListener('click',e=>{const b=e.target.closest('.tb');if(!b)return;const k=b.dataset.k;
    if(hold==='open'){hold=null;return;}hold=null;if(k!=='caminar')CAM.set(false);
    if(b.classList.contains('tbfly')){const r=b.getBoundingClientRect();if(e.clientX>r.right-11&&e.clientY>r.bottom-11){subMenu(b,group(k));return;}}
    if(PANELS[k]){if(flyFor===b){closeFly();return;}
      if(k==='vistas'){closeFly();if(!cp.hidden){cp.hidden=true;LS.set('carhue-capas-on',false);}vp.hidden=!vp.hidden;if(!vp.hidden){visor.__pintarVistas&&visor.__pintarVistas();posVp();}}
      else if(k==='corte'){closeFly();if(window.__side)window.__side.toggle('corte');else openFly(b,el=>{el.className='fypanelw';el.appendChild(corteBox);});}
      else if(k==='variantes')zonasMenu(b);
      else if(k==='equip'){closeFly();ALL.forEach(close);visor.equip&&visor.equip.toggle('mue');sync();}
      else if(k==='luces'){closeFly();ALL.forEach(close);if(visor.equip){const o=visor.equip.toggle('luz');if(o&&visor.noche&&visor.noche.sol.alt>-4){visor.noche.irA((visor.noche.horas.ss??1200)+60);}}sync();}
      else if(k==='termica'){closeFly();visor.termica&&visor.termica.toggle();sync();}
      else if(k==='estructura'){closeFly();visor.estructura&&visor.estructura.toggle();sync();}
      else if(k==='personas'){closeFly();if(window.__side)window.__side.toggle('personas');}
      else if(k==='filtros')filtrosMenu(b);
      else if(k==='proy'){closeFly();visor.setParalela&&visor.setParalela(!visor.esParalela());sync();}
      else if(k==='capas'){closeFly();vp.hidden=true;cp.hidden=!cp.hidden;LS.set('carhue-capas-on',!cp.hidden);if(!cp.hidden)posCp();}
      sync();return;}
    closeFly();T[k].run();sync();});

  /* ---------- barra de estado ---------- */
  const bb=document.querySelector('#modo-3d .bottombar');
  const st=document.createElement('span');st.id='stTool';bb.prepend(st);
  {const f=$('fps');if(f)bb.appendChild(f);const q=$('quick');if(q)q.style.display='none';}
  const HINT={nav:'Arrastrá para orbitar, botón derecho para desplazar, rueda para acercarte al cursor. W A S D Q E para moverte; W tocada: caminar hasta donde hagas clic.',caminar:T.caminar.d,
    sel:'Tocá una pieza para ver su ficha.',mover:T.mover.d,ab:T.ab.d,estirar:T.estirar.d,medir:T.medir.d,senalar:T.senalar.d,marcar:T.marcar.d,linea:T.linea.d,rect:T.rect.d,circulo:T.circulo.d,empujar:T.empujar.d,unir:T.unir.d,restar:T.restar.d,inter:T.inter.d,...Object.fromEntries(['spline','rectc','rect3','ranura','poli','circ2','circ3','elipse','paralelo','redondear','chaflan','moldura','vaciar','escala','recortar','dividir'].map(k=>[k,T[k].d]))};
  function active(){const on=id=>isOpen(id);if(MO()&&MO().tool){if(CAM.on||ALL.some(isOpen))MO().setTool('');else return MO().tool==='bool'?({union:'unir',resta:'restar',inter:'inter',recortar:'recortar',dividir:'dividir'}[MO().boolOp]||'unir'):({empujar:'estirar'}[MO().tool]||MO().tool);}if(CAM.on&&ALL.some(isOpen))CAM.set(false);if(CAM.on)return 'caminar';if(on('medirTg'))return 'medir';if(on('senalarTg'))return 'senalar';if(on('marcarTg'))return 'marcar';
    if(on('editarTg')){const p=document.querySelector('#edPanel [data-tool][aria-pressed=true]');const t=p?p.dataset.tool:'';return ({'':'sel',mover:'mover',estirar:'estirar',ab:'ab'})[t]||'sel';}return 'nav';}
  function sync(){const a=active();
    const g=group(a);if(g&&g.length>1&&cur[g[0]]!==a)setSub(g,a);
    bar.querySelectorAll('.tb').forEach(b=>{const k=b.dataset.k;b.setAttribute('aria-pressed',PANELS[k]?(k==='capas'?!cp.hidden:k==='vistas'?!vp.hidden:k==='corte'?!!corteActivo():k==='variantes'?!card.hidden:k==='equip'?!!(visor.equip&&visor.equip.open&&visor.equip.capa==='mue'):k==='luces'?!!(visor.equip&&visor.equip.open&&visor.equip.capa==='luz'):k==='termica'?!!(visor.termica&&visor.termica.abierta):k==='estructura'?!!(visor.estructura&&visor.estructura.abierta):k==='personas'?!!(window.__side&&window.__side.isOn('personas')):k==='proy'?!!(visor.esParalela&&visor.esParalela()):k==='filtros'?filtroActual()!=='obj':'false'):String(k===a));});
    tb2.querySelectorAll('[data-tp]').forEach(b=>{const k=b.dataset.tp;b.setAttribute('aria-pressed',String(k==='escenas'?!ep.hidden:k==='camara'?!vp.hidden:k==='analisis'?!!((visor.termica&&visor.termica.open)||(visor.estructura&&visor.estructura.open)):flyFor===b));});
    st.innerHTML=`<b>${(T[a]||{n:'Booleana'}).n}</b> ${HINT[a]||(a==='bool'?'Tocá el sólido que queda y después el otro.':'')}`;stage.classList.toggle('conpanel',a!=='nav'&&a!=='caminar');}
  setInterval(sync,400);sync();

  /* ---------- Planta / 3D arriba a la izquierda; panel derecho ---------- */
  const ms=document.createElement('div');ms.id='modeSw';ms.setAttribute('role','tablist');
  ms.innerHTML='<button data-m="planta" data-tip="Planta|El plano de la casa, con medidas">Planta</button><button data-m="3d" aria-pressed="true">3D</button>';stage.appendChild(ms);
  ms.addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b&&b.dataset.m==='planta'&&window.__setModo)window.__setModo('planta');});
  const tabs=document.querySelector('#modo-3d aside .tabs');
  if(tabs){const fb=document.createElement('button');fb.className='tabfold';fb.dataset.tip='Plegar o desplegar las pestañas';fb.innerHTML=icon('chev',14);tabs.appendChild(fb);
    const aside=tabs.closest('aside');const setF=v=>{aside.classList.toggle('tabsfold',v);LS.set('carhue-tabs-fold',v);};setF(LS.get('carhue-tabs-fold',false));
    fb.addEventListener('click',()=>setF(!aside.classList.contains('tabsfold')));
    tabs.addEventListener('click',e=>{if(e.target.closest('.tab')&&aside.classList.contains('tabsfold'))setF(false);});}
  const at=$('asideTg');if(at){at.innerHTML=icon('panel',15);at.dataset.tip='Panel de la derecha|Mostrar u ocultar la ficha, las piezas y las pestañas';at.removeAttribute('title');}
}
