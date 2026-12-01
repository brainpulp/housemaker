/* Aspecto realista: texturas procedurales (revoque, ladrillo visto, chapa, madera, deck, pasto…),
   cielo nublado, luz suave con sombras, como en las fotos. Se aplica sobre lo que arma el visor,
   sin tocar el modelo. Las texturas se dibujan en canvas: no hay imágenes externas. */
/* datos (de la casa): {piedra,ladrillo,blanco} = ids de muros con esa terminación; sin datos, los de Carhué. cats = categoría → textura extra. */
import { initPintura } from './pintura.js';
export function initRealismo(visor,datos={}){
  const {THREE,scene,renderer}=visor;
  /* ---------- texturas ---------- */
  let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const mk=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
  const noise=(x,w,h,n,a,col)=>{for(let i=0;i<n;i++){x.fillStyle=col(rnd());x.globalAlpha=a*rnd();const r=1+rnd()*w/40;x.beginPath();x.arc(rnd()*w,rnd()*h,r,0,7);x.fill();}x.globalAlpha=1;};
  const T={
    revoque:mk(512,512,(x,w,h)=>{x.fillStyle='#b8b3aa';x.fillRect(0,0,w,h);noise(x,w,h,2500,.18,v=>v>.5?'#9d978d':'#cdc8bf');noise(x,w,h,60,.10,()=> '#7f7a72');}),
    tabique:mk(512,512,(x,w,h)=>{x.fillStyle='#d6d1c7';x.fillRect(0,0,w,h);noise(x,w,h,1800,.12,v=>v>.5?'#c2bcb1':'#e4e0d8');}),
    ladrillo:mk(512,512,(x,w,h)=>{x.fillStyle='#8f8a80';x.fillRect(0,0,w,h);const bw=w/4,bh=h/8;for(let r=0;r<8;r++)for(let c=-1;c<5;c++){const off=r%2?bw/2:0;const k=rnd();x.fillStyle=`rgb(${120+k*45|0},${62+k*25|0},${44+k*18|0})`;x.fillRect(c*bw+off+3,r*bh+3,bw-6,bh-6);
      x.globalAlpha=.25;x.fillStyle=k>.5?'#3d2a22':'#c99a7e';x.fillRect(c*bw+off+3+rnd()*bw*.6,r*bh+3,bw*.3,bh-6);x.globalAlpha=1;}noise(x,w,h,900,.12,()=>'#2e2622');}),
    chapa:mk(256,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w/8,0);g.addColorStop(0,'#2c3034');g.addColorStop(.5,'#4b5056');g.addColorStop(1,'#2c3034');for(let i=0;i<8;i++){x.save();x.translate(i*w/8,0);x.fillStyle=g;x.fillRect(0,0,w/8,h);x.restore();}noise(x,w,h,300,.08,()=>'#6d7277');}),
    /* chapa acanalada de zincalum (aluminio-zinc, plateada clara): la pide la casa con cats:{techo:['zincalum',76]} */
    zincalum:mk(256,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w/8,0);g.addColorStop(0,'#8e969c');g.addColorStop(.5,'#dfe4e7');g.addColorStop(1,'#8e969c');for(let i=0;i<8;i++){x.save();x.translate(i*w/8,0);x.fillStyle=g;x.fillRect(0,0,w/8,h);x.restore();}noise(x,w,h,300,.06,()=>'#f4f6f7');}),
    chapaNegra:mk(256,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,w/8,0);g.addColorStop(0,'#141618');g.addColorStop(.5,'#2e3236');g.addColorStop(1,'#141618');for(let i=0;i<8;i++){x.save();x.translate(i*w/8,0);x.fillStyle=g;x.fillRect(0,0,w/8,h);x.restore();}}),
    madera:mk(512,512,(x,w,h)=>{x.fillStyle='#b98250';x.fillRect(0,0,w,h);for(let i=0;i<70;i++){x.strokeStyle=rnd()>.5?'#9a6638':'#cf9a63';x.globalAlpha=.35*rnd()+.1;x.lineWidth=1+rnd()*3;x.beginPath();const y=rnd()*h;x.moveTo(0,y);for(let t=0;t<=w;t+=32)x.lineTo(t,y+Math.sin(t/60+i)*4*rnd());x.stroke();}x.globalAlpha=1;}),
    pino:mk(512,512,(x,w,h)=>{x.fillStyle='#d9b27a';x.fillRect(0,0,w,h);for(let i=0;i<60;i++){x.strokeStyle=rnd()>.5?'#c0904f':'#e8c792';x.globalAlpha=.4*rnd()+.1;x.lineWidth=1+rnd()*2;x.beginPath();const y=rnd()*h;x.moveTo(0,y);for(let t=0;t<=w;t+=32)x.lineTo(t,y+Math.sin(t/50+i)*3);x.stroke();}x.globalAlpha=1;}),
    deck:mk(512,512,(x,w,h)=>{const n=8;for(let i=0;i<n;i++){const k=rnd();x.fillStyle=`rgb(${118+k*30|0},${70+k*18|0},${44+k*12|0})`;x.fillRect(0,i*h/n,w,h/n-3);x.fillStyle='#2a1c14';x.fillRect(0,(i+1)*h/n-3,w,3);
      for(let j=0;j<12;j++){x.strokeStyle='#5a3a26';x.globalAlpha=.3;x.beginPath();const y=i*h/n+rnd()*(h/n-6);x.moveTo(0,y);x.lineTo(w,y+rnd()*4-2);x.stroke();}x.globalAlpha=1;}}),
    cemento:mk(512,512,(x,w,h)=>{x.fillStyle='#b5b2ab';x.fillRect(0,0,w,h);noise(x,w,h,3000,.10,v=>v>.5?'#a29f98':'#c6c3bc');noise(x,w,h,40,.08,()=>'#8c8983');}),
    eucalipto:mk(512,512,(x,w,h)=>{const n=6;for(let i=0;i<n;i++){const k=rnd();x.fillStyle=`rgb(${176+k*20|0},${150+k*16|0},${126+k*14|0})`;x.fillRect(i*w/n,0,w/n-2,h);x.fillStyle='#8f7a66';x.fillRect((i+1)*w/n-2,0,2,h);
      for(let j=0;j<10;j++){x.strokeStyle='#9c836b';x.globalAlpha=.25;x.beginPath();const xx=i*w/n+rnd()*(w/n);x.moveTo(xx,0);x.lineTo(xx+rnd()*6-3,h);x.stroke();}x.globalAlpha=1;}}),
    /* Maxi 01/12: «están rayadas las maderas, eso confunde»: la carpintería de eucalipto (ventanas, marcos, contravidrios) es madera maciza cepillada,
       sin las juntas de tablas del revestimiento; sólo un poco de poro, sin vetas con dirección (la UV es por ejes del mundo, no por el largo de cada pieza) */
    eucMacizo:mk(256,256,(x,w,h)=>{x.fillStyle='#c4a888';x.fillRect(0,0,w,h);noise(x,w,h,2600,.10,v=>v>.5?'#b39678':'#d2b898');}),
    roble:mk(512,512,(x,w,h)=>{x.fillStyle='#8a5a32';x.fillRect(0,0,w,h);for(let i=0;i<80;i++){x.strokeStyle=rnd()>.5?'#6e4423':'#a8743f';x.globalAlpha=.35*rnd()+.1;x.lineWidth=1+rnd()*2.5;x.beginPath();const y=rnd()*h;x.moveTo(0,y);for(let t=0;t<=w;t+=24)x.lineTo(t,y+Math.sin(t/40+i)*2.5);x.stroke();}x.globalAlpha=1;}),
    acero:mk(256,256,(x,w,h)=>{x.fillStyle='#3b3330';x.fillRect(0,0,w,h);noise(x,w,h,900,.25,v=>v>.6?'#7a4a2e':'#2a2522');}),
    pasto:mk(512,512,(x,w,h)=>{x.fillStyle='#6f8a46';x.fillRect(0,0,w,h);noise(x,w,h,5000,.25,v=>v>.66?'#566f33':v>.33?'#86a15a':'#9aa865');noise(x,w,h,80,.15,()=>'#8a7a55');}),
    blanco:mk(512,512,(x,w,h)=>{x.fillStyle='#ecebe6';x.fillRect(0,0,w,h);noise(x,w,h,2200,.10,v=>v>.5?'#dcdad3':'#f6f5f1');}),
    agua:mk(256,256,(x,w,h)=>{x.fillStyle='#3f8fbf';x.fillRect(0,0,w,h);noise(x,w,h,400,.15,()=>'#7fc0e0');}),
    /* Maxi 25/11 (idea para los baños de Carhué): empapelado floreado de flores grandes sobre fondo verde oscuro. El paño se repite sin costura (cada flor se dibuja también corrida un paño) */
    empapelado:mk(1024,1024,(x,w,h)=>{x.fillStyle='#24392f';x.fillRect(0,0,w,h);noise(x,w,h,900,.06,()=>'#3a5446');
      const FL=[[180,200,170,'#d9677a'],[650,150,150,'#f0b37e'],[430,560,190,'#c94f63'],[880,610,140,'#e8909c'],[150,820,150,'#f3c49a'],[690,910,120,'#d9677a']];
      const tile=(f)=>{for(const dx of [-w,0,w])for(const dy of [-h,0,h])f(dx,dy);};
      /* hojas */
      for(const [cx,cy,r] of FL)for(let k=0;k<6;k++){const a=k*1.047+rnd()*.5,L=r*(1.05+rnd()*.35);tile((dx,dy)=>{x.save();x.translate(cx+dx+Math.cos(a)*L*.62,cy+dy+Math.sin(a)*L*.62);x.rotate(a);x.fillStyle=k%2?'#4f7a52':'#3d6343';x.beginPath();x.ellipse(0,0,L*.55,L*.2,0,0,7);x.fill();x.strokeStyle='#76a070';x.globalAlpha=.6;x.lineWidth=3;x.beginPath();x.moveTo(-L*.5,0);x.lineTo(L*.5,0);x.stroke();x.globalAlpha=1;x.restore();});}
      /* flores: tres coronas de pétalos, de afuera hacia adentro, y el centro */
      for(const [cx,cy,r,col] of FL){const c0=col;tile((dx,dy)=>{x.save();x.translate(cx+dx,cy+dy);
        for(const [rr,n,sh] of [[1,9,-.18],[.72,8,-.05],[.46,7,.12]]){const R=r*rr;for(let k=0;k<n;k++){const a=k*6.283/n+rr;x.save();x.rotate(a);const g=x.createRadialGradient(R*.45,0,R*.05,R*.45,0,R*.6);g.addColorStop(0,c0);g.addColorStop(1,sh<0?'#7d2636':'#ffe2d6');x.fillStyle=g;x.globalAlpha=.92;x.beginPath();x.ellipse(R*.48,0,R*.5,R*.3,0,0,7);x.fill();x.restore();}}
        x.globalAlpha=1;x.fillStyle='#f2d27a';x.beginPath();x.arc(0,0,r*.13,0,7);x.fill();x.fillStyle='#9c6b2e';for(let k=0;k<14;k++){const a=k*.45,q=r*.08*rnd();x.beginPath();x.arc(Math.cos(a)*q,Math.sin(a)*q,3,0,7);x.fill();}x.restore();});}
      /* florcitas sueltas */
      for(let i=0;i<26;i++){const cx=rnd()*w,cy=rnd()*h;tile((dx,dy)=>{x.fillStyle='#f6e7c8';for(let k=0;k<5;k++){const a=k*1.2566;x.beginPath();x.arc(cx+dx+Math.cos(a)*9,cy+dy+Math.sin(a)*9,7,0,7);x.fill();}x.fillStyle='#e0a04a';x.beginPath();x.arc(cx+dx,cy+dy,5,0,7);x.fill();});}}),
    /* cerámica vieja de baño, 15 × 15 con junta (dibujo genérico, no la de la obra) */
    ceramica:mk(512,512,(x,w,h)=>{x.fillStyle='#bdb6a6';x.fillRect(0,0,w,h);const n=4,s=w/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const k=rnd();x.fillStyle=`rgb(${226+k*14|0},${221+k*12|0},${204+k*10|0})`;x.fillRect(i*s+2,j*s+2,s-4,s-4);x.globalAlpha=.25;x.fillStyle='#ffffff';x.fillRect(i*s+6,j*s+6,s*.4,s*.12);x.globalAlpha=1;}}),
    microcemento:mk(512,512,(x,w,h)=>{x.fillStyle='#c9c4ba';x.fillRect(0,0,w,h);noise(x,w,h,1600,.06,v=>v>.5?'#bdb7ac':'#d4cfc6');for(let i=0;i<40;i++){x.strokeStyle='#b3ada2';x.globalAlpha=.08;x.lineWidth=20+rnd()*40;x.beginPath();const y=rnd()*h;x.moveTo(0,y);x.quadraticCurveTo(w/2,y+rnd()*80-40,w,y+rnd()*40-20);x.stroke();}x.globalAlpha=1;}),
  };
  /* Maxi 27/11: «las paredes tan oscuras como el piso o un puntito más»: la madera de las paredes es la misma imagen con su propio tono (maderaPared), para poder oscurecerla aparte */
  T.maderaPared=T.madera.clone();T.maderaPared.needsUpdate=true;
  /* categoría → [textura, tamaño del paño en cm] */
  const PIEDRA=new Set(datos.piedra??['M-05','M-27','M-06','M-07','M-22']);/* M-22: misma terminación que M-05 en su cara de afuera (norte, +x) — Maxi 14/10 *//* piedra: textura sacada de la foto de Maxi (pared de piedra partida en junta seca), ~3,3 × 2,0 m por paño; la misma imagen da el relieve */
  const stoneTex=PIEDRA.size?new THREE.TextureLoader().load('vid/piedra.jpg'):new THREE.Texture();stoneTex.wrapS=stoneTex.wrapT=THREE.RepeatWrapping;stoneTex.colorSpace=THREE.SRGBColorSpace;stoneTex.anisotropy=8;stoneTex.repeat.set(200/330,1);
  const stoneBump=PIEDRA.size?new THREE.TextureLoader().load('vid/piedra.jpg'):new THREE.Texture();stoneBump.wrapS=stoneBump.wrapT=THREE.RepeatWrapping;stoneBump.repeat.set(200/330,1);
  const stoneMat=new THREE.MeshStandardMaterial({map:stoneTex,bumpMap:stoneBump,bumpScale:2.5,roughness:.95,color:0xffffff});
  const woodMat=new THREE.MeshStandardMaterial({map:T.pino,roughness:.85,color:0xffffff});
  /* tonos (Maxi 18/11: «la madera más oscura; dame una manera de editarla en tiempo real»): cada textura se multiplica por un tinte.
     La casa da los suyos (datos.tintes = {madera:'#…'}); el botón «tonos» de la barra de abajo los cambia en vivo y los guarda en este navegador */
  const TKEY='hm-tintes2:'+/* Maxi 22/11: «la madera queda negra»: se descartan los tonos guardados antes */location.pathname.replace(/[^/]*$/,'');let TIN0={...(datos.tintes||{})},TIN={...TIN0};try{Object.assign(TIN,JSON.parse(localStorage.getItem(TKEY)||'{}'));}catch(e){}
  const NOMT={madera:'Madera',maderaPared:'Madera de las paredes',pino:'Machimbre (pino)',eucalipto:'Eucalipto',eucMacizo:'Eucalipto macizo (carpintería)',deck:'Deck',revoque:'Revoque',tabique:'Tabique',ladrillo:'Ladrillo',chapa:'Chapa',zincalum:'Zincalum',chapaNegra:'Chapa negra',empapelado:'Empapelado',ceramica:'Cerámica',microcemento:'Microcemento',cemento:'Cemento',pasto:'Pasto',acero:'Acero'};
  const texDe=m=>m&&m.map?Object.keys(T).find(k=>T[k]===m.map):null;
  function materiales(){const out=[woodMat,stoneMat];scene.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material))if(m&&m.map&&!out.includes(m))out.push(m);});return out;}
  function aplicarTintes(){for(const m of materiales()){const k=texDe(m);if(k&&k!=='pasto'&&m.userData.real!==false&&!m.userData.pint)m.color.set(TIN[k]||'#ffffff');}window.__despertar&&window.__despertar();}
  woodMat.color.set(TIN.pino||'#ffffff');
  {const bar=document.querySelector('#modo-3d .bottombar');if(bar){const b=document.createElement('button');b.className='btn mini';b.textContent='tonos';b.title='Tono de las texturas (madera, deck…), en vivo';bar.appendChild(b);
    const pop=document.createElement('div');pop.hidden=true;pop.style.cssText='position:absolute;bottom:34px;right:8px;z-index:9;background:var(--panel);border:1px solid var(--rule);border-radius:4px;padding:8px 10px;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.2);min-width:230px';
    (document.querySelector('#modo-3d .stage')||document.body).appendChild(pop);
    const enUso=()=>[...new Set(materiales().map(texDe).filter(k=>k&&k!=='pasto'))].sort((a,c)=>(a==='madera'?-1:c==='madera'?1:0));
    const pintar=()=>{pop.innerHTML=`<div style="display:flex;margin-bottom:6px"><b style="flex:1">Tonos (multiplican la textura)</b><button class="btn mini" data-t="x">×</button></div>`+enUso().map(k=>`<label style="display:flex;align-items:center;gap:6px;margin:3px 0"><span style="flex:1">${NOMT[k]||k}</span><input type="color" data-k="${k}" value="${TIN[k]||'#ffffff'}" style="width:38px;height:20px;padding:0;border:0"><code data-h="${k}" style="font-size:11px;min-width:56px">${TIN[k]||'#ffffff'}</code></label>`).join('')+`<div style="display:flex;gap:6px;margin-top:6px"><button class="btn mini" data-t="r">volver a los de la casa</button></div><small style="color:var(--muted)">Blanco = la textura tal cual. Se guarda en este navegador.</small>`;};
    b.addEventListener('click',()=>{pop.hidden=!pop.hidden;if(!pop.hidden)pintar();});
    pop.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;TIN[k]=e.target.value;const h=pop.querySelector(`[data-h="${k}"]`);if(h)h.textContent=e.target.value;aplicarTintes();});
    pop.addEventListener('change',e=>{if(e.target.dataset.k){try{localStorage.setItem(TKEY,JSON.stringify(TIN));}catch(e2){}}});
    pop.addEventListener('click',e=>{const t=e.target.dataset.t;if(t==='x')pop.hidden=true;if(t==='r'){TIN={...TIN0};try{localStorage.removeItem(TKEY);}catch(e2){}aplicarTintes();pintar();}});}}
  const BRICK=new Set(datos.ladrillo??['M-01','M-02','M-21','HOG-1','CH-1','CH-2']);
  const BLANCO=new Set(datos.blanco??['M-03','M-22','M-20']);/* Maxi: M-03 y M-22 van blancos (M-22 por dentro; por fuera, piedra como M-05) */
  const pick=p=>{const b=p.id.replace(/[a-z]$/,'');if(BLANCO.has(b)&&(p.cat==='muro'||p.cat==='ladrillo'))return ['blanco',200];if(BRICK.has(b)&&(p.cat==='muro'||p.cat==='ladrillo'))return ['ladrillo',100];
    if(datos.cats&&datos.cats[p.cat])return datos.cats[p.cat];
    switch(p.cat){case 'muro':return ['revoque',200];case 'tabique':return ['tabique',200];case 'ladrillo':return ['ladrillo',100];case 'techo':return ['chapa',76];case 'chapa':return ['chapaNegra',60];
      case 'cabio':case 'madera':return ['madera',120];case 'ep':return [/^L-/.test(b)?'eucalipto':'pino',/^L-/.test(b)?72:120];case 'deck':return ['deck',160];case 'piso':return ['cemento',300];
      case 'acero':return ['acero',100];case 'roble':return ['roble',80];case 'euc':return ['eucMacizo',72];case 'agua':return ['agua',200];case 'empapelado':return ['empapelado',106];case 'ceramica':return ['ceramica',60];case 'microcemento':return ['microcemento',200];default:return null;}};
  /* UV por proyección de caja, en coordenadas del mundo (cm) */
  function boxUV(g,size,slope,rot){let geo=g;if(geo.index)geo=geo.toNonIndexed();const P=geo.attributes.position,n=P.count,uv=new Float32Array(n*2);const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),nn=new THREE.Vector3();
    const PL=geo.userData&&geo.userData.planos&&geo.userData.planos.length===n?geo.userData.planos:null;/* chapa con zigzag (visor3d acanalar): la orientación sale del plano liso */
    for(let i=0;i<n;i+=3){a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1);c.fromBufferAttribute(P,i+2);if(PL)nn.set(PL[i],PL[i+1],PL[i+2]);else nn.subVectors(b,a).cross(c.clone().sub(a));const ax=Math.abs(nn.x),ay=Math.abs(nn.y),az=Math.abs(nn.z);
      for(let k=0;k<3;k++){const v=k===0?a:k===1?b:c;let u,w;if(ay>=ax&&ay>=az){if((slope&&ax>az)||rot){u=v.z;w=v.x;}else{u=v.x;w=v.z;}}else if(ax>=az){u=v.z;w=v.y;}else{u=v.x;w=v.y;}uv[(i+k)*2]=u/size;uv[(i+k)*2+1]=w/size;}}
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));return geo;}
  /* ---------- luz, cielo, suelo ---------- */
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  const old=[];scene.traverse(o=>{if(o.isLight)old.push(o);});old.forEach(l=>l.parent.remove(l));
  scene.add(new THREE.HemisphereLight(0xe4ebf0,0x5f6b45,1.35));
  const sun=new THREE.DirectionalLight(0xfff6e8,1.6);sun.position.set(1500+1800,3200,300-2600);sun.target.position.set(1500,0,300);scene.add(sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-2600;sc.right=2600;sc.top=2600;sc.bottom=-2600;sc.near=100;sc.far=9000;sun.shadow.bias=-0.0004;sun.shadow.normalBias=2;sun.shadow.radius=4;
  const fill=new THREE.DirectionalLight(0xdfe7ee,.45);fill.position.set(-1500,1200,2500);scene.add(fill);
  const sky=mk(16,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#c9d1d6');g.addColorStop(.6,'#e3e6e6');g.addColorStop(1,'#eef0ee');x.fillStyle=g;x.fillRect(0,0,w,h);});sky.wrapS=sky.wrapT=THREE.ClampToEdgeWrapping;
  /* ---------- aplicar a las piezas cada vez que el visor rearma ---------- */
  let last=null;
  function decorate(){scene.background=sky;scene.traverse(o=>{if(o.type==='GridHelper')o.visible=false;
      if(o.isMesh&&o.geometry&&(o.geometry.type==='PlaneGeometry'||o.userData.ground)&&o.rotation.x<-1.5&&!o.userData.real){o.userData.real=true;o.material.map=T[datos.suelo]||T.pasto;/* el suelo: pasto, salvo que la escena pida otra textura (octet: cemento, es un taller) */o.material.color.set('#ffffff');o.material.needsUpdate=true;
        const g=o.geometry;const s=o.scale.x/400;const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*s,uv.getY(i)*s);uv.needsUpdate=true;o.receiveShadow=true;}});
    for(const p of visor.parts){const pk=pick(p);const glass=p.cat==='glass';
      p.grp.traverse(o=>{if(!o.isMesh)return;o.castShadow=!glass&&p.mat.opacity>.5;o.receiveShadow=!glass;
        if(pk&&!o.userData.uv){o.geometry=boxUV(o.geometry,pk[1],pk[0]==='chapa'||pk[0]==='zincalum',pk[0]==='deck'||pk[0]==='eucalipto');o.userData.uv=true;
          /* revestimiento de piedra en la cara al jardín (propuesta de Maxi) */
          /* techos de chapa: la cara de abajo (la que se ve desde adentro) en madera clara, como el machimbre */
          if(p.cat==='techo'){const P=o.geometry.attributes.position,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();o.geometry.clearGroups();let cur=-1,st=0;
            o.geometry.computeBoundingBox();const ctr=o.geometry.boundingBox.getCenter(new THREE.Vector3());
            let inw=0;for(let i=0;i<P.count;i+=3){a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1);c.fromBufferAttribute(P,i+2);const n=b.clone().sub(a).cross(c.clone().sub(a));if(n.dot(a.clone().add(b).add(c).multiplyScalar(1/3).sub(ctr))<0)inw++;}const flip=1;/* box8 y prism ya salen con las caras hacia afuera *//* algunas losas tienen todas las caras al revés */
            for(let i=0;i<P.count;i+=3){a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1);c.fromBufferAttribute(P,i+2);const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize().multiplyScalar(flip);const m=n.y<-.3?1:0;if(m!==cur){if(cur>=0)o.geometry.addGroup(st,i-st,cur);cur=m;st=i;}}
            o.geometry.addGroup(st,P.count-st,cur);o.material=[p.mat,woodMat];}
          const pb=p.id.replace(/[a-z]$/,'');if(PIEDRA.has(pb)){const P=o.geometry.attributes.position,a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();o.geometry.clearGroups();let cur=-1,st=0;
            for(let i=0;i<P.count;i+=3){a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1);c.fromBufferAttribute(P,i+2);const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
              const m=(n.z>.7||(n.x>.7&&(pb==='M-06'||pb==='M-27'||pb==='M-22')))?1:0;if(m!==cur){if(cur>=0)o.geometry.addGroup(st,i-st,cur);cur=m;st=i;}}
            o.geometry.addGroup(st,P.count-st,cur);o.material=[p.mat,stoneMat];}}});
      if(pk&&p.mat&&!p.mat.userData.real){p.mat.userData.real=true;p.mat.map=T[pk[0]];p.mat.color.set(TIN[pk[0]]||'#ffffff');p.mat.roughness=pk[0]==='chapa'||pk[0]==='zincalum'||pk[0]==='chapaNegra'?.55:pk[0]==='acero'?.5:pk[0]==='ceramica'?.35:.9;p.mat.metalness=pk[0]==='chapa'||pk[0]==='chapaNegra'?.35:0;p.mat.needsUpdate=true;}
      if(glass&&p.mat&&!p.mat.userData.real){p.mat.userData.real=true;p.mat.color.set('#a9c4cc');p.mat.roughness=.05;p.mat.metalness=.2;p.mat.opacity=Math.min(p.mat.opacity,.22);p.mat.needsUpdate=true;}}}
  /* Maxi 27/11: pintar lo elegido (color y material), sobre lo que deja el modo realista */
  let pint=null;try{pint=initPintura(visor,{T,boxUV:(g,s,a,b)=>boxUV(g,s,a,b),tin:()=>TIN,stone:PIEDRA.size?stoneTex:null});}catch(e){console.error('pintura',e);}
  (function loop(){if(visor.parts!==last){last=visor.parts;try{decorate();}catch(e){console.error('realismo',e);}try{pint&&pint.aplicar();}catch(e){console.error('pintura',e);}}requestAnimationFrame(loop);})();
}
