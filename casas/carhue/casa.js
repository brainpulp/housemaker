/* Carhué 3D — construye las piezas del visor 3D a partir de modelo-carhue.js.
   Marco: X = x del plano (cm), Y = altura (cm), Z = y del plano (cm, crece hacia el jardín). */
import { createVisor, geo } from './visor3d.js';
import { initSenalar } from './senalar.js';
import { initToolbar } from './toolbar.js';
import { initAristas } from './aristas.js';
import { initCandado } from './candado.js';
import { initMedir } from './medir.js';
import { initVistasUI } from './vistasui.js';
import { initVistas } from './vistas.js';
import { escaleraCompensada } from './escalera.js';
import { wingZ, escaleraAltilloB } from './escalera-altillo.js';
import { escaleraObra } from './escalera-obra.js';
import { proyectante,compasMatriz } from './proyectante.js';
import * as M from './modelo.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as N from './nombres.js';
import { videoHTML } from './video.js';
import { initMarcas } from './marcas.js';
import * as ED from './ediciones.js';
import { initEditor } from './editor3d.js';
import { initRealismo } from './realismo.js';
import { initLuz } from './luz.js';
import { initPersonas } from './personas.js';
import { initEquipamiento } from './equipamiento.js';
import { equipCarhue } from './equipamiento-carhue.js';
import { initArboles } from './arboles.js';
import { initNoche } from './noche.js';
import { initTours } from './tours.js';
import { TOURS_CARHUE, ESCALERAS_CARHUE } from './tours-carhue.js';
import { initCalidad } from './calidad.js';
import { initInspector } from './inspector.js';
import { initSidebar } from './sidebar.js';
import { initEstructura } from './estructura.js';
import { initViewCube } from './viewcube.js';
import { initExplicaciones } from './explica.js';
import { initTermica } from './termica.js';
import { GLB64 } from './casa-carhue-glb.js';
const {THREE,prism,box,rod,box8,f1}=geo;

const H_EP=266,H_ALT=262,dEP=H_EP-262;/* entrepiso: Maxi 25/11 midió 2,67 de pisada a pisada sobre el piso de PB actual; el piso que falta le quita menos de 1 cm (tomé 1). El altillo del ala sigue estimado a +2,62. */
const Y43=683;                         // Maxi 22/11: la corrediza M-43 llega hasta el frente del volado del estudio (cara de adentro del bastidor, y 6,83; antes 6,25)                       // cara superior del piso del entrepiso
const AR_C08=37+Math.sqrt(36*36-22*22)+30;/* Maxi 7/11: columna C-08 a 30 cm del tronco de AR-1 (centro x 29,24 y 0,37, radio 0,36), medido en el plano de la cercha (x 29,46) */
const ROOF={ridge:[352,507],front:[738,344],backRaised:[-81,478],backLiving:[-2,255],glass:[[581,407],[941,246]]};
const lin=(p,q,y)=>p[1]+(q[1]-p[1])*(y-p[0])/(q[0]-p[0]);
/* alero oeste T-08 (Maxi 8/11): de VQ-1 (y 0,38) hacia el oeste, al 7 %, hasta pasar la puerta del baño piletero. AO.u = cara de arriba de las vigas VT */
/* Maxi 21/11: «C-09 y C-10 no van, se usa una viga desde C-11 hasta la pared, y T-08 siempre va por debajo de T-06»: viga de borde VA-1 de C-11 a M-22 (x 24,00)
   con las puntas de VT-1…3 apoyadas; el alero baja 20 (VT a +2,50 → +2,30 en VQ-1) para que su chapa pase 3 cm por debajo del alero de T-06 (+2,59 en x 24,42),
   y arranca en x 24,25, debajo de ese alero */
/* Maxi 22/11 («estos cabios van atornillados en sus puntas entre sí, no deben interrumpirse y la chapa baja y apoya en la de abajo»): los cabios del quincho (POR-1) que caen sobre T-08
   siguen de largo por encima de VQ-1 hasta y −0,14; cada viga VT corre al lado de uno (cara contra cara) y termina en y 0,02: en esos 16 cm se atornillan las puntas.
   La chapa de T-05 baja hasta apoyar en la de T-08 (y ≈ 0) y la de T-08 llega a y 0,02, debajo; se va el cierre vertical de chapa del 21/11 */
const AO={xS:2425,xN:2866,yE:60,yW:-490,yP:-474,vigas:{'VT-1':2548.75,'VT-2':2691.25,'VT-3':2821.25},yT:2,yC:-14,postes:{'C-11':2858},borde:{id:'VA-1',x0:2400,x1:2863,y0:-480,y1:-472.5},correas:[-20,-76.25,-132.5,-188.75,-245,-301.25,-357.5,-413.75,-470],u:y=>250+.07*(y-38)};
/* dormers (Maxi 14/10): DM-1 y DM-2 al jardín entre cabios dobles de CAB-3 (cada 65 desde x 0,32); DM-3 en el faldón norte del ala */
/* Maxi 3/12 (medidas de obra: M-04→M-40 3,36; baño 1,90; M-41→C-01 5,97): el lado sur se corre 1,645 al norte (M-04 en x 1,815) y todo lo que cuelga de la punta sur con él */
const XS=164.5;
const DORM_CC=p=>['c','ca','cg'].includes(p.dormers),DORM_ON=p=>['j','ja','c','ca','cg'].includes(p.dormers),DORM_ALT=p=>p.dormAlt==='1'||['ja','ca'].includes(p.dormers),DORM_Y0=358,DORM_SKIP=p=>p.dormers==='cg'?['LU-1','LU-2','LU-4']:DORM_CC(p)?['LU-1','LU-2']:DORM_ON(p)?['LU-1']:[];
const DORM_J2=[{id:'DM-1',xl:97,xr:357,local:'dormitorio secundario (L-25), en lugar de LU-1'},{id:'DM-2',xl:747,xr:942,local:'dormitorio principal (L-21); 1,8 m para no tocar LU-2'}].map(d=>({...d,xa:d.xl+7.5,xb:d.xr-7.5}));
/* dormer corrido (Maxi 14/10): un solo frente de x 0 (cara de afuera de la pared del fondo M-04, donde apoya su lateral) a 9,42 sobre el dormitorio secundario, el baño y el principal; reemplaza LU-1 y LU-2; el cabezal largo apoya en dos postes sobre los tabiques M-40 y M-41 */
const DORM_C=[{id:'DM-C',xl:XS,xr:942,local:'dormitorio secundario, baño y dormitorio principal (corrido, de punta a punta: Maxi 14/10)',ventanas:[[50,350],[400,540],[600,925]],postes:[370,570],integrada:true}].map(d=>({...d,xa:d.xl+7.5,xb:d.xr-7.5}));
/* Maxi 28/10: otra versión del corrido que sigue hasta la galería (x 13,42, donde arranca el techo de vidrio). Pasando el retorno de la fachada (x 9,93) el frente retrocede con ella, sobre el borde del entrepiso y M-07 (y 6,25 a 6,37), con el perfil W-1 adentro del muro: por eso las ventanas arrancan arriba del perfil (+3,75); el techo sigue el mismo plano. Reemplaza también LU-4 y la franja VE-4 */
/* Maxi 6–7/11: el corrido hasta la galería pasa a ser un solo dormer a la vista: techo en una sola línea (el del estudio vuela hasta el borde del otro), sin el murito de la esquina (M-27 y M-06 terminan en el entrepiso) y todo madera y vidrio. Montantes de 12 (como las paredes) que caen sobre los tabiques (3,70 · 5,70 · estudio 10,11) y parten cada ambiente en paños iguales; cada paño, fijo abajo y proyectante arriba con amortiguadores. El frente del estudio sigue el retiro de la fachada, unos cm por delante del perfil W-1 (y 6,41) */
const VCG=(cs)=>cs.slice(0,-1).map((c,i)=>[c+(i?6:0),cs[i+1]-6]);
/* Maxi 13/11 (puestas en obra): dos columnas metálicas en las puntas del frente del dormer corrido. Al sur, caño de 45 × 45; al norte, caño de 120 × 40 con el canto hacia el este,
   directamente sobre C-01 (la columna sur del perfil W). Las intermedias no van: los muros M-40 y M-41 hacen de estructura (los postes de madera sobre ellos salen). */
/* Maxi 22/11 («falta el volado que unifica la fachada que da al jardín… las ventanas coplanares»): el entrepiso del estudio vuela 0,70 sobre la fachada retranqueada M-07
   y el frente del dormer sigue derecho en y 6,90, en el mismo plano que el del dormitorio: un solo dormer de x 0 a 13,405, sin el escalón ni su lateral.
   Los montantes caen sobre los tabiques y sobre la corrediza M-43 (10,27); C-13 se corre a la punta norte del frente nuevo, sobre un tirante de borde */
const DORM_CG=[{...DORM_C[0],xr:1340.5,alero:50,local:'dormitorio secundario, baño, dormitorio principal y estudio (corrido hasta la galería; el estudio en volado: Maxi 22/11)',ventanas:[[200,330],[342,472],[545.5,675.5],[745.5,875.5],[891,1021],[1041,1171],[1191,1321]]/* Maxi 3/12 (opción 2): columna 1 casi nada (0,005), 2 de 0,12, 3 y 4 de 0,73 y 0,70 (ventana del baño pegada a M-40), 5 de 0,155 y 6 a 8 de 0,20 */,moviles:[1,3,4,6]/* Maxi 3/12: con el lado sur corrido entran 7 iguales de 1,30: 2 en el dormitorio secundario, 1 en el baño, 2 en el principal y 2 en el estudio *//* Maxi 3/12: sólo esas tienen hoja; las otras, un paño fijo entero */,/* Maxi 3/12 (opción A): 8 ventanas iguales de 1,40; las columnas absorben la diferencia: 0,12 entre ventanas, 0,155 en el estudio y 0,545 a cada lado del baño, donde llegan M-40 y M-41 */postes:[],madera:true,cols:[{id:'C-12',x:[XS+35,XS+39.5],y:[683,687.5],z0:H_EP,sec:'caño de 45 × 45 mm',nombre:'Columna del dormer, punta sur'},{id:'C-13',x:[1334.5,1338.5],y:[678,690],z0:H_EP-2,sec:'caño de 120 × 40 mm, canto hacia el este',nombre:'Columna del dormer, punta norte (sobre el tirante de borde del volado)'}]}].map(d=>({...d,xa:d.xl+7.5,xb:d.xr-7.5}));
/* Maxi 3/12, opción de 4 ventanas: una en el dormitorio secundario, la del baño (proyectante), una en el principal y una en el estudio; las grandes, corredizas de madera de dos hojas  Maxi 4/12: la del baño más ancha (1,79), así las columnas de M-40 y M-41 quedan de 0,215 como las dos últimas */
const DORM_CG4=[{...DORM_CG[0],ventanas:[[199.6,476.3],[545,724],[745,1021.7],[1042.7,1319.4]]/* Maxi 10/12: dormitorios y estudio, corredizas iguales de 2,767 (por fuera de los postes); la VJ1 contra el muro sur de 35; el baño lo más grande posible (1,79, desde M-40); una sola columna grande (M-40, 0,687) y las otras tres de 0,21 */,moviles:[],corrVJ:[1,2,3,4],fijoAb:{2:'bañera'}}];
/* Maxi 7/12: la del baño también corrediza, con un paño fijo abajo hasta la altura de la bañera; y otra versión con las cuatro corredizas en los 2/3 de arriba y un paño fijo en el tercio de abajo */
const DORM_CG4T=[{...DORM_CG4[0],fijoAb:'tercio'}];
/* Maxi 7/12: con las mismas 4 aberturas, todas de banderola (hoja proyectante que cuelga de arriba y abre hacia el jardín): «4b» una sola hoja de umbral a cabezal;
   «4c» la hoja ocupa los 3/4 de arriba y el cuarto de abajo queda fijo, con su travesaño */
/* Maxi 7/12: la banderola de una hoja entera y la de 3/4 quedaban muy anchas y pesadas: se sacan. En su lugar, las 4 aberturas plegables tipo garage
   como la V-07 de abajo: dos hojas (la abertura cortada a la mitad en horizontal) por afuera del frente, que se pliegan hacia arriba, con contrapeso en cajones */
const DORM_CG4P=[{...DORM_CG4[0],moviles:[],corrVJ:null,pleg:true}];
const DORM_J_=p=>p.dormers==='cg'?(p.vjN==='4'?DORM_CG4:p.vjN==='4p'?DORM_CG4P:p.vjN==='4t'?DORM_CG4T:DORM_CG):DORM_CC(p)?DORM_C:DORM_J2;
/* Maxi 28/10: con el dormer corrido, las paredes que quedan debajo (M-04 y los tabiques del entrepiso) suben hasta los cabios del dormer, no hasta la línea del techo viejo. Devuelve la cara de abajo de los cabios (DU) o null */
const DORM_CU=(p,x,y)=>DORM_CC(p)&&DORM_J_(p).some(d=>x>=d.xl-1&&x<=d.xr+1&&y>=352&&y<=(d.yf??690)+5)?502-(y-352)*Math.tan(4*Math.PI/180)-15:null;
/* lucarnas corredizas hacia el costado (Maxi 14/10): cada hoja sube 12 y corre a lo largo del faldón (paralela a la cumbrera) hacia el lado que esté libre.
   Se elige el lado sin chocar otra lucarna (con su hoja corrida), un dormer ni el borde del faldón; si ningún lado tiene lugar, esa lucarna queda corrediza hacia arriba. */
const LU_FRAME=10.5,LU_CARRERA=w=>w+4;
function luLados(M,p){const out={},occ=[];const skip=DORM_SKIP(p);const LUs=M.TECHOS.filter(l=>/^LU-/.test(l.id)&&!skip.includes(l.id));
  if(DORM_ON(p))for(const d of DORM_J_(p))occ.push([d.xl-5,d.xr+5]);
  const fr=l=>{const xs=l.poly.map(q=>q[0]);return [Math.min(...xs)-LU_FRAME,Math.max(...xs)+LU_FRAME];};for(const l of LUs)occ.push(fr(l));
  /* los reflectores del alero van debajo de la chapa (equipamiento los baja solo): no se cruzan con las hojas, que corren por encima */
  const libre=(a,b)=>a>=-35&&b<=2515&&!occ.some(([u,v])=>a<v&&b>u);
  for(const l of LUs){const [a,b]=fr(l),w=LU_CARRERA(b-a);let s=0;if(libre(b+1,b+w+3))s=1;else if(libre(a-w-3,a-1))s=-1;out[l.id]=s;if(s)occ.push(s>0?[b+1,b+w+3]:[a-w-3,a-1]);}
  return out;}
const DORM_A={id:'DM-3',x0:2115,xf:2340,y0:-700,y1:-400};/* 3 m de ancho (Maxi 14/10) */   // techo del ala: cumbrera x 2103 a +4,97, aleros a +2,59
/* altura del techo principal sobre un y de planta, según tramo */
function roofZ(y,x){const [ry,rz]=ROOF.ridge;
  if(y>=ry)return lin(ROOF.ridge,ROOF.front,y);
  return x<1322?lin(ROOF.ridge,ROOF.backRaised,y):lin(ROOF.ridge,ROOF.backLiving,y);}
/* losa inclinada entre dos líneas (y0,z0)→(y1,z1), de x0 a x1, espesor t (vertical) */
const slabY=(x0,x1,[y0,z0],[y1,z1],t)=>box8([[x0,z0,y0],[x1,z0,y0],[x1,z1,y1],[x0,z1,y1],[x0,z0+t,y0],[x1,z0+t,y0],[x1,z1+t,y1],[x0,z1+t,y1]]);
const slabX=(y0,y1,[x0,z0],[x1,z1],t)=>box8([[x0,z0,y0],[x1,z1,y0],[x1,z1,y1],[x0,z0,y1],[x0,z0+t,y0],[x1,z1+t,y0],[x1,z1+t,y1],[x0,z0+t,y1]]);
/* árbol procedural: tronco, ramas recursivas y copa de racimos (determinista, misma forma en cada carga) */
let _hojaTex=null;function hojaTex(){if(_hojaTex)return _hojaTex;const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;const x=cv.getContext('2d');let sd=11;const r=()=>{sd=(sd*1664525+1013904223)%4294967296;return sd/4294967296;};
  /* manojo de hojas: denso en el centro, ralo hacia el borde (el recorte alfa da la silueta) */
  for(let i=0;i<420;i++){const a=r()*Math.PI*2,d=Math.pow(r(),.6)*S*.47,px=S/2+Math.cos(a)*d,py=S/2+Math.sin(a)*d,l=7+r()*9,w=l*(.4+r()*.2),g=150+r()*80|0;
    x.save();x.translate(px,py);x.rotate(r()*Math.PI*2);x.fillStyle=`rgb(${g*.78|0},${g},${g*.62|0})`;x.beginPath();x.ellipse(0,0,l,w,0,0,Math.PI*2);x.fill();x.strokeStyle='rgba(40,60,30,.35)';x.lineWidth=1;x.beginPath();x.moveTo(-l,0);x.lineTo(l,0);x.stroke();x.restore();}
  x.fillStyle='rgb(150,180,120)';x.beginPath();x.arc(S/2,S/2,S*.12,0,Math.PI*2);x.fill();
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;_hojaTex=t;return t;}
function arbol(cx,cz,r0,sd=0,lod=false){let seed=7+sd*7919;/* lod: árboles lejanos con menos detalle (fps) */const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
  const ramas=[],hojas=[];const V=THREE.Vector3;
  const seg=(a,b,r)=>{if(lod&&r<4)return;ramas.push(rod([a.x,a.y,a.z],[b.x,b.y,b.z],r,lod?5:8));};
  /* copa: tarjetas de hojas (textura con recorte alfa) mirando hacia afuera, con normales redondeadas desde el centro del manojo, y un núcleo oscuro; barato en triángulos */
  const copa=(pnt,rad)=>{const k=.8+rnd()*.3,nC=lod?6:10,P=[],N=[],U=[],C=[];const hue=rnd()*.08-.04;
    const put=(v,nr,u,w,sh)=>{P.push(v.x,v.y,v.z);N.push(nr.x,nr.y,nr.z);U.push(u,w);C.push((.42+hue)*k*sh,.62*k*sh,(.30-hue)*k*sh);};
    for(let i=0;i<nC;i++){const u=rnd()*2-1,th=rnd()*Math.PI*2,s=Math.sqrt(1-u*u);const d=new V(s*Math.cos(th),u*.75+.2,s*Math.sin(th)).normalize();
      const c=pnt.clone().addScaledVector(d,rad*(.3+rnd()*.45)),sz=rad*(.95+rnd()*.55);
      const nr=d.clone().add(new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.8)).normalize();
      let t1=new V().crossVectors(nr,Math.abs(nr.y)<.9?new V(0,1,0):new V(1,0,0)).normalize();const a=rnd()*Math.PI*2,t2b=new V().crossVectors(nr,t1);t1=t1.multiplyScalar(Math.cos(a)).addScaledVector(t2b,Math.sin(a));const t2=new V().crossVectors(nr,t1);
      const cs=[[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,-1,0,0],[1,1,1,1],[-1,1,0,1]];
      for(const [a1,a2,uu,ww] of cs){const v=c.clone().addScaledVector(t1,a1*sz/2).addScaledVector(t2,a2*sz/2);const r=v.clone().sub(pnt);const nv=r.clone().normalize().add(new V(0,.35,0)).normalize();
        const sh=.62+.38*Math.min(1,Math.max(0,(r.y/rad+.9)/1.6));put(v,nv,uu,ww,sh);}}
    const core=new THREE.IcosahedronGeometry(rad*.55,0);core.translate(pnt.x,pnt.y,pnt.z);const cp=core.attributes.position;
    for(let i=0;i<cp.count;i++){const v=new V().fromBufferAttribute(cp,i);const nv=v.clone().sub(pnt).normalize();put(v,nv,.5,.5,.5);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));hojas.push(g);};
  const rama=(p,dir,len,r,depth)=>{const q=p.clone().addScaledVector(dir,len);if(len>0)seg(p,q,r);
    if(depth>=(lod?3:4)||r<3){copa(q,70+rnd()*60);copa(q.clone().addScaledVector(dir,-len*.3).add(new V(rnd()*60-30,-30-rnd()*50,rnd()*60-30)),60+rnd()*50);return;}
    if(depth>=2&&rnd()<.6)copa(q.clone().add(new V(rnd()*40-20,-20,rnd()*40-20)),55+rnd()*45);
    const n=depth===0?4:2+(rnd()<.5?1:0);for(let i=0;i<n;i++){const yaw=(i/n)*Math.PI*2+rnd()*1.2,pitch=depth===0?.55+rnd()*.35:.25+rnd()*.5;
      const d=new V(Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)).lerp(dir,.35).normalize();
      rama(q,d,(depth===0?300:len)*(.62+rnd()*.18)*(depth===0?1.4:1),r*(.6+rnd()*.1),depth+1);}};
  const base=new V(cx,0,cz),top=new V(cx+12,420,cz-8);seg(base,top,r0);seg(base,base.clone().setY(40),r0*1.25);
  rama(top,new V(.05,1,-.03).normalize(),0,r0*.95,0);return {ramas,hojas};}
/* muro con aberturas: cajas a lo largo del eje, dintel y antepecho */
function wallGeos(m,top,topFn){const [ax,ay]=m.a,[bx,by]=m.b;const horiz=Math.abs(bx-ax)>=Math.abs(by-ay);const L=horiz?bx-ax:by-ay;const e=m.e;
  const seg=(d0,d1,z0,z1)=>{if(!(topFn&&z1===top))return horiz?box(ax+d0,ax+d1,z0,z1,ay-e/2,ay+e/2):box(ax-e/2,ax+e/2,z0,z1,ay+d0,ay+d1);
    const c=horiz?[[ax+d0,ay-e/2],[ax+d1,ay-e/2],[ax+d1,ay+e/2],[ax+d0,ay+e/2]]:[[ax-e/2,ay+d0],[ax+e/2,ay+d0],[ax+e/2,ay+d1],[ax-e/2,ay+d1]];
    return box8([...c.map(([x,y])=>[x,z0,y]),...c.map(([x,y])=>[x,topFn(x,y),y])]);};
  const ops=M.ABERTURAS.filter(a=>a.muro===m.id).sort((p,q)=>p.d-q.d);const g=[];let cur=0;
  const D0=m._d0||0;for(const a0 of ops){const a={...a0,d:a0.d-D0};if(a.d>cur)g.push(seg(cur,a.d,0,top));const s=a.s||0,h=Math.min(top,s+a.h);
    if(s>0)g.push(seg(a.d,a.d+a.w,0,s));if(h<top)g.push(seg(a.d,a.d+a.w,h,top));cur=a.d+a.w;}
  if(cur<L)g.push(seg(cur,L,0,top));return g;}
const H_BAJO_EP=H_EP-22;   // tope de los muros de PB bajo el entrepiso: debajo de los tirantes (+2,44 a +2,64) y el piso de 20 mm (+2,64 a +2,66)
const WALL_TOP={'M-01':H_BAJO_EP,'M-02':255,'M-03':255,'M-05':261+dEP,'M-27':362,'M-06':362,'M-07':260+dEP,'M-11':H_BAJO_EP,'M-12':H_BAJO_EP,'M-13':H_BAJO_EP,'M-14':H_BAJO_EP,'M-15':H_BAJO_EP,'M-16':H_BAJO_EP,'M-17':260+dEP,'M-20':292,'M-22':302,'M-34':420,'M-26':335};
const NIV={PB:'Planta baja',EP:'Entrepiso',TE:'Techos'};

const params=[
  {id:'techos',label:'Techos',type:'check',value:true,quick:true,group:'Ver'},
  {id:'ep',label:'Entrepiso',type:'check',value:true,quick:true,group:'Ver'},
  {id:'calco',label:'Calco GLB',type:'check',value:false,quick:true,group:'Ver',help:'Tu modelo de Onshape, en gris transparente, superpuesto al mío.'},
  {id:'ext',label:'Deck, pileta y árbol',type:'check',value:true,quick:true,group:'Ver'},
  {id:'equip',label:'Equipamiento (escenarios)',type:'check',value:true,quick:true,group:'Ver'},
  {id:'escB2k',label:'B2 escalones arriba',type:'select',value:'7',quick:true,showIf:P=>P.escAlt==='B2',group:'Ver',options:[['2','2'],['3','3'],['4','4'],['5','5'],['6','6'],['7','7']],help:'Cuántas alzadas baja el puentecito respecto de la puerta.'},
  {id:'escAlt',label:'Escalera al altillo',type:'select',value:'S'/* Maxi 9/11: el caracol es la variante por defecto */,quick:true,group:'Ver',options:[['0','Altillo: sin escalera'],['A','Altillo A · paso alternado'],['D','Altillo D · de barco 60°'],['E','Altillo E · recta 40°'],['B2','Altillo B2 · recta contra M-22 + puentecito más bajo'],['B3','Altillo B3 · como B2, más empinada y puentecito más largo'],['S','Altillo S · caracol bajo la cumbrera']],help:'Escaleras al altillo por la puerta P-34. Todas salen derecho bajo la cumbrera: es la única franja con altura libre.'},
  {id:'ventJ',label:'Ventanas al jardín (P-05, P-06)',type:'select',value:'proy',quick:true,group:'Ver',options:[['proy','Proyectante (una hoja)'],['pleg','Plegable tipo garage (dos hojas)'],['barn','Corrediza de vidrio tipo granero'],['bat','Dos hojas de abrir hacia afuera'],['corr','Corrediza de madera, como las de arriba'],['basc','Basculante de una hoja (vano a 2,35)']]},
  {id:'p26',label:'Puerta del baño piletero',type:'select',value:'m24',/* Maxi 7/11: la que mira al sur, desde la cocina, es la que usa */quick:true,group:'Ver',options:[['m26','P-26 en M-26 (desde la cocina norte)'],['m24','P-26 en M-24, lado este (desde la cocina)']]},
  {id:'pv56',label:'Paños PV-05 y PV-06',type:'select',value:'corr',quick:true,group:'Ver',options:[['corr','PV-05 y PV-06 corredizas (dos rieles)'],['pleg','PV-05 y PV-06 plegadiza de dos paños, eje vertical']]},
  {id:'vjN',label:'Ventanas al jardín del entrepiso',type:'select',value:'7',quick:true,group:'Ver',options:[['7','7 ventanas de 1,30'],['4','4 ventanas: corredizas de madera'],['4t','4 ventanas: corredizas en los 2/3 de arriba, tercio de abajo fijo'],['4p','4 ventanas: plegables tipo garage (dos hojas), como la V-07']],help:'Maxi 3/12: opción de 4 aberturas (dormitorio secundario, baño, dormitorio principal y estudio), las grandes corredizas de madera'},
  {id:'ventV7',label:'Ventana V-07',type:'select',value:'proy',quick:true,group:'Ver',options:[['proy','V-07 proyectante (una hoja)'],['pleg','V-07 plegable tipo garage'],['barn','V-07 corrediza tipo granero']]},
  {id:'p03Est',label:'Puerta al patio',type:'select',value:'tablas',quick:true,group:'Ver',options:[['tablas','Tablas verticales'],['hierro','Hierro y vidrio entero'],['maderaEje','Madera y vidrio, parante en el eje'],['kumiko','Kumiko japonés con washi'],['chapa','Chapa óxido con tajos'],['ojo','Maciza con ojo de buey'],['listonH','Listones horizontales']]},
  {id:'m43Est',label:'Hojas de M-43',type:'select',value:'lisa',quick:true,group:'Ver',options:[['lisa','Lisa (fenólico)'],['shoji','Japonesa (shoji)'],['tubo','Tubo cuadrado y vidrio esmerilado'],['listones','Listones verticales']]},
  {id:'escTipo',label:'Escalera al entrepiso',type:'select',value:'obra'/* Maxi 11/11: la que está armada en obra */,quick:true,group:'Ver',options:[['obra','Como está en obra'],['p','Variable'],['orig','Compensada original (fija)']]},
  {id:'escN',label:'Alzadas',type:'number',slider:true,value:15,min:13,max:17,step:1,quick:true,showIf:P=>P.escTipo==='p',group:'Ver',help:'Cantidad de alzadas hasta el piso del entrepiso (+2,66).'},
  {id:'escAlto',label:'Pedadas arriba',type:'number',slider:true,value:9,min:1,max:15,step:1,quick:true,showIf:P=>P.escTipo==='p',group:'Ver',help:'Pedadas del tramo que llega al entrepiso; las que sobran van abajo del giro. Fija dónde cae el giro.'},
  {id:'escDy',label:'Corrimiento este–oeste',type:'number',slider:true,value:0,min:-120,max:120,step:1,unit:'cm',quick:true,showIf:P=>P.escTipo==='p',group:'Ver',help:'Corre toda la escalera hacia el jardín (+) o hacia el patio (−); el borde del entrepiso la acompaña.'},
  {id:'escGiro',label:'Giro',type:'select',value:'comp',quick:true,showIf:P=>P.escTipo==='p',group:'Ver',options:[['comp','2 compensadas'],['desc','Descanso'],['recto','Sin giro']]},
  {id:'dormers',label:'Dormers',type:'select',value:'cg'/* Maxi 10/11: la elegida es el corrido hasta la galería */,quick:true,group:'Ver',options:[['0','Sin dormers (lucarnas)'],['j','Dos dormers al jardín'],['c','Dormer corrido (dormitorios + baño)'],['cg','Dormer corrido hasta la galería']],help:'Dormers de un agua (Maxi 14/10): dos al jardín al ras de la fachada (DM-1 en el dormitorio secundario, en lugar de LU-1; DM-2 en el dormitorio principal) y uno en el altillo hacia el norte (la pileta).'},
  {id:'dmVent',label:'Ventanas de los dormitorios',type:'select',value:'proy',group:'Ver',options:[['proy','Proyectante arriba, fijo abajo'],['corr','Puerta corrediza de 2 paños con baranda']],help:'Dormer corrido, aberturas de los dormitorios (el baño no cambia). Alternativa de Maxi 13/11: la abertura entera corrediza, en dos hojas, con baranda por fuera porque no hay balcón.',quick:true,showIf:P=>P.dormers==='cg'||P.dormers==='c'},
  {id:'dormAlt',label:'Dormer del altillo',type:'select',value:'0',quick:true,group:'Ver',options:[['0','Sin dormer (techo a dos aguas)'],['1','Dormer de una agua a la pileta (3 m)']],help:'DM-3: en el faldón norte del ala, hacia la pileta (Maxi 14/10).'},
  {id:'luTipo',label:'Lucarnas',type:'select',value:'1',quick:true,group:'Ver',options:[['1','Una hoja'],['2','Dos hojas plegables (tipo garage)'],['3','Corrediza hacia arriba (una hoja)'],['4','Corrediza hacia el costado (una hoja)']],help:'Marco móvil de una pieza que gira sobre el borde de arriba, o partido en dos hojas que se pliegan.'},
  {id:'escB3G',label:'B3 huella',type:'number',slider:true,value:20,min:16,max:26,step:1,unit:'cm',quick:true,showIf:P=>P.escAlt==='B3',group:'Ver',help:'Profundidad de cada escalón del tramo recto. Menos = más empinada.'},
  {id:'escB3n',label:'B3 alzadas',type:'number',slider:true,value:14,min:12,max:16,step:1,quick:true,showIf:P=>P.escAlt==='B3',group:'Ver',help:'Cantidad total de alzadas hasta +2,62.'},
  {id:'corte',label:'Corte horizontal',type:'select',value:'0',quick:true,group:'Ver',options:[['0','Sin corte'],['120','a +1,20 (planta baja)'],['400','a +4,00 (entrepiso)'],['270','a +2,70 (bajo el techo)']],help:'Saca todo lo que está por encima de esa altura, como una planta.'},
];

function build(p){
  /* Maxi 15/10: opción de diseño para la puerta del baño piletero P-26: en M-26 (desde la cocina norte, como está) o en el tramo este de M-24 (desde la cocina, frente al baño) */
  /* Maxi 6/12: con la basculante el vano de P-05 y P-06 sube a 2,35 (abierta, la hoja queda arriba y hay que poder pasar) */
  for(const a of M.ABERTURAS)if(a.id==='P-05'||a.id==='P-06'){if(a._h0==null)a._h0=a.h;a.h=p.ventJ==='basc'?235:a._h0;}
  {const a=M.ABERTURAS.find(o=>o.id==='P-26');if(a){if(!a._orig)a._orig={muro:a.muro,d:a.d,w:a.w};Object.assign(a,p.p26==='m24'?{muro:'M-24',d:94.5,w:78,_var:'m24'}/* Maxi 26/11: en la realidad hay 0,80 entre la cara de M-26 (y −3,475) y la puerta; ahí va la heladera */:{...a._orig,_var:''});}}
  const parts=[];const Pt=(id,name,cat,geos,info,ex={})=>{const al=N.alias(id);parts.push({id,name:al?`${id} · ${al}`:name,alias:al,cat,geos:[].concat(geos),info:{...info,fn:(N.nota(id)?`<b>Tu nota:</b> ${N.nota(id)}<br>`:'')+(info.fn||'')},...ex});};
  const ex=d=>({group:d.nivel?NIV[d.nivel]:undefined,opt:{op:d.estado==='proyecto'?.35:d.estado==='demoler'?.45:undefined}});
  const base=d=>({fn:d.nota||'',sec:'',med:'',u:[...M.DUDAS.filter(x=>x.ref.includes(d.id)).map(x=>x.id)].join(' · ')||''});

  /* muros */
  /* esquinas limpias: cada punta de muro se recorta contra la cara del muro que toca (unión en T) o, en esquina,
     el más grueso (o el que corre en x, si son iguales) llega hasta la cara exterior y el otro se recorta */
  const ADJ=new Map();{const W=M.MUROS.filter(w=>w.tipo!=='vidrio'&&w.tipo!=='corrediza'&&w.a&&w.b);
    const geo=w=>{const L=Math.hypot(w.b[0]-w.a[0],w.b[1]-w.a[1]);const u=[(w.b[0]-w.a[0])/L,(w.b[1]-w.a[1])/L];return {L,u,n:[-u[1],u[0]]};};
    for(const w of W){const G=geo(w);let a=[...w.a],b=[...w.b],d0=0;
      for(const end of ['a','b']){const P=w[end],wo=end==='a'?[-G.u[0],-G.u[1]]:G.u;
        for(const v of W){if(v===w||v.nivel!==w.nivel)continue;const H=geo(v);if(Math.abs(G.u[0]*H.u[0]+G.u[1]*H.u[1])>.9)continue;
          const rel=[P[0]-v.a[0],P[1]-v.a[1]],t=rel[0]*H.u[0]+rel[1]*H.u[1],dp=rel[0]*H.n[0]+rel[1]*H.n[1];
          if(Math.abs(dp)>v.e/2+1||t<-v.e/2-1||t>H.L+v.e/2+1)continue;const wn=wo[0]*H.n[0]+wo[1]*H.n[1];if(Math.abs(wn)<.3)continue;const sg=Math.sign(wn);
          const interior=t>v.e/2+1&&t<H.L-v.e/2-1;const gana=!interior&&(w.e>v.e+.5||(Math.abs(w.e-v.e)<=.5&&Math.abs(G.u[0])>=Math.abs(G.u[1])));
          const k=((gana?sg:-sg)*v.e/2-dp)/wn;if(end==='a'){a=[P[0]+wo[0]*k,P[1]+wo[1]*k];d0=-k;}else b=[P[0]+wo[0]*k,P[1]+wo[1]*k];break;}}
      if(a[0]!==w.a[0]||a[1]!==w.a[1]||b[0]!==w.b[0]||b[1]!==w.b[1])ADJ.set(w.id,{...w,a,b,_d0:d0});}}
  for(const m0 of M.MUROS){const m=ADJ.get(m0.id)||m0;if(m.nivel==='EP'&&!p.ep)continue;
    let top=m.top??WALL_TOP[m.id]??(m.nivel==='EP'?420:H_EP);if(p.dormers==='cg'&&(m.id==='M-27'||m.id==='M-06'))top=261+dEP;/* Maxi 6/11: con el corrido hasta la galería se saca el murito de la esquina */let g;
    if(m.id==='M-04'){const ya=m.a[1],yb=m.b[1],yo=ya-(m._d0||0);const DC=DORM_CU(p,XS+17,500)!=null;const sh=new THREE.Shape([[ya,0],[yb,0],[yb,DC?WALL_TOP['M-05']:roofZ(yb,0)],/* Maxi 28/10: con el dormer corrido ya no hay faldón delante del frente: el tramo de M-04 que asoma por delante (y 6,95 a 7,08) queda a la altura de la fachada M-05, sin el escalón con la pendiente vieja */...(DC?[[695,WALL_TOP['M-05']],[695,DORM_CU(p,XS+17,695)],[352,DORM_CU(p,XS+17,352)]]:[]),[352,507],[yo,roofZ(yo,0)],[yo,H_BAJO_EP],[ya,H_BAJO_EP]].map(q=>new THREE.Vector2(q[0],q[1])));
      /* huecos de las aberturas de M-04 (V-04) atraviesan el muro */
      for(const a of M.ABERTURAS.filter(a=>a.muro==='M-04')){const y0=ya+a.d-(m._d0||0),y1=y0+a.w,z0=a.s||0,z1=z0+a.h;const tz=y=>a.techo?(DORM_CU(p,XS+17,y)??roofZ(y,0))-a.techo:z1;const top=[[y1,tz(y1)],...(a.techo&&y0<352&&y1>352?[[352,507-a.techo]]:[]),[y0,tz(y0)]];sh.holes.push(new THREE.Path([[y0,z0],[y1,z0],...top].reverse().map(q=>new THREE.Vector2(q[0],q[1]))));}
      g=[geo.mapGeo(new THREE.ExtrudeGeometry(sh,{depth:35,bevelEnabled:false,curveSegments:1}),(u,v,w)=>[m.a[0]+17.5-w,v,u])];}
    else if(m.id==='M-21'){/* Maxi 14/10: de ladrillo hasta el piso del altillo; arriba el hastial es una cercha de madera vidriada */
      const zf=H_ALT,e1=Math.max(zf+1,wingZ(1800)-4),e2=Math.max(zf+1,wingZ(2400)-4),R=[2103,493];
      g=[prism([[1800,0],[2400,0],[2400,zf],[1800,zf]],-792,-757,'XY')];
      if(p.ep!==false){const bar=(a,b,t)=>{const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz),nx=dz/L*t,nz=-dx/L*t;return prism([a,b,[b[0]+nx,b[1]+nz],[a[0]+nx,a[1]+nz]],-784,-766,'XY');};
        const zb=zf+15,mid=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];const pL=mid([1800,e1],R,.5),pR=mid(R,[2400,e2],.5);
        const cr=[bar([1800,zb],[2400,zb],15),bar([1800,e1],R,15),bar(R,[2400,e2],15),bar([2099,zb],[2099,R[1]-14],-8),bar([2099,zb],[pL[0]+6,pL[1]-14],-8),bar([2107,zb],[pR[0]-6,pR[1]-14],8)];
        Pt('M-21c','M-21 · cercha del hastial','madera',cr,{fn:'Cercha de madera del hastial oeste del altillo: tirante de 7,5 × 15 sobre el muro, pares bajo el techo, pendolón en la cumbrera y dos tornapuntas; los paños entre barras son de vidrio.',sec:'madera 7,5 × 15 (pares y tirante), 8 × 15 (pendolón y tornapuntas)'},{group:'Entrepiso',tags:['EP','M-21']});
        Pt('M-21v','M-21 · hastial vidriado','glass',[prism([[1800,zf],[2400,zf],[2400,e2],R,[1800,e1]],-775.6,-774.4,'XY')],{fn:'Vidrio del hastial oeste del altillo, entre las barras de la cercha.'},{group:'Entrepiso',tags:['EP','M-21'],opt:{noEdges:true}});}}
    else if(m.id==='M-06'&&p.dormers!=='cg'){g=wallGeos(m,top,(x,y)=>lin(ROOF.ridge,ROOF.front,y)-6);}
    else if(m.id==='M-26'){/* una sola pieza: contorno con escotaduras abajo (A-30, P-26) y arriba (P-34), huecos para lo demás; tope plano a +3,35 recortado por el techo */
      top=335;const [ax,ay]=m.a,[bx]=m.b,e=m.e,TOP=335,rz=x=>Math.min(TOP,wingZ(x)-4),xa=2103-(497-4-TOP)/(238/332),xb=2103+(497-4-TOP)/(238/332);
      const ax0=ax-(m._d0||0);const ops=M.ABERTURAS.filter(o=>o.muro===m.id).map(o=>({x0:ax0+o.d,x1:ax0+o.d+o.w,z0:o.s||0,z1:(o.s||0)+o.h})).sort((p,q)=>p.x0-q.x0);
      const bot=ops.filter(o=>o.z0<=0),upp=ops.filter(o=>o.z0>0&&o.z1>=TOP),mid=ops.filter(o=>o.z0>0&&o.z1<TOP);
      const pts=[[ax,0]];for(const o of bot)pts.push([o.x0,0],[o.x0,o.z1],[o.x1,o.z1],[o.x1,0]);pts.push([bx,0],[bx,rz(bx)]);
      const tops=[xa,xb,...upp.flatMap(o=>[o.x0,o.x1])].filter(x=>x>ax&&x<bx).sort((p,q)=>q-p);
      for(const x of tops){const u=upp.find(o=>o.x1===x),d=upp.find(o=>o.x0===x);if(u)pts.push([x,rz(x)],[x,u.z0]);else if(d)pts.push([x,d.z0],[x,rz(x)]);else pts.push([x,rz(x)]);}
      pts.push([ax,rz(ax)]);const sh=new THREE.Shape(pts.map(q=>new THREE.Vector2(q[0],q[1])));
      for(const o of mid)sh.holes.push(new THREE.Path([[o.x0,o.z0],[o.x0,o.z1],[o.x1,o.z1],[o.x1,o.z0]].map(q=>new THREE.Vector2(q[0],q[1]))));
      g=[geo.mapGeo(new THREE.ExtrudeGeometry(sh,{depth:e,bevelEnabled:false,curveSegments:1}),(u,v,w)=>[u,v,ay-e/2+w])];}
    else if(m.id==='M-20'||m.id==='M-22'){top=wingZ(m.a[0]);g=wallGeos(m,top,(x,y)=>wingZ(x)-4);}
    else if(m.id==='M-44'){/* sube hasta el techo del living, como el macizo del hogar */const zt=y=>255+(y+2)*(252/354)-6;top=zt(100);g=wallGeos(m,top,(x,y)=>zt(y));}
    else if(m.id==='M-10'){/* Maxi 21/11: el riel de arriba del tímpano a la misma altura que el riel alto del ventanal RA-1 (+2,22), no a +2,41.
      Maxi 22/11 («M-10 está mal, tiene que estar recortado o repartido con el marco, no es un vidrio único»): el vidrio del tímpano va en paños, con montantes de acero
      en las juntas de las 4 puertas de abajo (y 1,15 · 3,14 · 5,13 · 7,11 · 9,10) y en las puntas; el riel y el umbral pasan a ser marco de acero (M-10m) */
      const ol=[[8,242],[937,242],[937,246],[738,344],[352,507],[8,243]],MY=[8,115,313.75,512.5,711.25,910,937],mw=3;
      const clipY=(P,lo,hi)=>{let q=P;for(const [lim,sg] of [[lo,1],[hi,-1]]){const r=[];for(let j=0;j<q.length;j++){const p1=q[j],p2=q[(j+1)%q.length],d1=sg*(p1[0]-lim),d2=sg*(p2[0]-lim);if(d1>=0)r.push(p1);if((d1>=0)!==(d2>=0)){const k=d1/(d1-d2);r.push([p1[0]+(p2[0]-p1[0])*k,p1[1]+(p2[1]-p1[1])*k]);}}q=r;if(q.length<3)return null;}return q;};
      g=[];for(let i=0;i<MY.length-1;i++){const q=clipY(ol,MY[i]+mw,MY[i+1]-mw);if(q)g.push(prism(q,2520,2522,'ZY'));}
      const fr=[box(2511,2531,222,242,8,937),box(2511,2531,0,3,8,937)];for(const y of MY){const q=clipY(ol,Math.max(8,y-mw),Math.min(937,y+mw));if(q)fr.push(prism(q,2515,2527,'ZY'));}
      Pt('M-10m','M-10 · marco y montantes del tímpano','acero',fr,{fn:'Marco de acero del tímpano vidriado: riel de arriba (+2,22, a la altura de RA-1), umbral y montantes en las juntas de las puertas corredizas de abajo, hasta el techo.',sec:'acero, montantes de 6 × 12'},{group:'Aberturas',tags:['PB','aberturas']});}
    else if(m.id==='M-46'){/* Maxi 3/12: bajo el volado llega al cielorraso CIE-3; afuera del volado, a la altura del riel del retorno */g=[box(1328,1342,0,242.7,637.5,692.5),box(1328,1342,0,225,692.5,703.5)];}
    else if(m.id==='M-09'){/* sólo los rieles del retorno (Maxi: no es un muro): abajo a ras del piso y arriba sobre los paños */g=[box(1329,1342,0,1.5,703.5,918.5),box(1329,1342,222,225,703.5,918.5)];/* Maxi 3/12: de 6,385 a 7,035 es el muro M-46 */}
    else if(m.id==='M-35'){g=[box(XS,1323,388,472,-91,-77)];}
    else if(m.id==='M-43'){const lu4=M.TECHOS.find(t=>t.id==='LU-4'),DXH=lu4?Math.min(...lu4.poly.map(q=>q[0]))-(m.a[0]+1):0,x0=m.a[0]+DXH,HT=472,/* toda la corrediza (4 hojas, riel y relleno) cae donde empieza la lucarna LU-4 (Maxi) */u2=y=>468+(y+46)*(27/397),u3=y=>DORM_CU(p,x0,y)??(490-(y-352)*(140/332))/* Maxi 9/11: con el dormer corrido hasta la galería, el techo de este lado es el de sus cabios */,under=y=>y<352?u2(y):u3(y),hp=y=>Math.min(HT,under(y))-1;
      const corte=z=>{let y=352;while(y<800&&u3(y)>z)y+=.5;return y;}/* y donde el techo baja a la altura z */;
      const Y0=27,W=(Y43-27)/4/* arranca en la cara de M-42, no adentro (Maxi 15/10) */,yC=corte(HT);
      const quad=(xa,xb,a0,a1,z0f,z1f)=>box8([[xa,z0f(a0),a0],[xb,z0f(a0),a0],[xb,z0f(a1),a1],[xa,z0f(a1),a1],[xa,z1f(a0),a0],[xb,z1f(a0),a0],[xb,z1f(a1),a1],[xa,z1f(a1),a1]]);
      /* riel horizontal a +4,72 y relleno fijo entre el riel y el techo */
      const tr=[box(x0-25,x0+3,HT,HT+5,Y0,yC)],inf=[];const y86=-46+(HT+5-468)*(397/27),yB=corte(HT+5);
      inf.push(quad(x0-1.5,x0+1.5,y86,352,()=>HT+5,y=>under(y)),quad(x0-1.5,x0+1.5,352,yB,()=>HT+5,y=>under(y)));
      Pt(m.id,`${m.id} · ${m.nombre}`,'madera',[...tr,...inf],{...base(m),sec:'riel horizontal a +4,72 y relleno fijo hasta el techo',med:`4 hojas H-1…H-4 · ancho ${f1(W/100)} m c/u`},{...ex(m),tags:[m.nivel,'muros'],group:'Entrepiso'});
            /* Estética de las hojas (variantes, Maxi 13/10): lisa, japonesa (shoji), tubo cuadrado con vidrio esmerilado, listones verticales */
      const EST=p.m43Est||'lisa',ZOC=6,z0=H_EP+1+ZOC;/* las hojas arrancan sobre un zócalo de aluminio de 6 que lleva ruedas, poleas y cable (Maxi 14/10) */
      const Q=(xa,xb,a0,a1,zb,zt)=>{const c=[a0,...(a0<yC&&a1>yC?[yC]:[]),a1],r=[];for(let k=0;k<c.length-1;k++)r.push(quad(xa,xb,c[k],c[k+1],zb,zt));return r;};
      const spans=(ya,yb,zh)=>{/* tramos de y donde la hoja llega por encima de zh */const r=[];let st=null;for(let y=ya;y<=yb+.01;y+=2){const ok=hp(Math.min(y,yb))>=zh;if(ok&&st==null)st=y;if((!ok||y>=yb)&&st!=null){r.push([st,Math.min(y,yb)]);st=null;}}if(st!=null)r.push([st,yb]);return r.filter(q=>q[1]-q[0]>3);};
      const hRail=(xa,xb,ya,yb,zh,t)=>spans(ya,yb,zh+t).flatMap(([a,b])=>Q(xa,xb,a,b,()=>zh,()=>zh+t));
      const vBar=(xa,xb,y1,y2,zb)=>Q(xa,xb,y1,y2,()=>zb,hp);
      const leafGeo=(xa,xb,ya,yb)=>{const xm=(xa+xb)/2,fr=[],fi=[];
        if(EST==='shoji'){const f=4.5,kh=16;/* bastidor, zócalo de madera (koshi-ita), kumiko cada ~25 × 30 y papel washi */
          fr.push(...vBar(xa,xb,ya,ya+f,z0),...vBar(xa,xb,yb-f,yb,z0),...Q(xa,xb,ya+f,yb-f,()=>z0,()=>z0+kh),...Q(xa,xb,ya+f,yb-f,y=>hp(y)-f,hp));
          const nv=Math.max(2,Math.round((yb-ya-2*f)/25));for(let k=1;k<nv;k++){const y=ya+f+(yb-ya-2*f)*k/nv;fr.push(...Q(xm-.8,xm+.8,y-.7,y+.7,()=>z0+kh,y2=>hp(y2)-f));}
          for(let zh=z0+kh+30;zh<z0+400;zh+=30)fr.push(...hRail(xm-.8,xm+.8,ya+f,yb-f,zh,1.4).filter(()=>true));
          fi.push(...Q(xm-.15,xm+.15,ya+f,yb-f,()=>z0+kh,y=>hp(y)-f));return {fr,fi,cat:'washi',op:.72,frCat:'madera',sec:'shoji: bastidor de madera 4,5, kumiko de 1,4 cada ~25 × 30, papel washi; zócalo de madera de 16'};}
        if(EST==='tubo'){const f=4;/* tubo de 4 × 4 negro, dos travesaños, vidrio esmerilado */
          fr.push(...vBar(xa,xb,ya,ya+f,z0),...vBar(xa,xb,yb-f,yb,z0),...Q(xa,xb,ya+f,yb-f,()=>z0,()=>z0+f),...Q(xa,xb,ya+f,yb-f,y=>hp(y)-f,hp));
          for(const zh of [z0+70,z0+140])fr.push(...hRail(xa,xb,ya+f,yb-f,zh,f));
          fi.push(...Q(xm-.3,xm+.3,ya+f,yb-f,()=>z0+f,y=>hp(y)-f));return {fr,fi,cat:'esmerilado',op:.6,frCat:'acero',sec:'tubo cuadrado de 40 × 40 negro, vidrio esmerilado de 5 mm'};}
        if(EST==='listones'){const r=6,sw=4,gp=3;/* listones verticales de 4 con luz de 3 entre travesaños de 6: se ve a través */
          fr.push(...Q(xa,xb,ya,yb,()=>z0,()=>z0+r),...Q(xa,xb,ya,yb,y=>hp(y)-r,hp));
          for(let y=ya;y+sw<=yb+.01;y+=sw+gp)fr.push(...Q(xa,xb,y,y+sw,()=>z0+r,y2=>hp(y2)-r));return {fr,fi,cat:'madera',op:1,frCat:'madera',sec:'listones verticales de 4 con luz de 3, travesaños de 6'};}
        /* lisa: placa doble hueca (torsion box): dos caras de fenólico de 6 sobre bastidor y nido de abeja de 38 = 5 cm; ~11 kg/m², no se tuerce como una placa maciza de 3 */
        fr.push(...Q(xa,xb,ya,yb,()=>z0,hp));const tir=n=>[];return {fr,fi,cat:'madera',op:1,frCat:'madera',sec:'placa doble hueca de 5 cm: caras de fenólico de 6 mm sobre bastidor perimetral y nido de abeja de 38 (~11 kg/m², ~35 kg por hoja)'};};
      for(let n=1;n<=4;n++){const ya=Y0+(4-n)*W-(n<4?4:0),yb=Y0+(5-n)*W,xa=x0-22+(4-n)*6,xb=xa+5,o=HOJAS['H-'+n]||0;const L=leafGeo(xa,xb,ya,yb);
        L.fr.forEach(q=>q.translate(0,0,o));L.fi.forEach(q=>q.translate(0,0,o));
        Pt('H-'+n,`H-${n} · Hoja ${n} de M-43${n===4?' (fija)':''}`,L.frCat,L.fr,{fn:n===4?'Hoja fija, contra la galería; las otras tres se apilan sobre ella.':`Hoja corrediza ${n}: arrastrala hacia la galería para abrir; las tres corredizas se mueven juntas (corrida ${f1(-o/100)} m).`,sec:L.sec,med:`${f1(W/100)} m de ancho · ${n<=2?'tope siguiendo el techo hasta +4,72':'tope horizontal +4,72'}`},{group:'Entrepiso',tags:['EP','M-43']});
        if(L.fi.length)Pt('H-'+n+'v',`H-${n} · ${L.cat==='washi'?'papel washi':'vidrio esmerilado'}`,L.cat,L.fi,{fn:'Relleno translúcido de la hoja.'},{group:'Entrepiso',tags:['EP','M-43'],opt:{op:L.op,noEdges:true}});}
      /* Herrajes (Maxi 13/10, rehecho 14/10 «de vanguardia, sutil y con detalle»): telescópica sincronizada que rueda abajo.
         - Abajo: un riel de acero inoxidable embutido al ras por hoja (se ve sólo una ranura de 1,2). Cada hoja apoya en dos carros
           con ruedas de poliamida dentro de su zócalo: un perfil de aluminio anodizado bronce de 6 de alto, del espesor de la hoja.
         - Sincronismo: en el zócalo de H-3 y de H-2 hay dos poleas de acero pulido Ø5 con rulemán; un cable de acero de 2 mm forrado
           va de la hoja de atrás a la de adelante pasando por ellas (H-3: de H-4 a H-2; H-2: de H-3 a H-1). Cada hoja corre lo mismo
           respecto de la de atrás: H-3 1×, H-2 2×, H-1 3×. El zócalo tiene una ventana de 2,5 a lo largo en las dos caras:
           se ven pasar las poleas y el cable (el único gesto visible del mecanismo).
         - Arriba: perfil U de aluminio embutido en el cabezal, con rodillos guía en el canto de la hoja (sin peso).
         - Amortiguadores de cierre suave en los dos extremos de cada riel y tope de goma; el tirador de H-1 es un canal vertical fresado en el canto. */
      {const rl=[],gd=[],pl=[],cb=[],zc=[],am=[];const T5=5,xp=n=>x0-22+(4-n)*6+T5/2,yS=Y0-2,off=n=>n===4?0:(HOJAS['H-'+n]||0),ya=n=>Y0+(4-n)*W-(n<4?4:0)+off(n),yb=n=>Y0+(5-n)*W+off(n);
        const zb=H_EP+1,zM=zb+3.4;/* altura del eje de poleas, en la ventana del zócalo */
        for(const n of [1,2,3]){rl.push(box(xp(n)-.6,xp(n)+.6,H_EP-1.5,H_EP+.05,yS,Y43));gd.push(box(xp(n)-1,xp(n)+1,HT-.6,HT,Y0,yC));
          for(const y of [Y0+4,621])am.push(rod([xp(n),H_EP+1.6,y-3],[xp(n),H_EP+1.6,y+3],.9,10));}
        /* zócalos: base + dos labios por cara, con ventana entre zb+2 y zb+4,5 */
        for(let n=1;n<=4;n++){const xa=xp(n)-T5/2,xb=xp(n)+T5/2,y0=ya(n),y1=yb(n);
          zc.push(box(xa,xb,zb,zb+1.2,y0,y1),box(xa,xb,zb+4.8,zb+ZOC,y0,y1));for(const [u0,u1] of [[xa,xa+.3],[xb-.3,xb]])zc.push(box(u0,u1,zb+1.2,zb+2,y0,y1),box(u0,u1,zb+4.4,zb+4.8,y0,y1));
          for(const y of [y0+3,y1-3])zc.push(box(xa+.3,xb-.3,zb+1.2,zb+4.8,y-1.5,y+1.5));}
        for(const n of [3,2]){for(const y of [ya(n)+8,yb(n)-8]){pl.push(rod([xp(n)-1.2,zM,y],[xp(n)+1.2,zM,y],2.5,24),rod([xp(n)-1.6,zM,y],[xp(n)+1.6,zM,y],.6,10));}
          const a=n===3?4:3,b=n===3?2:1,r=1.15;
          cb.push(rod([xp(n),zM+r,yb(a)-8],[xp(n),zM+r,ya(n)+8],.1,5),rod([xp(n),zM-r,ya(n)+8],[xp(n),zM-r,ya(b)+8],.1,5),
                  rod([xp(n),zM-r,ya(a)+8],[xp(n),zM-r,yb(n)-8],.1,5),rod([xp(n),zM+r,yb(n)-8],[xp(n),zM+r,yb(b)-8],.1,5));}
        /* tirador de H-1: canal fresado en el canto de cierre */
        const xa1=xp(1)-T5/2,yb1=yb(1);zc.push(box(xa1+1.4,xa1+3.6,zb+90,zb+150,yb1-.3,yb1+.01));
        Pt('M-43r','M-43 · rieles, guías y amortiguadores','acero',[...rl,...gd,...am],{fn:'Riel de inoxidable embutido al ras del piso por hoja (sólo se ve la ranura de 1,2), perfil U embutido en el cabezal como guía de arriba, y amortiguadores de cierre suave en los dos extremos de cada riel.',sec:'riel inoxidable embutido · guía U de aluminio · amortiguadores de cierre suave'},{group:'Entrepiso',tags:['EP','M-43']});
        Pt('M-43z','M-43 · zócalos de las hojas','chapa',zc,{fn:'Zócalo de aluminio anodizado bronce de 6 × 5 en cada hoja: guarda los carros, las poleas y el cable; una ventana de 2,5 a lo largo deja ver el mecanismo. En H-1, el tirador fresado en el canto.',sec:'aluminio anodizado bronce'},{group:'Entrepiso',tags:['EP','M-43']});
        Pt('M-43p','M-43 · poleas y cable','acero',[...pl,...cb],{fn:'Sincronismo telescópico: dos poleas Ø5 de acero pulido con rulemán en los zócalos de H-3 y H-2, y cable de 2 mm forrado atado a la hoja de atrás y a la de adelante. Se ven por la ventana del zócalo.',sec:'poleas Ø5 pulidas · cable Ø2 mm'},{group:'Entrepiso',tags:['EP','M-43']});}
      top=HT;continue;}
    else if(m.nivel==='EP'){const rt=(x,y)=>Math.min(DORM_CU(p,x,y)??roofZ(y,x),m.top??999)-H_EP;const vert=Math.abs(m.b[1]-m.a[1])>Math.abs(m.b[0]-m.a[0]);const ry=ROOF.ridge[0];
      const hasOp=M.ABERTURAS.some(a=>a.muro===m.id);let parts=[m];
      if(vert&&!hasOp&&Math.min(m.a[1],m.b[1])<ry&&Math.max(m.a[1],m.b[1])>ry)parts=[{...m,b:[m.a[0]+(m.b[0]-m.a[0])*(ry-m.a[1])/(m.b[1]-m.a[1]),ry]},{...m,a:[m.a[0]+(m.b[0]-m.a[0])*(ry-m.a[1])/(m.b[1]-m.a[1]),ry]}];
      g=parts.flatMap(q=>wallGeos(q,300,rt)).map(q=>q.translate(0,H_EP,0));top=H_EP+rt((m.a[0]+m.b[0])/2,(m.a[1]+m.b[1])/2);}
    else g=wallGeos(m,top);
    const cat=m.tipo==='vidrio'?'glass':m.tipo==='ladrillo'?'muro':'tabique';
    Pt(m.id,`${m.id} · ${m.nombre}`,cat,g,{...base(m),sec:`${m.tipo} · ${m.e} cm${m.carga?' · portante':''}`,med:`largo ${f1(Math.hypot(m.b[0]-m.a[0],m.b[1]-m.a[1])/100)} m · alto ${f1((m.id==='M-04'?507:top)/100)} m`},{...ex(m),tags:[m.nivel,'muros']});}
  /* aberturas: vidrio en ventanas y puertas balcón, hoja de madera en puertas */
  for(const a of M.ABERTURAS){const m=M.MUROS.find(w=>w.id===a.muro);if(!m||(m.nivel==='EP'&&!p.ep))continue;
    if(a.techo&&m.id==='M-04'){/* vano que copia la línea del techo a a.techo cm (V-04); con el dormer corrido, la de sus cabios */const y0=m.a[1]+a.d,y1=y0+a.w,z0=a.s||0,tz=y=>(DORM_CU(p,XS+17,y)??roofZ(y,0))-a.techo,X0=XS,X1=XS+35,f=5;
      const slab=(ya,yb,za,zb,xa,xb,t)=>box8([[xa,za,ya],[xb,za,ya],[xb,zb,yb],[xa,zb,yb],[xa,za+t,ya],[xb,za+t,ya],[xb,zb+t,yb],[xa,zb+t,yb]]);
      const fr=[box(X0,X1,z0,tz(y0),y0,y0+f),box(X0,X1,z0,tz(y1),y1-f,y1),box(X0,X1,z0,z0+f,y0,y1),slab(y0,y1,tz(y0)-f,tz(y1)-f,X0,X1,f),box(X0,X1,232+dEP,267+dEP,y0,y1)];/* travesaño grueso a la altura del entrepiso (Maxi) */
      Pt(a.id+'m',`${a.id} · marco de roble`,'roble',fr,{fn:'Marco de madera color roble en todo el contorno del vano.',sec:'roble 5 cm'},{group:'Aberturas',tags:[m.nivel,'aberturas']});
      Pt(a.id,`${a.id} · ${a.nombre}`,'glass',[box8([[XS+16,z0+f,y0+f],[XS+18,z0+f,y0+f],[XS+18,z0+f,y1-f],[XS+16,z0+f,y1-f],[XS+16,tz(y0+f)-f,y0+f],[XS+18,tz(y0+f)-f,y0+f],[XS+18,tz(y1-f)-f,y1-f],[XS+16,tz(y1-f)-f,y1-f]])],{...base(a),sec:a.tipo,med:`${f1(a.w/100)} m de ancho · de +${f1(z0/100)} hasta ${f1(a.techo/100)} bajo el techo`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:true}});continue;}const [ax,ay]=m.a,[bx,by]=m.b;const horiz=Math.abs(bx-ax)>=Math.abs(by-ay);
    const zoff=m.nivel==='EP'?H_EP:0;const s0=a.s||0;const amx=horiz?ax+a.d+a.w/2:ax,amy=horiz?ay:ay+a.d+a.w/2;const s1=Math.min(s0+a.h,m.nivel==='EP'?Math.min(roofZ(amy,amx),m.top??999)-H_EP:(m.top??WALL_TOP[m.id]??H_EP));const th=a.tipo==='ventana'?2:4;const t0=-th/2,t1=th/2;
    const pane=(d0,d1,z0,z1)=>horiz?box(ax+d0,ax+d1,z0,z1,ay+t0,ay+t1):box(ax+t0,ax+t1,z0,z1,ay+d0,ay+d1);
    /* Maxi 8/12: con a.retiro el marco no forra todo el espesor del muro: va de 15 de fondo, a a.retiro de la cara de afuera */const _o=a.afuera||1,_fa=a.retiro?ay+_o*(m.e/2-a.retiro):0,FY0=a.retiro?Math.min(_fa,_fa-_o*15):ay-(m.e/2+1),FY1=a.retiro?Math.max(_fa,_fa-_o*15):ay+(m.e/2+1);
    const frame=(d0,d1,z0,z1,w)=>horiz?[box(ax+d0,ax+d0+w,z0,z1,FY0,FY1),box(ax+d1-w,ax+d1,z0,z1,FY0,FY1),box(ax+d0,ax+d1,z1-w,z1,FY0,FY1)]:[box(ax-(m.e/2+1),ax+(m.e/2+1),z0,z1,ay+d0,ay+d0+w),box(ax-(m.e/2+1),ax+(m.e/2+1),z0,z1,ay+d1-w,ay+d1),box(ax-(m.e/2+1),ax+(m.e/2+1),z1-w,z1,ay+d0,ay+d1)];
    if(a.id==='P-34'||a.id==='A-32')continue;/* A-32 (Maxi 9/11): boca abierta bajo el hastial, sin marco; M-20 sigue de largo */
    if(a.id==='P-03'&&horiz){/* Puerta al patio (Maxi, 13/10): una sola hoja pivotante, eje vertical a 1/3 del ancho; siete estéticas a elegir */
      Pt(a.id+'m',`${a.id} · marco`,'roble',frame(a.d,a.d+a.w,s0,s1,5),{fn:'Marco del vano.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
      const X0=ax+a.d+5.5,X1=ax+a.d+a.w-5.5,Z0=1,Z1=s1-5.5,Wd=X1-X0,Hd=Z1-Z0,yc=ay,T=5,xp=X0+Wd/3,EST=p.p03Est||'tablas';
      const angD=Math.max(-90,Math.min(90,LUZ[a.id]||0)),MR=new THREE.Matrix4().makeTranslation(xp,0,yc).multiply(new THREE.Matrix4().makeRotationY(angD*Math.PI/180)).multiply(new THREE.Matrix4().makeTranslation(-xp,0,-yc));
      const B=(x0,x1,z0,z1,t0=-T/2,t1=T/2)=>box(x0,x1,z0,z1,yc+t0,yc+t1).applyMatrix4(MR);
      const fr=[],fi=[];let cat='madera',fcat='glass',fop=.28,sec='';
      const marco=(f)=>{fr.push(B(X0,X0+f,Z0,Z1),B(X1-f,X1,Z0,Z1),B(X0+f,X1-f,Z0,Z0+f),B(X0+f,X1-f,Z1-f,Z1));};
      if(EST==='tablas'){const bw=12,gp=.6;for(let x=X0;x<X1-.1;x+=bw)fr.push(B(x,Math.min(X1,x+bw-gp),Z0,Z1));for(const zb of [Z0+25,Z1-25])fr.push(B(X0+8,X1-8,zb-6,zb+6,T/2,T/2+2.5),B(X0+8,X1-8,zb-6,zb+6,-T/2-2.5,-T/2));sec='tablas verticales de 12 machihembradas, dos travesaños de 12 por cara';}
      else if(EST==='hierro'){cat='acero';marco(5);fi.push(B(X0+5,X1-5,Z0+5,Z1-5,-.4,.4));sec='bastidor de tubo 50 × 50 negro, vidrio entero de 8 mm';}
      else if(EST==='maderaEje'){/* como la de hierro, pero todo madera y vidrio, con un parante más justo en el eje del pivote (Maxi 19/10, «p3h») */const f=8,pw=4;marco(f);fr.push(B(xp-pw,xp+pw,Z0+f,Z1-f));fi.push(B(X0+f,xp-pw,Z0+f,Z1-f,-.4,.4),B(xp+pw,X1-f,Z0+f,Z1-f,-.4,.4));sec='bastidor de madera 8 × 5 con un parante de 8 en el eje del pivote; dos vidrios de 8 mm';}
      else if(EST==='kumiko'){marco(6);const st=15;for(let x=X0+6+st;x<X1-6-1;x+=st)fr.push(B(x-.7,x+.7,Z0+6,Z1-6,-1,1));for(let z=Z0+6+st;z<Z1-6-1;z+=st)fr.push(B(X0+6,X1-6,z-.7,z+.7,-1,1));fi.push(B(X0+6,X1-6,Z0+6,Z1-6,-.15,.15));fcat='washi';fop=.72;sec='bastidor de 6, kumiko cuadrado cada 15, papel washi';}
      else if(EST==='chapa'){cat='col';const f=8,sl=3,bd=9;fr.push(B(X0,X0+f,Z0,Z1),B(X1-f,X1,Z0,Z1),B(X0+f,X1-f,Z0,Z0+30),B(X0+f,X1-f,Z1-20,Z1));for(let z=Z0+30;z<Z1-20-bd;z+=bd+sl)fr.push(B(X0+f,X1-f,z,z+bd));sec='chapa plegada color óxido con tajos horizontales de 3 cada 12';}
      else if(EST==='ojo'){const r=22,cx=(X0+X1)/2,cz=Z0+Hd*.62,dz=3;for(let z=Z0;z<Z1-.1;z+=dz){const z1=Math.min(Z1,z+dz),zm=(z+z1)/2,h=Math.abs(zm-cz)<r?Math.sqrt(r*r-(zm-cz)**2):0;if(h>0){fr.push(B(X0,cx-h,z,z1),B(cx+h,X1,z,z1));}else fr.push(B(X0,X1,z,z1));}
        fi.push(new THREE.CylinderGeometry(r,r,1,40).rotateX(Math.PI/2).translate(cx,cz,yc).applyMatrix4(MR));fr.push(...[0,1].map(k=>new THREE.TorusGeometry(r+1.5,1.5,8,40).translate(cx,cz,yc+(k?T/2:-T/2)).applyMatrix4(MR)));sec='hoja maciza con ojo de buey de Ø44, aro de bronce';}
      else if(EST==='listonH'){marco(6);const lh=6,gp=3;for(let z=Z0+6;z+lh<=Z1-6;z+=lh+gp)fr.push(B(X0+6,X1-6,z,z+lh,-1.5,1.5));sec='bastidor de 6 y listones horizontales de 6 con luz de 3';}
      const hk=[];for(const sgn of [-1,1])hk.push(rod([X1-12,Z0+80,yc+sgn*(T/2+5)],[X1-12,Z0+140,yc+sgn*(T/2+5)],1.2,10).applyMatrix4(MR),rod([X1-12,Z0+85,yc+sgn*T/2],[X1-12,Z0+85,yc+sgn*(T/2+5)],.8,8).applyMatrix4(MR),rod([X1-12,Z0+135,yc+sgn*T/2],[X1-12,Z0+135,yc+sgn*(T/2+5)],.8,8).applyMatrix4(MR));
      hk.push(rod([xp,Z1,yc],[xp,Z1+5,yc],1,10),rod([xp,0,yc],[xp,Z0,yc],1,10));
      const nm={tablas:'tablas verticales',hierro:'hierro y vidrio',maderaEje:'madera y vidrio, parante en el eje',kumiko:'kumiko japonés',chapa:'chapa con tajos',ojo:'ojo de buey',listonH:'listones horizontales'}[EST];
      Pt(a.id+'h',`${a.id} · hoja pivotante (${nm})`,cat,fr,{...base(a),fn:'Puerta al patio de una sola hoja pivotante: el eje vertical está a 1/3 del ancho. Arrastrala a los costados para girarla.',sec,med:`${f1(Wd/100)} × ${f1(Hd/100)} m · eje a ${f1((xp-X0)/100)} m del borde`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
      if(fi.length)Pt(a.id+'v',`${a.id} · ${fcat==='washi'?'papel washi':'vidrio'}`,fcat,fi,{fn:'Relleno de la hoja.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id],opt:{op:fop,noEdges:true}});
      Pt(a.id+'k',`${a.id} · tiradores y pivotes`,'acero',hk,{fn:'Tiradores de barra de los dos lados y pivotes arriba y abajo.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
      HINGE[a.id]={axisY:true,x:xp,y:yc,s:1,min:-90,max:90,parts:[a.id+'h',a.id+'v',a.id+'k'],ang:angD};continue;}
    if(horiz&&(a.id==='P-05'||a.id==='P-06')&&p.ventJ==='corr'){/* Maxi 3/12: versión corrediza de las puertas balcón de los dormitorios de abajo, igual a las corredizas de arriba:
        marco de eucalipto 2″ × 5″ de canto (38 × 114) al ras de la cara de afuera del muro, esquinas a rebajo simple; dos hojas de 2″ × 4″ acostado (89 a la vista, 38 de fondo) que se solapan 5 cm; guías de eucalipto */
      const PF=a.id.replace('-',''),VQ=3.8,VR=1.9,S=8.9,E=3.8,mmV=v=>Math.round(v*10).toLocaleString('es-AR'),out=a.afuera||1,yo=ay+out*(m.e/2-(a.retiro||0)),mr0=out>0?yo-11.4:yo,mr1=out>0?yo:yo+11.4;
      const xw0=ax+a.d,xw1=xw0+a.w,zw0=s0+zoff,zw1=s1+zoff,TT={group:'Aberturas',tags:[m.nivel,'aberturas',a.id]};
      const P=(c,nm,mat,g,info)=>Pt(`${PF}-${c}`,`${PF}-${c} · ${nm} (${a.id})`,mat,g,info,TT);
      const mf=`Marco de la corrediza de ${a.id}. Eucalipto 2″ × 5″ cepillado (38 × 114), de canto, ${a.retiro?`a ${a.retiro} cm de la cara de afuera del muro (Maxi 8/12, fotos)`:'al ras de la cara de afuera del muro'}.`;
      P('CAB','cabezal','euc',[box(xw0,xw1,zw1-VR,zw1,mr0,mr1),box(xw0+VQ,xw1-VQ,zw1-VQ,zw1-VR,mr0,mr1)],{fn:`${mf} Largo ${mmV(xw1-xw0)} mm, pasante, rebaje de 19 × 38 en las dos puntas por abajo.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(xw1-xw0)} mm`});
      P('UMB','umbral','euc',[box(xw0,xw1,zw0,zw0+VR,mr0,mr1),box(xw0+VQ,xw1-VQ,zw0+VR,zw0+VQ,mr0,mr1)],{fn:`${mf} Largo ${mmV(xw1-xw0)} mm, pasante, rebaje de 19 × 38 en las dos puntas por arriba; con pendiente hacia afuera.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(xw1-xw0)} mm`});
      P('PI','parante izquierdo','euc',[box(xw1-VQ,xw1,zw0+VR,zw1-VR,mr0,mr1)],{fn:`${mf} Largo ${mmV(zw1-zw0-2*VR)} mm, corte recto.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(zw1-zw0-2*VR)} mm`});
      P('PD','parante derecho','euc',[box(xw0,xw0+VQ,zw0+VR,zw1-VR,mr0,mr1)],{fn:`${mf} Largo ${mmV(zw1-zw0-2*VR)} mm, corte recto.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(zw1-zw0-2*VR)} mm`});
      const a0=xw0+VQ,a1=xw1-VQ,b0=zw0+VQ,b1=zw1-VQ,mid=(mr0+mr1)/2,hw=(a1-a0)/2+2.5,trav=hw-8,sb0=b0+1.5,sb1=b1-1.5,Hh=sb1-sb0,yA=out>0?mr1:mr0,yB=out>0?mr0:mr1;
      P('GU','guías de la corrediza','euc',[box(a0,a1,b0,b0+1.5,mid-.9,mid+.9),box(a0,a1,b1-1.5,b1,mid-.9,mid+.9),box(a0,a1,b0,b0+1.5,mr1-1,mr1),box(a0,a1,b1-1.5,b1,mr1-1,mr1),box(a0,a1,b0,b0+1.5,mr0,mr0+1),box(a0,a1,b1-1.5,b1,mr0,mr0+1)],{fn:`Guías de eucalipto en el umbral y el cabezal (una al medio de 18 × 15 y topes de 10 × 15 a cada lado), ${mmV(a1-a0)} mm, 6 piezas.`,sec:'eucalipto 18 × 15 y 10 × 15'});
      for(const [c,nom,x0,y0,y1,dir] of [['HE','hoja de afuera',a0,out>0?mr1-1-E-.2:mr0+1.2,out>0?mr1-1.2:mr0+1.2+E,1],['HI','hoja de adentro',a1-hw,out>0?mr0+1.2:mr1-1.2-E,out>0?mr0+1.2+E:mr1-1.2,-1]]){
        const id=`${PF}-${c}`,off=dir*(Math.max(0,Math.min(100,LUZ[id]||0))/100)*trav,X=x0+off,x1=X+hw,pz=[];
        const piezas=[['TA','travesaño de arriba',[box(X,x1,sb1-S,sb1,y0,y1)],hw,'Pasante; rebaje de 19 × 89 en las dos puntas'],['TB','travesaño de abajo',[box(X,x1,sb0,sb0+S,y0,y1)],hw,'Pasante; rebaje de 19 × 89 en las dos puntas; 2 ruedas regulables abajo'],
          ['MI','montante izquierdo',[box(x1-S,x1,sb0+S,sb1-S,y0,y1)],Hh-2*S,'Corte recto, entre los travesaños; 2 tornillos 6 × 140 por punta desde el canto del travesaño (pasan sus 89 y entran 50 en el montante), con cola PU D4'],['MD','montante derecho',[box(X,X+S,sb0+S,sb1-S,y0,y1)],Hh-2*S,'Corte recto, entre los travesaños; 2 tornillos 6 × 140 por punta desde el canto del travesaño (pasan sus 89 y entran 50 en el montante), con cola PU D4']];
        for(const [q,nm,g,Lq,op] of piezas){const pid=`${id}-${q}`;HPART[pid]=id;pz.push(pid);Pt(pid,`${pid} · ${nm}, ${nom} (${a.id})`,'euc',g,{fn:`Corrediza de ${a.id}: ${nom} de ${mmV(hw)} × ${mmV(Hh)} mm. Eucalipto 2″ × 4″ cepillado acostado (89 a la vista, 38 de fondo). Largo ${mmV(Lq)} mm. ${op}. Arrastrala para abrirla.`,sec:'eucalipto 2″ × 4″ acostado (89 × 38)',med:`${mmV(Lq)} mm`},TT);}
        HPART[id+'v']=id;pz.push(id+'v');Pt(id+'v',`${id} · vidrio de la ${nom} (${a.id})`,'glass',[box(X+S-1,x1-S+1,sb0+S-1,sb1-S+1,(y0+y1)/2-.32,(y0+y1)/2+.32)],{fn:`Laminado 3+3 de ${mmV(hw-2*S+2)} × ${mmV(Hh-2*S+2)} mm (va hasta el piso: obligatorio), en galce de 10 con contravidrio del lado de adentro.`},{...TT,opt:{noEdges:true}});
        HINGE[id]={vec:v=>new THREE.Vector3(dir*v/100*trav,0,0),max:100,parts:pz,ang:Math.max(0,Math.min(100,LUZ[id]||0)),horizDrag:-dir};}
      continue;}
    if(horiz&&(a.id==='P-05'||a.id==='P-06')&&p.ventJ==='basc'){/* Maxi 6/12: basculante de una hoja, con el mecanismo de su croquis (portón basculante):
        a cada lado, un perfil U de hierro en la jamba; la hoja lleva una rueda que corre dentro del U, a X/2 + 10 desde su borde de arriba (X = alto de la hoja),
        y un brazo articulado de X/4 + 10 entre agujeros, del pivote fijo en la punta de arriba de la jamba a la hoja, a X/4 + 10 desde arriba.
        Al abrir, la rueda sube por el U, el borde de arriba entra (nunca más alto que cerrada) y el de abajo sale y sube; abierta queda horizontal.
        Un resorte por lado, dentro del U, tira de la rueda hacia arriba y equilibra la hoja. Marco de eucalipto 2″ × 5″ como la corrediza; hoja de eucalipto 2″ × 4″ acostado con laminado 3+3. */
      const PF=a.id.replace('-',''),VQ=3.8,VR=1.9,S=8.9,E=3.8,mmV=v=>Math.round(v*10).toLocaleString('es-AR'),cmV=v=>(Math.round(v)/100).toFixed(2).replace('.',','),out=a.afuera||1,yo=ay+out*(m.e/2-(a.retiro||0)),mr0=out>0?yo-11.4:yo,mr1=out>0?yo:yo+11.4;
      const xw0=ax+a.d,xw1=xw0+a.w,zw0=s0+zoff,zw1=s1+zoff,TT={group:'Aberturas',tags:[m.nivel,'aberturas',a.id]};
      const P=(c,nm,mat,g,info)=>Pt(`${PF}-${c}`,`${PF}-${c} · ${nm} (${a.id})`,mat,g,info,TT);
      const mf=`Marco de la basculante de ${a.id}. Eucalipto 2″ × 5″ cepillado (38 × 114), de canto, ${a.retiro?`a ${a.retiro} cm de la cara de afuera del muro (Maxi 8/12, fotos)`:'al ras de la cara de afuera del muro'}.`;
      P('CAB','cabezal','euc',[box(xw0,xw1,zw1-VQ,zw1,mr0,mr1)],{fn:`${mf} Largo ${mmV(xw1-xw0)} mm, pasante.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(xw1-xw0)} mm`});
      P('UMB','umbral','euc',[box(xw0,xw1,zw0,zw0+VR,mr0,mr1)],{fn:`${mf} Umbral de 19 de alto, pasante, ${mmV(xw1-xw0)} mm, con pendiente hacia afuera.`,sec:'eucalipto 1″ × 5″ (19 × 114)',med:`${mmV(xw1-xw0)} mm`});
      P('PI','parante izquierdo','euc',[box(xw1-VQ,xw1,zw0+VR,zw1-VQ,mr0,mr1)],{fn:`${mf} Largo ${mmV(zw1-zw0-VQ-VR)} mm.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(zw1-zw0-VQ-VR)} mm`});
      P('PD','parante derecho','euc',[box(xw0,xw0+VQ,zw0+VR,zw1-VQ,mr0,mr1)],{fn:`${mf} Largo ${mmV(zw1-zw0-VQ-VR)} mm.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(zw1-zw0-VQ-VR)} mm`});
      const UW=2.5,UD=5,GA=1.5,yL=(mr0+mr1)/2,j0=xw0+VQ,j1=xw1-VQ,L0=j0+UW+GA,L1=j1-UW-GA,Bz=zw0+VR+.5,Tz=zw1-VQ-.5,X=Tz-Bz,r=X/2+10,aB=X/4+10,Hp=Tz,zr0=Tz-r;
      /* rueda: sube por el U; ángulo de la hoja th (0 cerrada, 90° abierta) */
      const zr=th=>{const d=r-aB,ay2=d*Math.sin(th);return Hp-d*Math.cos(th)-Math.sqrt(aB*aB-ay2*ay2);};
      const TH=v=>Math.max(0,Math.min(90,v))*Math.PI/180;
      const FH=v=>{const th=TH(v);return new THREE.Matrix4().makeTranslation(0,zr(th),yL).multiply(new THREE.Matrix4().makeRotationX(-out*th)).multiply(new THREE.Matrix4().makeTranslation(0,-zr0,-yL));};
      const FB=v=>{const th=TH(v),d=r-aB,Ah=zr(th)+d*Math.cos(th),phi=Math.atan2(out*d*Math.sin(th),Hp-Ah);return new THREE.Matrix4().makeTranslation(0,Hp,yL).multiply(new THREE.Matrix4().makeRotationX(phi)).multiply(new THREE.Matrix4().makeTranslation(0,-Hp,-yL));};
      const AN=Hp-6,FR=v=>new THREE.Matrix4().makeTranslation(0,AN,yL).multiply(new THREE.Matrix4().makeScale(1,(AN-zr(TH(v)))/(AN-zr0),1)).multiply(new THREE.Matrix4().makeTranslation(0,-AN,-yL));
      const id=`${PF}-BA`,ang=Math.max(0,Math.min(90,LUZ[id]||0)),pz=[],pzB=[],pzR=[],at=(gs,F)=>{const M0=F(ang);gs.forEach(g=>g.applyMatrix4(M0));return gs;};
      /* perfiles U (fijos) */
      P('U','perfiles U de las jambas','acero',[box(j0,j0+UW,Bz-.5,Tz,yL-UD/2,yL-UD/2+.4),box(j0,j0+UW,Bz-.5,Tz,yL+UD/2-.4,yL+UD/2),box(j0,j0+.4,Bz-.5,Tz,yL-UD/2,yL+UD/2),box(j1-UW,j1,Bz-.5,Tz,yL-UD/2,yL-UD/2+.4),box(j1-UW,j1,Bz-.5,Tz,yL+UD/2-.4,yL+UD/2),box(j1-.4,j1,Bz-.5,Tz,yL-UD/2,yL+UD/2)],
        {fn:`Perfil U de hierro de 50 × 25 × 3 mm atornillado a cada parante del marco, abierto hacia la hoja, de ${mmV(Tz-Bz+.5)} mm. Adentro corre la rueda de la hoja. Con el pivote del brazo soldado arriba.`,sec:'hierro U 50 × 25 × 3',med:`${mmV(Tz-Bz+.5)} mm, 2 piezas`});
      const y0=yL-E/2,y1=yL+E/2;
      const piezas=[['TA','travesaño de arriba',[box(L0,L1,Tz-S,Tz,y0,y1)],L1-L0,'Pasante; rebaje de 19 × 89 en las dos puntas'],['TB','travesaño de abajo',[box(L0,L1,Bz,Bz+S,y0,y1)],L1-L0,'Pasante; rebaje de 19 × 89 en las dos puntas; tirador de los dos lados'],
        ['MI','montante izquierdo',[box(L1-S,L1,Bz+S,Tz-S,y0,y1)],X-2*S,`Corte recto, entre los travesaños; lleva el eje de la rueda a ${mmV(r)} del borde de arriba y el perno del brazo a ${mmV(aB)}`],['MD','montante derecho',[box(L0,L0+S,Bz+S,Tz-S,y0,y1)],X-2*S,`Corte recto, entre los travesaños; lleva el eje de la rueda a ${mmV(r)} del borde de arriba y el perno del brazo a ${mmV(aB)}`]];
      for(const [q,nm,g,Lq,op] of piezas){const pid=`${id}-${q}`;HPART[pid]=id;pz.push(pid);Pt(pid,`${pid} · ${nm} de la hoja basculante (${a.id})`,'euc',at(g,FH),{fn:`Basculante de ${a.id}: hoja de una pieza de ${mmV(L1-L0)} × ${mmV(X)} mm. Eucalipto 2″ × 4″ cepillado acostado (89 a la vista, 38 de fondo). Largo ${mmV(Lq)} mm. ${op}. Arrastrala para abrirla.`,sec:'eucalipto 2″ × 4″ acostado (89 × 38)',med:`${mmV(Lq)} mm`},TT);}
      HPART[id+'v']=id;pz.push(id+'v');Pt(id+'v',`${id} · vidrio de la hoja basculante (${a.id})`,'glass',at([box(L0+S-1,L1-S+1,Bz+S-1,Tz-S+1,yL-.32,yL+.32)],FH),{fn:`Laminado 3+3 de ${mmV(L1-L0-2*S+2)} × ${mmV(X-2*S+2)} mm, en galce de 10 con contravidrio del lado de adentro.`},{...TT,opt:{noEdges:true}});
      /* ruedas y pernos (van con la hoja) */
      const hk=[];for(const [xe,dx] of [[L0,-1],[L1,1]]){const xu=dx<0?j0+UW/2:j1-UW/2;hk.push(rod([xe,zr0,yL],[xu,zr0,yL],.6,8),rod([xu-.6,zr0,yL],[xu+.6,zr0,yL],1.9,12),rod([xe,Hp-aB,yL],[xe+dx*1.2,Hp-aB,yL],.5,8));}
      HPART[id+'k']=id;pz.push(id+'k');Pt(id+'k',`${id} · ruedas y pernos de la hoja (${a.id})`,'acero',at(hk,FH),{fn:`A cada lado: rueda (rulemán) de Ø38 en un eje de Ø12 atornillado al montante, a ${mmV(r)} mm del borde de arriba de la hoja (X/2 + 10 cm), que corre dentro del perfil U; y perno de Ø10 para el brazo, a ${mmV(aB)} mm (X/4 + 10 cm).`},TT);
      /* brazos articulados */
      const br=[];for(const xb of [L0-.9,L1+.4])br.push(box(xb,xb+.5,Hp-aB-1.6,Hp+1.6,yL-1.6,yL+1.6));
      HPART[id+'b']=id;pzB.push(id+'b');Pt(id+'b',`${id} · brazos articulados (${a.id})`,'acero',at(br,FB),{fn:`Brazo de planchuela de hierro 32 × 5 mm, uno por lado, ${mmV(aB)} mm entre agujeros (X/4 + 10 cm): del pivote soldado arriba del perfil U al perno de la hoja.`,sec:'planchuela 32 × 5',med:`${mmV(aB)} mm entre agujeros, 2 piezas`},TT);
      /* resortes dentro del U */
      const rs=[];for(const xu of [j0+UW/2,j1-UW/2])rs.push(rod([xu,zr0,yL],[xu,AN,yL],.9,8));
      HPART[id+'r']=id;pzR.push(id+'r');Pt(id+'r',`${id} · resortes (${a.id})`,'acero',at(rs,FR),{fn:'Resorte de tracción, uno por lado, dentro del perfil U: colgado arriba y enganchado al eje de la rueda; tira de la hoja hacia arriba y la equilibra. El herrero lo calcula con el peso real de la hoja.'},TT);
      HINGE[id]={mat:v=>FH(v),max:90,parts:pz,ang,extra:[{parts:pzB,mat:FB},{parts:pzR,mat:FR}],info:`abierta a ${cmV(zr(Math.PI/2)-VR/2-zw0)} del piso`};
      continue;}
    const balcon=['P-03','P-05','P-06'].includes(a.id);const g=[...frame(a.d,a.d+a.w,s0,s1,5)];
    if((a.tipo==='ventana'||balcon)&&!a.abre){g.push(pane(a.d+5,a.d+a.w-5,s0+(a.tipo==='ventana'?5:0),s1-5));if(a.w>150&&!a.panos)g.push(pane(a.d+a.w/2-2,a.d+a.w/2+2,s0,s1));
      if(a.panos>1){/* parantes de madera que reparten el vidrio en paños iguales (Maxi 14/10: V-44 en tres) */const pr=[];for(let k=1;k<a.panos;k++){const d=a.d+a.w*k/a.panos;pr.push(horiz?box(ax+d-2.5,ax+d+2.5,s0+zoff,s1+zoff,ay-(m.e/2+1),ay+(m.e/2+1)):box(ax-(m.e/2+1),ax+(m.e/2+1),s0+zoff,s1+zoff,ay+d-2.5,ay+d+2.5));}
        Pt(a.id+'p',`${a.id} · parantes`,'roble',pr,{fn:`Parantes de 5 que reparten el vidrio en ${a.panos} paños de ${f1(a.w/a.panos/100)} m.`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});}}
    else if(a.tipo==='puerta'&&a.id==='P-26'){/* Maxi 25/11: puerta del baño piletero de vidrio entero con travesaños: bastidor de madera (parantes de 9, zócalo de 20, cabezal de 9)
         y tres travesaños de 3 que parten el vidrio acanalado (estriado vertical) en cuatro paños iguales */
      const d0=a.d+5,d1=a.d+a.w-5,zt=s1-5,zg0=20,zg1=zt-9;g.push(pane(d0,d0+9,0,zt),pane(d1-9,d1,0,zt),pane(d0+9,d1-9,0,zg0),pane(d0+9,d1-9,zg1,zt));
      const nT=3,st=(zg1-zg0)/(nT+1);for(let k=1;k<=nT;k++){const z=zg0+st*k;g.push(pane(d0+9,d1-9,z-1.5,z+1.5));}
      Pt(a.id+'v',`${a.id} · vidrio acanalado`,'glass',[pane(d0+9,d1-9,zg0,zg1)],{fn:'Vidrio acanalado (estriado vertical) de 4 mm en cuatro paños, entre los travesaños de la hoja.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id],opt:{noEdges:true}});}
    else if(a.tipo==='puerta')g.push(pane(a.d+5,a.d+a.w-5,0,s1-5));
    if(s0>0)g.push(...(horiz?[box(ax+a.d,ax+a.d+a.w,s0,s0+5,ay-(m.e/2+1),ay+(m.e/2+1))]:[box(ax-(m.e/2+1),ax+(m.e/2+1),s0,s0+5,ay+a.d,ay+a.d+a.w)]));
    if(zoff)g.forEach(q=>q.translate(0,zoff,0));const nfr=3+(s0>0?1:0);const fr=[...g.slice(0,3),...(s0>0?[g[g.length-1]]:[])];const rest=g.slice(3,s0>0?g.length-1:g.length);
    Pt(a.id+'m',`${a.id} · marco de roble`,'roble',fr,{fn:'Marco de madera color roble en todo el contorno del vano.',sec:'roble 5 cm'},{group:'Aberturas',tags:[m.nivel,'aberturas']});g.length=0;g.push(...rest);
    if((a.abre==='batiente'||(p.ventJ==='bat'&&(a.id==='P-05'||a.id==='P-06')))&&horiz){/* Maxi 21/11: P-05 y P-06 también pueden ser dos hojas de abrir hacia afuera (ventJ 'bat') *//* puerta-ventana de dos hojas que abren hacia afuera, bisagras en los parantes (Maxi: por acá se entra y se sale) */
      const out=a.afuera||1,yo=ay+out*(m.e/2-3-(a.retiro||0)),ang=(LUZ[a.id]||0)*Math.PI/180,xa=ax+a.d+5,xb=ax+a.d+a.w-5,xm=(xa+xb)/2,za=s0+1+zoff,zb=s1-5+zoff,f=6;
      const leaf=(x0,x1,hx,sg)=>{const M4=new THREE.Matrix4().makeTranslation(hx,0,yo+out*3).multiply(new THREE.Matrix4().makeRotationY(sg*out*ang)).multiply(new THREE.Matrix4().makeTranslation(-hx,0,-(yo+out*3)));const b=(p0,p1,q0,q1,t0,t1)=>box(p0,p1,q0,q1,yo+t0,yo+t1).applyMatrix4(M4);
        return {fr:[b(x0,x0+f,za,zb,-3,3),b(x1-f,x1,za,zb,-3,3),b(x0,x1,zb-f,zb,-3,3),b(x0,x1,za,za+10,-3,3),b(sg>0?x1-f-2:x0+f,sg>0?x1-f:x0+f+2,za+95,za+125,3,6)],gl:b(x0+f,x1-f,za+10,zb-f,-.5,.5)};};
      const L=leaf(xa,xm-.5,xa,-1),Rr=leaf(xm+.5,xb,xb,1);
      Pt(a.id+'h',`${a.id} · hojas de abrir`,'roble',[...L.fr,...Rr.fr],{fn:'Dos hojas de roble con vidrio que abren hacia afuera. Tocalas para abrir o cerrar.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
      Pt(a.id,`${a.id} · ${a.nombre}`,'glass',[L.gl,Rr.gl],{...base(a),sec:'puerta-ventana de abrir hacia afuera',med:`${f1(a.w/100)} × ${f1((s1-s0)/100)} m, 2 hojas`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:true}});continue;}
    const vJ=a.id==='V-07'?(p.ventV7||'proy'):p.ventJ;
    if(a.abre==='proyectante'&&horiz&&(vJ==='pleg'||vJ==='barn')){/* Ventanas al jardín (P-05, P-06, V-07), variantes (Maxi, 13/10) */
      const out=a.afuera||1,yW=ay+out*m.e/2,T26=a.hoja==='2x6';
      /* local: x a lo largo del muro, h hacia afuera desde la cara del muro, t hacia abajo desde el borde de arriba de las hojas */
      if(vJ==='pleg'){/* Dos hojas plegables tipo garage, montadas POR AFUERA del muro (pisan 5 cm el contorno del vano), separadas 3 cm de la pared.
          Las tres líneas de giro están en la arista de adentro (h = 3): A arriba (fija a un listón sobre el dintel), J entre hojas, B abajo (rueditas en los cajones
          de las jambas). Con A, J y B en la misma línea, la de arriba gira -q en A y la de abajo +q en J: B sube derecho pegado a la pared y las hojas nunca tocan
          el muro; a 90° quedan apiladas en horizontal, la de arriba por encima de la línea de A y la de abajo debajo, caras de adentro enfrentadas.
          Contrapeso fijo: el centro de gravedad de las dos hojas sube siempre la mitad de lo que sube B, así que un contrapeso igual al peso de UNA hoja
          las equilibra en cualquier ángulo. Va repartido en dos (uno por jamba) y con aparejo 2:1 (la mitad de recorrido, el doble de peso): cada uno pesa una hoja. */
        const V7=a.id==='V-07'/* Maxi 3/12: las hojas de V-07 en 2″×4″ de canto (38 × 89) con las esquinas a rebajo simple, pieza por pieza */,DP=V7?8.9:T26?11.4:6,f=V7||T26?3.8:5,/* Maxi 3/12: P-05 y P-06 en 2″ × 5″ de verdad (38 × 114), no tablones de 5 × 12,5 *//* Maxi 28/10: en la plegable, tablones de 2″×5″ de canto (antes 2″×6″) */sO=3,ov=5,X0=ax+a.d-(V7?0:ov)/* Maxi 3/12: «V-07 está metida en la pared del sur»: el vano arranca al ras de M-06, que sale 0,525 del muro; de ese lado la hoja no pisa el vano y no hay cajón */,X1=ax+a.d+a.w+ov,zT=s1+ov+zoff,zB=(s0>0?s0-ov:s0+1.5)+zoff,L=zT-zB,ell=L/2;
        const W=(x,h,t)=>new THREE.Vector3(x,zT-t,yW+out*h);
        const bl=(x0,x1,h0,h1,t0,t1,M)=>{const P=[[x0,h0,t0],[x1,h0,t0],[x1,h0,t1],[x0,h0,t1],[x0,h1,t0],[x1,h1,t0],[x1,h1,t1],[x0,h1,t1]].map(([x,h,t])=>{const v=new THREE.Vector3(x,h,t);if(M)v.applyMatrix4(M);return W(v.x,v.y,v.z);});return box8(P);};
        const RXl=(q,h,tt)=>new THREE.Matrix4().makeTranslation(0,h,tt).multiply(new THREE.Matrix4().makeRotationX(q)).multiply(new THREE.Matrix4().makeTranslation(0,-h,-tt));
        const angD=Math.max(0,Math.min(LUZ[a.id]||0,90)),q=angD*Math.PI/180,MU=RXl(-q,sO,0),j=new THREE.Vector3(0,sO,ell).applyMatrix4(MU),ML=new THREE.Matrix4().makeTranslation(0,j.y-sO,j.z-ell).multiply(RXl(q,sO,ell));
        const h0=sO,h1=sO+DP,frm=(t0,t1,M)=>[bl(X0,X0+f,h0,h1,t0,t1,M),bl(X1-f,X1,h0,h1,t0,t1,M),bl(X0+f,X1-f,h0,h1,t0,t0+f,M),bl(X0+f,X1-f,h0,h1,t1-f,t1,M)];
        const gl=(t0,t1,M)=>bl(X0+f,X1-f,(h0+h1)/2-.3,(h0+h1)/2+.3,t0+f,t1-f,M);
        /* pesos: madera ~0,65 g/cm³, vidrio 6 mm 2,5 g/cm³, plomo 11,3 g/cm³ */
        const Wd=X1-X0,mH=(2*f*DP*ell+2*f*DP*(Wd-2*f))*.65/1000+(Wd-2*f)*(ell-2*f)*.6*2.5/1000,cwL=Math.ceil(mH*1000/11.3/64);
        const sec=V7?'eucalipto 2″ × 4″ de canto (38 × 89)':T26?'2″ × 5″ de canto (38 × 114)':'roble 5 × 6';
        /* V-07: cada hoja en cuatro piezas con su código: travesaños pasantes con rebaje de 19 × 38 en las puntas, montantes con corte recto */
        const V7P=(c,t0,t1,M)=>[[`V07-${c}-TA`,'travesaño de arriba',[bl(X0,X1,h0,h1,t0,t0+f/2,M),bl(X0+f,X1-f,h0,h1,t0+f/2,t0+f,M)],Wd,'Pasante; rebaje de 19 × 38 en las dos puntas, del lado del vidrio'],
          [`V07-${c}-TB`,'travesaño de abajo',[bl(X0,X1,h0,h1,t1-f/2,t1,M),bl(X0+f,X1-f,h0,h1,t1-f,t1-f/2,M)],Wd,'Pasante; rebaje de 19 × 38 en las dos puntas, del lado del vidrio'],
          [`V07-${c}-MI`,'montante izquierdo',[bl(X0,X0+f,h0,h1,t0+f/2,t1-f/2,M)],t1-t0-f,'Corte recto; apoya en los dos rebajes; 3 tornillos 5 × 70 por punta desde los travesaños'],
          [`V07-${c}-MD`,'montante derecho',[bl(X1-f,X1,h0,h1,t0+f/2,t1-f/2,M)],t1-t0-f,'Corte recto; apoya en los dos rebajes; 3 tornillos 5 × 70 por punta desde los travesaños']];
        const V7Pt=(lista,hoja)=>lista.map(([c,nm,g,Lc,op])=>{HPART[c]=a.id;Pt(c,`${c} · ${nm} de la hoja ${hoja} (V-07)`,'euc',g,{fn:`Hoja ${hoja} de la V-07 plegable. Eucalipto 2″ × 4″ cepillado (38 × 89) de canto, sin nudos. Largo ${Math.round(Lc*10)} mm. ${op}.`,sec:'eucalipto 2″ × 4″ (38 × 89)',med:`${Math.round(Lc*10)} mm`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});return c;});
        const V7A=V7?V7Pt(V7P('A',0,ell,MU),'de arriba'):[],V7B=V7?V7Pt(V7P('B',ell,L,ML),'de abajo'):[];
        if(!V7)Pt(a.id+'h',`${a.id} · hoja de arriba`,'roble',frm(0,ell,MU),{fn:'Hoja de arriba: cuelga de bisagras en su arista de adentro, atornilladas a un listón sobre el dintel. Arrastrá hacia arriba para abrir (hasta 90°).',sec,med:`${f1(Wd/100)} × ${f1(ell/100)} m · ~${Math.round(mH)} kg`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        Pt(a.id,`${a.id} · ${a.nombre}`,'glass',[gl(0,ell,MU)],{...base(a),sec:'plegable tipo garage, 2 hojas por afuera del muro, contrapesada',med:`${f1(Wd/100)} × ${f1(L/100)} m`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:true}});
        if(!V7)Pt(a.id+'h2',`${a.id} · hoja de abajo`,'roble',frm(ell,L,ML),{fn:'Hoja de abajo: cuelga de las bisagras del medio (arista de adentro); su borde de abajo sube con rueditas por los cajones de las jambas.',sec,med:`~${Math.round(mH)} kg`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        Pt(a.id+'v2',`${a.id} · vidrio de abajo`,'glass',[gl(ell,L,ML)],{fn:'Vidrio de la hoja de abajo.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id],opt:{noEdges:true}});
        /* fijo: listón de las bisagras de arriba y cajones de las jambas (10 × 10, de arriba a abajo) con el contrapeso adentro */
        const BW=10,HB=sO+DP;/* Maxi 28/10, sección resuelta: (1) contramarco de 3 (= sO) pegado al muro alrededor del vano, de la cara del cajón al borde del vano: llena el escalón de 3 entre muro y hoja, la hoja cierra contra él (pisa 5 = ov) y no queda piedra a la vista entre el marco del vano y el cajón; arriba es además el listón de las bisagras. (2) cajones de 10 de ancho y de fondo sO+DP: su cara queda en el mismo plano que la cara de afuera de las hojas, a 1 de su canto (luz de paso) */
        const XCS=V7?[X1+1]:[X0-BW-1,X1+1];const cj=[bl(V7?X0:X0-BW-1,X1+BW+1,0,sO,-14,ov),...(V7?[]:[bl(X0-1,X0+ov,0,sO,ov,L)]),bl(X1-ov,X1+1,0,sO,ov,L)];for(const xc of XCS)cj.push(bl(xc,xc+BW,sO,HB,-14,L),bl(xc,xc+BW,0,sO,ov,L));
        Pt(a.id+'c',`${a.id} · cajones de contrapeso`,'roble',cj,{fn:`Contramarco de 3 alrededor del vano (la hoja cierra contra él y arriba lleva las bisagras) y dos cajones de 10 de ancho, con la cara al ras de la de las hojas, a los lados del vano: adentro corren las rueditas de B y cuelga el contrapeso. La ranura del lado de la hoja deja pasar el eje de las rueditas.`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        const tB=2*ell*Math.cos(q),tc=4+(L-tB)/2,cw=[];
        for(const xc of XCS){cw.push(bl(xc+1,xc+BW-1,1,BW-1,tc,tc+(V7?2:1)*cwL));cw.push(rod(W(xc+BW/2,BW/2,-8).toArray(),W(xc+BW/2,BW/2,tc).toArray(),.25,6));
          cw.push(new THREE.CylinderGeometry(3.5,3.5,1.5,16).rotateZ(Math.PI/2).translate(...W(xc+BW/2,BW/2,-8).toArray()));}
        Pt(a.id+'p',`${a.id} · contrapesos (adentro de los cajones)`,'acero',cw,{fn:`Contrapeso fijo de plomo, uno por jamba, con aparejo 2:1: el cable sale de la ruedita de B, sube a la roldana de arriba del cajón, baja a la roldana del contrapeso y vuelve arriba. Cada uno pesa lo que una hoja (~${Math.round(mH)} kg): las hojas quedan equilibradas en cualquier ángulo.`,sec:`plomo 8 × 8 × ${cwL}`,med:`~${Math.round(mH)} kg c/u · recorre ${f1(L/200)} m`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        const nh=Math.max(2,Math.round(Wd/70)),hxs=[...Array(nh)].map((_,k)=>X0+15+(Wd-30-10)*(nh===1?.5:k/(nh-1)));
        const hk=[],hk2=[];for(const xh of hxs){hk.push(bl(xh,xh+10,sO-.25,sO,-6,0),bl(xh,xh+10,sO,sO+.25,0,6,MU),bl(xh,xh+10,sO-.6,sO+.6,-.6,.6));
          hk.push(bl(xh,xh+10,sO,sO+.25,ell-6,ell,MU),bl(xh,xh+10,sO-.6,sO+.6,ell-.6,ell+.6,MU));hk2.push(bl(xh,xh+10,sO,sO+.25,ell,ell+6,ML));}
        for(const [xw,xe] of (V7?[[X1,X1+BW/2+1]]:[[X0-BW/2-1,X0],[X1,X1+BW/2+1]])){hk2.push(bl(Math.min(xw,xe),Math.max(xw,xe),sO-.6,sO+.6,L-6.6,L-5.4,ML));const c=new THREE.Vector3(0,sO,L-6).applyMatrix4(ML);hk2.push(new THREE.CylinderGeometry(2.5,2.5,1.5,16).rotateZ(Math.PI/2).translate(...W(xw<X0?X0-BW/2-1:X1+BW/2+1,c.y,c.z).toArray()));}
        Pt(a.id+'k',`${a.id} · bisagras`,'acero',hk,{fn:'Bisagras de arriba (fijas al listón) y del medio, todas con el nudo en la arista de adentro.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        Pt(a.id+'k2',`${a.id} · bisagras y rueditas (hoja de abajo)`,'acero',hk2,{fn:'Mitad de abajo de las bisagras del medio y ejes con rueditas en las esquinas de abajo, que corren dentro de los cajones.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        const Aw=W(0,sO,0),Jw=W(0,sO,ell);HINGE[a.id]={y:Aw.z,z:Aw.y,s:-out,max:90,parts:[a.id+'h',a.id,a.id+'k',...V7A],ang:angD,fold:{parts:[a.id+'h2',a.id+'v2',a.id+'k2',...V7B],y:Jw.z,z:Jw.y}};}
      else{/* corrediza tipo granero de un paño: bastidor de tirantes 2″×6″ acostados (la cara de 15 contra la pared, 5 de espesor) con vidrio, colgado por afuera;
          el riel es una planchuela justo arriba del vano, escondida detrás del travesaño de arriba de la hoja (que pisa 10 sobre el dintel); corre hacia el lado libre */
        /* corre hacia el lado con lugar: sin pisar otras aberturas del muro ni pasarse del final del muro (ahí arrancan el ventanal o el retorno) */
        const ops=M.ABERTURAS.filter(o=>o.muro===a.muro&&o.id!==a.id).map(o=>[ax+o.d,ax+o.d+o.w]),ovS=10,Wp=a.w+2*ovS,wMin=Math.min(m.a[0],m.b[0]),wMax=Math.max(m.a[0],m.b[0]);
        const xL=ax+a.d-ovS,xR=xL+Wp,limR=Math.min(wMax,...ops.filter(([o0])=>o0>=ax+a.d+a.w).map(([o0])=>o0-3)),limL=Math.max(wMin,...ops.filter(([,o1])=>o1<=ax+a.d).map(([,o1])=>o1+3));
        const roomR=limR-xR,roomL=xL-limL,dir=a.corre&&(a.corre>0?roomR:roomL)>=Wp-1?a.corre:roomR>=Wp?1:roomL>=Wp?-1:roomR>=roomL?1:-1,trav=Math.max(0,Math.min(Wp,dir>0?roomR:roomL));
        const pa=Math.max(0,Math.min(100,LUZ[a.id]||0)),dx=dir*pa/100*trav,X0=xL,X1=xR,Z0=(s0>0?s0-ovS:1.5)+zoff,Z1=s1+ovS+zoff,F=15,TH=5,hI=4;
        const yh=h=>yW+out*h,B=(x0,x1,z0,z1,h0,h1)=>box(x0,x1,z0,z1,Math.min(yh(h0),yh(h1)),Math.max(yh(h0),yh(h1)));
        const fr=[B(X0+dx,X0+F+dx,Z0,Z1,hI,hI+TH),B(X1-F+dx,X1+dx,Z0,Z1,hI,hI+TH),B(X0+F+dx,X1-F+dx,Z1-F,Z1,hI,hI+TH),B(X0+F+dx,X1-F+dx,Z0,Z0+F,hI,hI+TH)];
        const gl=B(X0+F-1+dx,X1-F+1+dx,Z0+F-1,Z1-F+1,hI+2.2,hI+2.8);
        const xr0=Math.min(X0,X0+dir*trav),xr1=Math.max(X1,X1+dir*trav),zr=s1+zoff+2,tr=[B(xr0,xr1,zr,zr+4,1,2)];for(let x=xr0+10;x<xr1-5;x+=60)tr.push(B(x-2,x+2,zr,zr+4,0,1));
        tr.push(B(xr0,xr1,Z0-1.5,Z0-.5,hI+TH+.5,hI+TH+1.5));/* guía baja: un pernito en el piso a cada lado del travesaño de abajo */
        const cl=[];for(const xc of [X0+F+20,X1-F-20]){cl.push(B(xc-3+dx,xc+3+dx,zr-2,Z1-2,3,hI),rod([xc+dx,zr+6,yh(.8)],[xc+dx,zr+6,yh(3)],2.2,16));}
        Pt(a.id+'h',`${a.id} · bastidor de la corrediza`,'roble',fr,{fn:'Bastidor de tirantes de 2″×6″ acostados: la cara de 15 mira a la pared y al jardín, 5 de espesor. Pisa 10 cm el contorno del vano y su travesaño de arriba tapa el riel. Arrastrala de costado para correrla.',sec:'2″×6″ acostado (15 × 5)',med:`${f1(Wp/100)} × ${f1((Z1-Z0)/100)} m · corre ${f1(Wp/100)} hacia ${dir>0?'el norte':'el sur'}`},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        Pt(a.id,`${a.id} · ${a.nombre} (corrediza)`,'glass',[gl],{...base(a),sec:'corrediza tipo granero, bastidor 2″×6″ y vidrio',med:`${f1(Wp/100)} × ${f1((Z1-Z0)/100)} m`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:true}});
        Pt(a.id+'d',`${a.id} · carros`,'acero',cl,{fn:'Dos carros atornillados por detrás del travesaño de arriba: la rueda corre sobre la planchuela, oculta detrás del bastidor.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        Pt(a.id+'k',`${a.id} · riel y guía`,'acero',tr,{fn:'Planchuela de 4 × 1 sobre separadores, pegada al dintel (+'+f1((zr-zoff)/100)+'), y guía baja. Con la hoja cerrada queda tapada por el travesaño de arriba.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
        HINGE[a.id]={vec:v=>new THREE.Vector3(dir*v/100*trav,0,0),max:100,parts:[a.id,a.id+'h',a.id+'d'],ang:pa,horizDrag:dir};}
      continue;}
    if(a.abre==='proyectante'&&horiz){/* hoja proyectante: cuelga del dintel y abre hacia afuera por abajo, con dos amortiguadores (Maxi) */
      const H25=a.hoja==='2x5'||a.hoja==='2x6',DP=a.hoja==='2x6'?15:H25?12.7:6,out=a.afuera||1,yo=ay+out*(m.e/2-DP/2-.5-(a.retiro||0)),ang=(LUZ[a.id]||0)*Math.PI/180,hz=s1-5+zoff,M4=new THREE.Matrix4().makeTranslation(0,hz,yo).multiply(new THREE.Matrix4().makeRotationX(-out*ang)).multiply(new THREE.Matrix4().makeTranslation(0,-hz,-yo));HINGE[a.id]={y:yo,z:hz,s:-out,max:100,parts:[a.id+'h',a.id],dm:a.id+'d',ang:LUZ[a.id]||0};
      const xa=ax+a.d+5,xb=ax+a.d+a.w-5,za=s0+(s0>0?5:1)+zoff,zb=s1-5+zoff,f=H25?5:6,bx=(x0,x1,z0,z1,t0,t1)=>box(x0,x1,z0,z1,yo+t0,yo+t1).applyMatrix4(M4);/* hoja de 2″×5″: 5 de frente, 12,7 de profundidad (Maxi) */
      Pt(a.id+'h',`${a.id} · hoja proyectante`,'roble',[bx(xa,xa+f,za,zb,-DP/2,DP/2),bx(xb-f,xb,za,zb,-DP/2,DP/2),bx(xa,xb,zb-f,zb,-DP/2,DP/2),bx(xa,xb,za,za+f,-DP/2,DP/2)],{fn:'Hoja de roble que cuelga del dintel y se proyecta hacia afuera'+(H25?', con marco de 2″×5″ de canto (12,7 hacia adentro/afuera) para que no flexione al levantarse':'')+'. Arrastrala hacia arriba para abrirla y hacia abajo para cerrarla.',sec:H25?'2″×5″ de canto':'roble 6 cm'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});
      Pt(a.id,`${a.id} · ${a.nombre}`,'glass',[bx(xa+f,xb-f,za+f,zb-f,-.5,.5)],{...base(a),sec:'proyectante',med:`${f1(a.w/100)} × ${f1((s1-s0)/100)} m`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:true}});
      if(ang>.01){const dm=[];for(const xd of [xa+3,xb-3]){const p0=new THREE.Vector3(xd,za+(zb-za)*.35,yo);const p1=new THREE.Vector3(xd,za+(zb-za)*.6,yo+out*3).applyMatrix4(M4);dm.push(rod(p0.toArray(),p1.toArray(),1.2,8));}
        Pt(a.id+'d',`${a.id} · amortiguadores`,'acero',dm,{fn:'Pistones a gas que sostienen la hoja abierta.'},{group:'Aberturas',tags:[m.nivel,'aberturas',a.id]});}
      continue;}
    if(!g.length)continue;
    Pt(a.id,`${a.id} · ${a.nombre}`,(a.tipo==='ventana'||balcon)?'glass':a.tipo==='puerta'?'madera':'obj',g,{...base(a),sec:a.tipo,med:`${f1(a.w/100)} × ${f1((s1-s0)/100)} m${s0?` · antepecho ${f1(s0/100)}`:''}`},{...ex(a),group:'Aberturas',tags:[m.nivel,'aberturas'],opt:{noEdges:a.tipo==='ventana'||balcon}});}
  /* puerta-ventanas del ventanal (6 paños de 2,00 en tres rieles), del tímpano norte (4 de 2,00) y el retorno sur */
  {/* paños corredizos grandes (Maxi, 13/10): bastidor de 70 × 70 de madera; los cantos de todo el perímetro llevan chapa de 3 mm */
    const pane=(id,nombre,x0,x1,y0,y1,z0,z1,nota,out=1,M4=null)=>{const horiz=Math.abs(x1-x0)>Math.abs(y1-y0);const f=7,t=.3;
      /* coordenadas locales: u a lo largo del paño, w en el espesor (w0 cara interior, w1 cara exterior) */
      const u0=horiz?x0:y0,u1=horiz?x1:y1,c0=horiz?y0:x0,c1=horiz?y1:x1;const ext=out>0?c1:c0,inn=out>0?c0:c1,sg=out>0?1:-1;
      const bx=(a0,a1,h0,h1,b0,b1)=>horiz?box(a0,a1,h0,h1,Math.min(b0,b1),Math.max(b0,b1)):box(Math.min(b0,b1),Math.max(b0,b1),h0,h1,a0,a1);
      /* madera en todo el espesor; chapa sólo en los cantos de todo el perímetro (Maxi: PV-06.c10 metal, el resto madera) */
      const wood=[bx(u0+t,u0+f,z0+t,z1-t,inn,ext),bx(u1-f,u1-t,z0+t,z1-t,inn,ext),bx(u0+f,u1-f,z1-f,z1-t,inn,ext),bx(u0+f,u1-f,z0+t,z0+f,inn,ext)];
      const met=[bx(u0,u0+t,z0,z1,inn,ext),bx(u1-t,u1,z0,z1,inn,ext),bx(u0+t,u1-t,z1-t,z1,inn,ext),bx(u0+t,u1-t,z0,z0+t,inn,ext)];
      const wm0=(c0+c1)/2,glass=[bx(u0+f,u1-f,z0+f,z1-f,wm0-.3,wm0+.3)];if(M4)for(const g of [...wood,...met,...glass])g.applyMatrix4(M4);/* hojas plegadizas: giradas sobre su bisagra */
      Pt(id,`${id} · ${nombre}`,'roble',wood,{fn:nota,sec:'bastidor de madera 70 × 70; cantos de todo el perímetro con chapa de 3 mm; vidrio 6 mm',med:`${f1((u1-u0)/100)} × ${f1((z1-z0)/100)} m`},{group:'Aberturas',tags:['PB','aberturas','ventanal']});
      Pt(id+'m',`${id} · chapa de los cantos`,'acero',met,{fn:'Chapa de 3 mm en los cantos de todo el perímetro del bastidor (arriba, abajo y los dos laterales); las caras de adentro y de afuera son de madera.'},{group:'Aberturas',tags:['PB','aberturas','ventanal',id]});
      Pt(id+'v',`${id} · vidrio`,'glass',glass,{fn:'Paño de vidrio de '+id},{group:'Aberturas',tags:['PB','aberturas','ventanal',id],opt:{noEdges:true}});};
    const planos=[918,926];   // dos rieles (Maxi 16/10): las hojas impares en el de adentro, las pares en el de afuera
    PLEG56=p.pv56==='pleg';const HO=acomodarHojas({...HOJAS});
    if(PLEG56){/* plegadiza de dos paños con eje vertical (Maxi 18/10): PV-06 gira sobre una bisagra en el marco norte (x 25,23); PV-05 cuelga de su canto libre
         y su otro canto corre por el riel, así el par se pliega contra el marco, hacia afuera (jardín). HOJAS['PV-56'] = lo que corrió ese canto (cm) */
      const W=195,yc=922,xj=2523,d=Math.max(0,Math.min(2*W*(1-Math.cos(85*Math.PI/180)),HOJAS['PV-56']||0)),th=Math.acos(1-d/(2*W));
      const T=THREE,mA=new T.Matrix4().makeTranslation(xj,0,yc).multiply(new T.Matrix4().makeRotationY(th)).multiply(new T.Matrix4().makeTranslation(-xj,0,-yc));
      const pa=[xj-W*Math.cos(th),yc+W*Math.sin(th)];const mB=new T.Matrix4().makeTranslation(pa[0],0,pa[1]).multiply(new T.Matrix4().makeRotationY(-th)).multiply(new T.Matrix4().makeTranslation(-(xj-W),0,-yc));
      pane('PV-06','Puerta-ventana 6 del frente · plegadiza, hoja de la bisagra',xj-W,xj,yc-3.5,yc+3.5,3,222,'Hoja de la plegadiza PV-05/06: gira sobre bisagras en el marco norte y se pliega hacia el jardín con PV-05. Arrastrala hacia el marco para abrir.',1,mA);
      pane('PV-05','Puerta-ventana 5 del frente · plegadiza, hoja del riel',xj-2*W,xj-W,yc-3.5,yc+3.5,3,222,'Hoja de la plegadiza PV-05/06: bisagra con PV-06 y el otro canto corre por el riel. Arrastrala hacia el marco norte para abrir.',1,mB);
      Pt('PV-56b','PV-56 · bisagras de la plegadiza','acero',[box(xj-1.5,xj+1.5,30,40,yc+3.5,yc+5.5),box(xj-1.5,xj+1.5,110,120,yc+3.5,yc+5.5),box(xj-1.5,xj+1.5,190,200,yc+3.5,yc+5.5)].concat([30,110,190].map(z=>box(pa[0]-1.5,pa[0]+1.5,z,z+10,pa[1]-1,pa[1]+1))),{fn:'Bisagras de la plegadiza: tres al marco norte y tres entre las dos hojas.'},{group:'Aberturas',tags:['PB','aberturas','ventanal']});}
    for(let i=0;i<6;i++){if(PLEG56&&i>=4)continue;const o=HO[`PV-0${i+1}`]||0,x0=1353+i*195+o,x1=x0+195,yp=planos[i%2];pane(`PV-0${i+1}`,`Puerta-ventana ${i+1} del frente`,x0,x1,yp-3.5,yp+3.5,3,222,`Paño corredizo ${i+1} de 6 del ventanal M-08, de sur a norte; riel ${i%2+1} de 2: empuja a la hoja de su mismo riel cuando la alcanza.`);}
    for(let i=0;i<4;i++){const o=HO[`PV-${String(7+i).padStart(2,'0')}`]||0,y0=115+i*198.75+o,y1=y0+198.75,xr=i%2?8:0;pane(`PV-${String(7+i).padStart(2,'0')}`,`Puerta-ventana ${7+i}, tímpano norte`,2527+xr,2534+xr,y0,y1,3,222,`Paño corredizo ${i+1} de 4 del tímpano vidriado M-10, del patio hacia el jardín. Corre por afuera de la línea de M-10 y sigue 2 m más allá de M-03, hacia la puerta del baño piletero (Maxi).`);}
    /* riel del tímpano por afuera (x 25,28–25,34), prolongado 2 m más allá de M-03 sobre el deck D-3, con un poste al final (Maxi, 13/10) */
    Pt('PV-RT','PV-RT · riel del tímpano prolongado','acero',[box(2526,2544,222,228,-95,912),box(2526,2544,0,1.5,-95,912),box(2527,2543,0,228,-101,-93)],{fn:'Riel superior de planchuela y guía baja de los paños PV-07…10, por afuera de la línea del tímpano: pasan por delante del extremo de M-03 y siguen 2 m más hacia la puerta del baño piletero (P-23). Al final, un poste de 8 × 8 sostiene el riel.',sec:'riel de acero, poste 8 × 8',med:'riel de y −0,95 a 9,12'},{group:'Aberturas',tags:['PB','aberturas','ventanal']});
    /* retorno sur (Maxi 30/11): fijo de 0,65 desde el muro hasta donde termina la escalera (y 7,035) y dos corredizas de 1,075 en dos rieles hasta el ventanal;
       así ninguna hoja queda detrás de la escalera al abrirse. PV-13 (riel de afuera, junto al fijo) corre hacia el ventanal; PV-12 (riel de adentro, con la cerradura) corre hacia el fijo */
    /* Maxi 3/12: «PV-11 debe ser un muro»: el fijo pasa a ser el muro M-46 (en modelo.js) */
    {const o=Math.max(0,Math.min(107.5,HOJAS['PV-13']||0));pane('PV-13','Paño corredizo del retorno sur · hoja del lado del fijo',1328,1335,703.5+o,811+o,3,222,'Riel de afuera, a continuación del muro M-46 (antes el fijo PV-11). Corre hacia el ventanal por detrás de PV-12.',-1);}
    {const o=Math.max(-107.5,Math.min(0,HOJAS['PV-12']||0));pane('PV-12','Paño corredizo del retorno sur · entrada principal',1336,1343,811+o,918.5+o,3,222,'Riel de adentro, junto al ventanal. Corre hacia el fijo y se apila sobre PV-13: paso libre de 1,05. Podría ser la entrada principal, con cerradura desde afuera.',-1);
      Pt('PV-12k','PV-12 · cerradura y tirador','acero',[box(1327,1336,105,135,902.5+o,907.5+o),box(1343,1347,105,135,902.5+o,907.5+o)],{fn:'Cerradura con llave desde afuera y tirador.'},{group:'Aberturas',tags:['PB','aberturas','PV-12']});}}

  /* locales: piso fino para poder tocarlos */
  /* borde del entrepiso sobre la escalera: se corre con ESC-1 (corrimiento este–oeste) */
  const DYE=p.escTipo==='p'?(+p.escDy||0):0,YEDGE=411.5+DYE;{const l27=M.LOCALES.find(l=>l.id==='L-27');if(l27){if(!l27._p0)l27._p0=l27.poly.map(q=>q.slice());l27.poly=l27._p0.map(([x,y])=>[x,y===411.5?YEDGE:y]);}}
  for(const l of M.LOCALES){const isEP=l.nivel==='EP';if(isEP&&!p.ep)continue;const z=isEP?(l.id==='L-24'?H_ALT:H_EP)-2:0;const t=isEP?2:1.5;/* piso del entrepiso: 20 mm (Maxi) */
    const xs=l.poly.map(q=>q[0]),ys=l.poly.map(q=>q[1]);const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...ys)-Math.min(...ys);
    const A=Math.abs(l.poly.reduce((s,[x,y],i)=>{const [x2,y2]=l.poly[(i+1)%l.poly.length];return s+x*y2-x2*y;},0))/2/1e4;
    Pt(l.id,`${l.id} · ${l.nombre}`,isEP?'ep':l.id==='L-23'?'deck':'piso',prism(l.poly,z,z+t,'XZ'),{...base(l),med:`${f1(w/100)} × ${f1(d/100)} m · ${f1(A)} m²`},{...ex(l),tags:[l.nivel,'locales']});}

  /* escalera de acceso al entrepiso (la «Escalera compensada»): el tramo sube hacia el patio y llega al estudio L-27 en y 2,25 */
  /* ESC-1 variable (Maxi, 13/10): llega al borde del entrepiso (y 4,115) entre x 13,42 y 14,42; se eligen las alzadas, cuántas pedadas
     tiene el tramo de arriba (eso fija dónde está el giro), el tipo de giro y hacia dónde baja el tramo de abajo. */
  if(p.ep&&p.escTipo==='obra'){/* como está en obra (Maxi 11/11): escalera-obra.js */
    const r=escaleraObra(geo,Pt,p,{X0:1342,X1:1442,YE:YEDGE,H_EP,COL:{x0:1342,x1:1353,y0:627.5,y1:638.5}});
    window.__escInfo1=r.info;{const el=typeof document!=='undefined'&&document.getElementById('escInfo1');if(el)el.textContent=r.info;}}
  if(p.ep&&p.escTipo==='p'){const N=Math.max(12,+p.escN||15),R=H_EP/N,G=24,ti=5,f=5,X0=1342,X1=1442,WD=X1-X0,YE=YEDGE,giro=p.escGiro||'comp';
    const w=giro==='comp'?2:giro==='desc'?1:0;let u=Math.max(1,Math.min(N-1-w,+p.escAlto||9));const nL=N-1-u-w;
    const yT=YE+u*G,tr=[],st=[],po=[],rods=[],vg=[],ls=[],hw=[],pe=[];const kT=N-u-1;/* nivel de la primera pedada del giro */
    /* Construcción (Maxi 19/10: «así no es como discutimos la fabricación»): la misma de la «Escalera compensada» original.
       Pedadas de 2″×10″ encajadas 1,5 en zancas de 2″×12″ de dos capas (3,5 lisa afuera + 1,5 con muescas adentro); el giro es un armazón
       de postes de 4″×4″ (sobre estribos de chapa en U, 2 cm sobre el piso) y vigas de 2″×8″; la diagonal es una viga de 2″×8″ que hace de
       contrahuella y lleva un listón de 2″×2″ para la compensada baja; las compensadas son tablas de 2″ unidas por un travesaño de 1″×3″;
       bulones M12 en los nudos y varillas Ø10 bajo las pedadas de abajo. */
    const COL={x0:1342,x1:1353,y0:627.5,y1:638.5};
    const clip=(P,f2)=>{const o=[];for(let i=0;i<P.length;i++){const A=P[i],B=P[(i+1)%P.length],fa=f2(A),fb=f2(B);if(fa>=0)o.push(A);if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);o.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]);}}return o;};
    const area=P=>{let a=0;for(let i=0;i<P.length;i++){const A=P[i],B=P[(i+1)%P.length];a+=A[0]*B[1]-B[0]*A[1];}return Math.abs(a/2);};
    const menos=(P,H)=>{/* polígono convexo P menos el rectángulo H: piezas convexas */
      const xs=P.map(q=>q[0]),ys2=P.map(q=>q[1]);if(Math.min(...xs)>=H.x1||Math.max(...xs)<=H.x0||Math.min(...ys2)>=H.y1||Math.max(...ys2)<=H.y0)return [P];
      return [clip(P,q=>H.x0-q[0]),clip(P,q=>q[0]-H.x1),clip(clip(clip(P,q=>q[0]-H.x0),q=>H.x1-q[0]),q=>H.y0-q[1]),clip(clip(clip(P,q=>q[0]-H.x0),q=>H.x1-q[0]),q=>q[1]-H.y1)].filter(q=>q.length>=3&&area(q)>.5);};
    const resta=(P,Hs)=>{let ps=[P];for(const H of Hs)ps=ps.flatMap(q=>menos(q,H));return ps;};
    const pisada=(P,z0,z1,huecos=[COL],dest=tr)=>{for(const q of resta(P,huecos))dest.push(prism(q,z0,z1,'XZ'));};
    const rect=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],R4=(x0,x1,y0,y1)=>({x0,x1,y0,y1});
    const zTop=H_EP,k=R/G,VD=30*Math.hypot(G,R)/G,EXP=2.5,BD=19,B=2;
    /* zanca de dos capas: perfiles convexos en (largo, alto), recortados entre el piso y el entrepiso; la capa de adentro lleva las muescas de las pedadas */
    const zanca2=(perfs,a0,a1,adentroArriba,eje,muescas)=>{const pl=eje==='x'?'ZY':'XY',ai=adentroArriba?[a1-1.5,a1]:[a0,a0+1.5],ao=adentroArriba?[a0,a1-1.5]:[a0+1.5,a1];
      for(let P of perfs){P=clip(clip(P,v=>v[1]),v=>zTop-v[1]);if(P.length<3)continue;st.push(prism(P,ao[0],ao[1],pl));for(const q of resta(P,muescas))st.push(prism(q,ai[0],ai[1],pl));}};
    const cab=(x,z,y,ax,sg)=>{const d=sg*.7,a=[x,z,y],b=ax==='x'?[x+d,z,y]:ax==='y'?[x,z,y+d]:[x,z+d,y];pe.push(rod(a,b,1.1,8));};
    const varilla=(a,b,r=.6)=>pe.push(rod(a,b,r,8));
    /* tramo de arriba: baja hacia el jardín (+y) desde el borde del entrepiso; pedada i con nariz en y = YE + i·G */
    const yFin=giro==='recto'?YE+(zTop-EXP)/k:yT,nA=giro==='recto'?N-1:u;
    const topA=y=>zTop-EXP-k*(y-YE),botA=y=>topA(y)-VD;
    const mA=[];for(let i=1;i<=nA;i++){const kk=N-i,a=YE+(i-1)*G-1,b=YE+i*G;pisada(rect(X0+3.5,X1-3.5,a,b),kk*R-ti,kk*R);mA.push(R4(a,b,kk*R-ti,kk*R));}
    const colEsq=giro==='comp'&&COL.x0<X0+10&&COL.x1>X0&&COL.y0<yT+4&&COL.y1>yT-6;/* la columna C-01 ocupa el lugar del poste P2 */
    const uC2=kT*R-ti,uC1=(kT-1)*R-ti;
    for(const [xa,adentro] of [[X0,true],[X1-f,false]]){/* con giro compensado, las zancas de arriba asientan en la cabeza de P1/P2 (se retiran abajo en los últimos 6 cm) */
      const sobrePoste=giro==='comp'&&!(xa===X0&&colEsq),yc=sobrePoste?yFin-6:yFin;
      const perfs=[[[YE,botA(YE)],[yc,botA(yc)],[yc,topA(yc)],[YE,topA(YE)]]];
      {/* Maxi 13/11: la cara de abajo sigue hasta tocar el entrepiso (la cara de abajo de los tirantes, a +2,44): talón bajo el tirante */const zb=H_EP-22,yIn=YE-(zb-botA(YE))/k;if(botA(YE)<zb)perfs.push([[yIn,zb],[YE,botA(YE)],[YE,zb]]);}if(sobrePoste)perfs.push([[yc,uC2],[yFin,uC2],[yFin,topA(yFin)],[yc,topA(yc)]]);
      zanca2(perfs,xa,xa+f,adentro,'x',mA);}
    /* arriba: cada zanca sigue en un tirante del entrepiso, con unión oculta (Maxi 13/11: nada de cubrejuntas a la vista): chapa de 6 mm de 12 × 30 embutida en una ranura al medio del limón y del tirante,
       con 4 pasadores de acero de Ø12 que no llegan a la cara de afuera (agujeros tapados con tarugos de la misma madera). */
    for(const xc of [X0+f/2,X1-f/2]){hw.push(box(xc-.3,xc+.3,H_EP-20,H_EP-8,YE-15,YE+15));for(const yy of [YE-9,YE+9])for(const zz of [H_EP-17,H_EP-11])pe.push(rod([xc-2,zz,yy],[xc+2,zz,yy],.6,8));}
    let fp={x0:X0,x1:X1,y0:YE,y1:yFin},nota='';
    /* pie de poste: estribo de chapa de 3/16″ en U (base 12×12, alas de 14), el poste queda 2 cm sobre el piso; alas en las caras libres */
    const piePoste=()=>{};/* Maxi 25/11: sin herrajes contra el piso («son innecesarios»): los postes apoyan directo en el contrapiso */
    if(giro==='comp'){
      /* giro: coordenadas de la escalera original (X a lo largo del tramo de arriba, Z a lo ancho) → planta: x = X0+5+Z, y = yT−1−X */
      const Mx=Z=>X0+5+Z,My=X=>yT-1-X,MP=([X,Z])=>[Mx(Z),My(X)],mrect=(Xa,Xb,Za,Zb)=>R4(Mx(Za),Mx(Zb),My(Xb),My(Xa));
      const P1=mrect(-5,5,85,95),P2=mrect(-5,5,-5,5),P3=mrect(-95,-85,-5,5),P4=mrect(-95,-85,85,95),CH=3.6,S2=Math.SQRT1_2,o=2.5*Math.SQRT2;
      const chafl=(Ps)=>Ps.map(MP);
      const p1=chafl([[-5+CH,85],[5,85],[5,95],[-5,95],[-5,85+CH]]),p3=chafl([[-95,-5],[-85,-5],[-85,5-CH],[-85-CH,5],[-95,5]]);
      po.push(box(P1.x0,P1.x1,B,uC2-BD,P1.y0,P1.y1),prism(p1,uC2-BD,uC2,'XZ'),box(P3.x0,P3.x1,B,uC2-BD,P3.y0,P3.y1),prism(p3,uC2-BD,uC2,'XZ'),box(P4.x0,P4.x1,B,uC1,P4.y0,P4.y1));
      if(!colEsq)po.push(box(P2.x0,P2.x1,B,uC2,P2.y0,P2.y1));
      for(const r of [P1,P3,P4,...(colEsq?[]:[P2])])piePoste(r,r.x0===X0);
      /* vigas de 2″×8″: V1 borde del lado del fondo (bajo C2), V2 cabezal bajo la primera pedada de arriba, V3 borde del lado jardín (bajo C1), V5 frente de C1 */
      const v1=mrect(-85,-5,-5,0),v2=mrect(-5,0,5,85),v3=mrect(-95,-90,5,85);if(colEsq){v1.y0=Math.max(v1.y0,COL.y1);v2.x0=Math.max(v2.x0,COL.x1);}
      vg.push(box(v1.x0,v1.x1,uC2-BD,uC2,v1.y0,v1.y1),box(v2.x0,v2.x1,uC2-BD,uC2,v2.y0,v2.y1),box(v3.x0,v3.x1,uC1-BD,uC1,v3.y0,v3.y1));
      vg.push(prism([[My(-85),uC1-BD],[My(-5),uC1-BD],[My(-5),uC2-BD],[My(-12),uC2-BD],[My(-12),uC1],[My(-85),uC1]],Mx(85),Mx(90),'ZY'));
      /* V4: diagonal de 2″×8″ entre los chaflanes de P3 y P1; su cara del lado de C1 es la contrahuella. s = (x−X0)+(y−yT), t = (x−X0)−(y−yT) */
      const S0=94,pst=(s,t)=>[X0+(s+t)/2,yT+(s-t)/2],t3=-77.6,t1=89.6;
      vg.push(prism([pst(S0-o,t3),pst(S0-o,t1),pst(S0+o,t1),pst(S0+o,t3)],uC2-BD,uC2,'XZ'));
      /* L1: listón de 2″×2″ atornillado a la cara de V4, lleva el borde de C1 */
      {let L=[pst(S0+o,-200),pst(S0+o,200),pst(S0+o+5*Math.SQRT2,200),pst(S0+o+5*Math.SQRT2,-200)];L=clip(clip(clip(clip(L,q=>q[1]-My(-5)),q=>My(-85)-q[1]),q=>Mx(85)-q[0]),q=>q[0]-P3.x1);ls.push(prism(L,uC1-5,uC1,'XZ'));}
      /* compensadas: 3 tablas de 2″ cada una, veta paralela a la diagonal; C2 (alta) vuela 1 sobre V4; C1 (baja) arranca en la cara de V4 y vuela 1 sobre E3 */
      const sC2=S0+o+Math.SQRT2,sC1=S0+o,stp=(sC2+1)/3;
      const c2=clip(rect(Mx(-5),Mx(90),yT,My(-90)),q=>sC2-((q[0]-X0)+(q[1]-yT)));
      for(let i=0;i<3;i++){const s1=sC2-i*stp,s0=sC2-(i+1)*stp;const b=clip(clip(c2,q=>s1-((q[0]-X0)+(q[1]-yT))),q=>((q[0]-X0)+(q[1]-yT))-s0);if(b.length>2)pisada(b,uC2,kT*R,colEsq?[COL]:[]);}
      const c1=clip(rect(Mx(0),Mx(91),My(0),My(-95)),q=>((q[0]-X0)+(q[1]-yT))-sC1);const s1max=Math.max(...c1.map(q=>(q[0]-X0)+(q[1]-yT))),stp1=(s1max-sC1)/3;
      for(let i=0;i<3;i++){const a=sC1+i*stp1,b2=sC1+(i+1)*stp1;const b=clip(clip(c1,q=>((q[0]-X0)+(q[1]-yT))-a),q=>b2-((q[0]-X0)+(q[1]-yT)));if(b.length>2)pisada(b,uC1,(kT-1)*R,[P1,P3]);}
      /* travesaños de 1″×3″ bajo cada compensada, perpendiculares a las tablas (no estructurales) */
      {const Mc=[Mx(45),My(-45)],nv=[-S2,-S2],tb=(t0,t1,h)=>{const a=[Mc[0]+t0*nv[0],Mc[1]+t0*nv[1]],b2=[Mc[0]+t1*nv[0],Mc[1]+t1*nv[1]],q=[1.25*S2,-1.25*S2];
        ls.push(prism([[a[0]-q[0],a[1]-q[1]],[b2[0]-q[0],b2[1]-q[1]],[b2[0]+q[0],b2[1]+q[1]],[a[0]+q[0],a[1]+q[1]]],h-7.5,h,'XZ'));};tb(-9,-45,uC1);tb(3,45,uC2);}
      /* tramo de abajo: baja hacia la pileta (+x); E3 se escotea alrededor de P1 y P4 */
      const k0=kT-w,yA=My(1.5),yB=My(-91.5),mL=[];
      for(let j=1;j<=nL;j++){const kk=k0-j+1,xa=Mx(90)+(j-1)*G,xb2=xa+25;pisada(rect(xa,xb2,yA,yB),kk*R-ti,kk*R,j===1?[P1,P4]:[]);mL.push(R4(xa,xb2,kk*R-ti,kk*R));}
      if(nL>0){const xn=Mx(90)+25,topL=x=>k0*R-EXP-k*(x-xn),botL=x=>topL(x)-VD,xE=xn+(k0*R-EXP)/k,xs=X1;
        const perf=[[xs,botL(xs)],[xE,botL(xE)],[xE,topL(xE)],[xs,topL(xs)]];const perfC=clip(perf,v=>uC1-v[1]);
        zanca2([perfC],My(5),My(0),true,'y',mL);zanca2([perfC],My(-90),My(-95),false,'y',mL);/* Z1 (lado fondo) y Z2 (lado jardín) */
        /* pie de las zancas de abajo: ángulo de 2″×3/16″ por fuera, 2 tirafondos a la zanca y 2 brocas al piso */
        const xp=xn+(k0*R-EXP-VD)/k,xq=xp+2;/* Maxi 25/11: sin ángulos al piso al pie de las zancas */
        /* varillas Ø10 pasantes bajo cada pedada de abajo */
        for(const m of mL){const xm=(m.x0+m.x1)/2+3;const zz=Math.max(botL(xm)+4,(m.y0+botL(xm))/2);varilla([xm,zz,My(5)-.4],[xm,zz,My(-95)+.4],.5);}
        fp={x0:X0,x1:xE,y0:YE,y1:My(-95)};}
      /* bulones M12 de los nudos (como en la original) */
      const vb=(A,Bp)=>varilla([Mx(A[1]),A[0],My(A[2])],[Mx(Bp[1]),Bp[0],My(Bp[2])]);/* [alto, Z, X] */
      vb([uC2-2.5,-2.5,-20],[uC2-2.5,-2.5,12]);vb([uC2-12.5,-5.4,-2.5],[uC2-12.5,20,-2.5]);vb([uC2-2.5,92.5,-5.4],[uC2-2.5,92.5,12]);vb([uC2-12.5,95.4,-2.5],[uC2-12.5,70,-2.5]);
      vb([uC1-20,84.6,2.5],[uC1-20,110,2.5]);vb([uC2-7.5,-2.5,-95.4],[uC2-7.5,-2.5,-70]);vb([uC1-10,-5,-92.5],[uC1-10,20,-92.5]);vb([uC1-15,70,-92.5],[uC1-15,108,-92.5]);
      vb([uC1-10,87.5,-95.4],[uC1-10,87.5,-70]);vb([uC1-10,87.5,5.4],[uC1-10,87.5,-20]);
      varilla([P1.x1+.3,uC2-7.5,P1.y0-.3],[pst(S0,t1-10)[0],uC2-7.5,pst(S0,t1-10)[1]]);varilla([P3.x0+.3,uC2-14.5,P3.y1+.3],[pst(S0,t3+10)[0],uC2-14.5,pst(S0,t3+10)[1]]);
      if(colEsq)nota=' La columna C-01 hace de poste P2: V1, V2 y la zanca del fondo se toman a ella con bulones.';}
    else if(giro==='desc'){/* descanso: tablero de 2″ sobre vigas de 2″×8″ en el borde, entre cuatro postes de 4″×4″ */
      const uD=kT*R-ti,Ps=[R4(X0,X0+10,yT+WD-10,yT+WD),R4(X1-10,X1,yT+WD-10,yT+WD),R4(X1-10,X1,yT,yT+10),R4(X0,X0+10,yT,yT+10)].filter(r=>!(r.x0<COL.x1&&r.x1>COL.x0&&r.y0<COL.y1&&r.y1>COL.y0));
      pisada(rect(X0,X1,yT,yT+WD),uD,kT*R);for(const r of Ps){po.push(box(r.x0,r.x1,B,uD,r.y0,r.y1));piePoste(r,r.x0===X0);}
      vg.push(box(X0+10,X1-10,uD-BD,uD,yT+WD-5,yT+WD),box(X0,X0+5,uD-BD,uD,yT+11,yT+WD-10),box(X1-5,X1,uD-BD,uD,yT+10,yT+WD-10));
      const k0=kT-w,mL=[];for(let j=1;j<=nL;j++){const kk=k0-j+1,xa=X1+(j-1)*G,xb2=xa+25;pisada(rect(xa,xb2,yT+3.5,yT+WD-3.5),kk*R-ti,kk*R,[]);mL.push(R4(xa,xb2,kk*R-ti,kk*R));}
      if(nL>0){const xn=X1+25,topL=x=>k0*R-EXP-k*(x-xn),botL=x=>topL(x)-VD,xE=xn+(k0*R-EXP)/k;const perf=clip([[X1,botL(X1)],[xE,botL(xE)],[xE,topL(xE)],[X1,topL(X1)]],v=>uD-v[1]);
        zanca2([perf],yT,yT+f,true,'y',mL);zanca2([perf],yT+WD-f,yT+WD,false,'y',mL);fp={x0:X0,x1:xE,y0:YE,y1:yT+WD};}
      else fp={x0:X0,x1:X1,y0:YE,y1:yT+WD};}
    /* pasamanos del lado del vacío, con parantes de planchuela abulonados por fuera de la zanca */
    const yR=Math.min(yFin,yT),zr=y=>zTop+90+(y-YE)*((N-u)*R-zTop)/(yT-YE);
    rods.push(rod([X1+.3,zr(YE),YE],[X1+.3,zr(yR),yR],2,10));
    for(const y of [YE+20,(YE+yR)/2,yR-8]){const zq=topA(y)-18;rods.push(box(X1,X1+.64,zq,zr(y)-1.5,y-1.9,y+1.9));cab(X1+.64,zq+4,y,'x',1);cab(X1+.64,zq+12,y,'x',1);}
    /* choques en planta con lo que está cerca */
    const hits=[];const ov=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.y0<b.y1&&a.y1>b.y0;
    if(giro!=='comp'&&ov(fp,COL))hits.push('C1');if(ov(fp,{x0:1329,x1:1342,y0:638.5,y1:918.5}))hits.push('retorno');if(fp.y1>918)hits.push('ventanal');
    const ang=Math.round(Math.atan(R/G)*180/Math.PI),bl=2*R+G;
    const info=`${N} alzadas de ${f1(R)} · huella ${G} · ${ang}° · 2a+p ${f1(bl)} · arriba ${u} pedadas · ${giro==='comp'?'2 compensadas':giro==='desc'?'descanso':'sin giro'} · abajo ${nL}${giro!=='recto'?' hacia la pileta':''} · ocupa hasta y ${f1(fp.y1/100)}, x ${f1(fp.x1/100)}${hits.length?' · ⚠ choca con '+hits.join(', '):''}`;
    window.__escInfo1=info;{const el=typeof document!=='undefined'&&document.getElementById('escInfo1');if(el)el.textContent=info;}
    const G1={group:'Escalera',tags:['PB','escalera']};
    Pt('ESC1-T','ESC-1 · pedadas y compensadas','ep',tr,{fn:'Escalera al entrepiso, variable: '+info+'. Pedadas de 2″×10″ (93 de largo, encajadas 1,5 en cada zanca); compensadas de 3 tablas de 2″ con la veta paralela a la diagonal.',sec:'pedadas de 2″',med:info},G1);
    Pt('ESC1-Z','ESC-1 · zancas','cabio',st,{fn:'Zancas de 2″×12″ en dos capas: 3,5 lisa por fuera y 1,5 con las muescas donde encajan las pedadas. Las de arriba asientan en la cabeza de los postes del giro y sólo bajan a plomo hasta la nariz de la primera pedada; las de abajo se cortan a nivel bajo la compensada baja y apoyan en el piso.'},G1);
    if(po.length)Pt('ESC1-P','ESC-1 · postes del giro','cabio',po,{fn:'Postes de 4″×4″, 2 cm sobre el piso. P1 y P3 llegan a la compensada alta y tienen el chaflán de 3,6 donde entra la diagonal; P4 llega a la compensada baja.'+nota},G1);
    if(vg.length)Pt('ESC1-V','ESC-1 · vigas del giro','cabio',vg,{fn:giro==='comp'?'Vigas de 2″×8″: V1 en el borde del lado fondo y V2 cabezal bajo la primera pedada de arriba (llevan la compensada alta), V3 en el borde del lado jardín y V5 en el frente de la compensada baja; V4 es la diagonal entre P3 y P1: lleva encima la nariz de la compensada alta y su cara es la contrahuella entre las dos.':'Vigas de 2″×8″ en el borde del descanso.'},G1);
    if(ls.length)Pt('ESC1-L','ESC-1 · listón y travesaños','madera',ls,{fn:'Listón de 2″×2″ atornillado a la cara de V4 (lleva el borde de la compensada baja) y travesaños de 1″×3″ bajo cada compensada para mantener unidas sus tablas (no estructurales).'},G1);
    if(false)/* Maxi 3/12: «Quitar la baranda de la escalera al entrepiso» */Pt('ESC1-B','ESC-1 · pasamanos','acero',rods,{fn:'Pasamanos de caño de 40 mm del lado del vacío, sobre tres parantes de planchuela de 1/4″ × 1½″ abulonados a la cara de afuera de la zanca (2 bulones de 3/8″ cada uno).'},G1);
    Pt('ESC1-H','ESC-1 · herrajes','herraje',hw,{fn:'Sin herrajes contra el piso (Maxi 25/11): postes y zancas apoyan directo en el contrapiso. Arriba, unión oculta entre limón y tirante del entrepiso: chapa de 6 mm de 12 × 30 embutida en una ranura al medio de los dos, con 4 pasadores de acero Ø12 ciegos y tarugos de la misma madera; no se ve ningún herraje.'},G1);
    Pt('ESC1-K','ESC-1 · bulones y varillas','perno',pe,{fn:'Bulones M12 en los nudos del giro (postes con vigas, diagonal y zancas), varillas roscadas Ø10 pasantes bajo las pedadas de abajo y bulones de los parantes y pasadores ocultos de la unión con los tirantes.'},G1);}
  {const es=M.ESCALERAS&&M.ESCALERAS.find(e=>e.id==='ESC-1');if(es&&p.ep&&p.escTipo==='orig'){const [ex,ey]=es.pos,rot=(es.rot??90)*Math.PI/180;let ps=[];try{ps=escaleraCompensada(geo);}catch(e){console.error('escalera',e);}
    const MAT=new THREE.Matrix4().makeTranslation(ex,0,ey).multiply(new THREE.Matrix4().makeRotationY(rot));
    const CAT={herraje:'acero',perno:'acero',pedada:'ep',c1:'ep',c2:'ep',exist:'cabio'};
    for(const q of ps){const gs=q.geos.map(g=>g.clone().applyMatrix4(MAT));Pt(`ESC-${q.id}`,`ESC-1 · ${q.name}`,CAT[q.cat]||'cabio',gs,{fn:(q.info&&q.info.fn)||'',sec:q.info&&q.info.sec,med:q.info&&q.info.med},{group:'Escalera',tags:['PB','escalera']});}}}
  /* B2 (Maxi): la primera versión —tramo recto contra M-22 y puentecito contra M-26— con el puentecito más bajo y unos escalones
     junto a la puerta, para ganar altura libre en el rincón. Se calcula la altura libre en cada punto del recorrido. */
  /* B3 (Maxi, 13/10): segunda versión de B2, más empinada y con menos escalones arriba (puentecito más largo). Huella, alzadas y
     escalones del puentecito se ajustan en vivo (barra de abajo, con B3 elegida). */
  if(p.escAlt==='B2'||p.escAlt==='B3'||p.escAlt==='S')escaleraAltilloB(geo,M,Pt,p);   /* B2, B3 y el caracol S en escalera-altillo.js (compartida con la escena Cocinas, 7/11; S desde el 9/11) */
  /* escaleras al altillo: con el techo T-06 bajando a los costados, la única franja con altura libre está bajo la cumbrera,
     así que todas salen derecho desde la puerta P-34 (centrada bajo la cumbrera) hacia la cocina. Se informa la altura libre mínima. */
  if(p.escAlt&&p.escAlt!=='0'){const v=M.ABERTURAS.find(o=>o.id==='P-34'),xc=1817+(v?v.d+v.w/2:286),HZ=H_ALT,WF=-332.5,dintel=HZ+(v?v.h:178),u=x=>wingZ(x)-14-5;
    const OPT={A:{n:13,go:9,td:24,w:64,alt:true,nom:'paso alternado',fn:'Paso alternado (~66°): se sube de frente, agarrado de los dos pasamanos; cada pie tiene su media huella.'},
               D:{n:13,go:11.6,td:16,w:70,nom:'escalera de barco (60°)',fn:'Escalera de barco: huellas enteras de 16, sin contrahuella; se baja de espaldas.'},
               E:{n:14,go:23,td:25,w:86,nom:'recta (40°)',fn:'Escalera recta normal, cómoda para el uso diario. Es la que más cocina ocupa.'}};
    const o=OPT[p.escAlt];if(o){const R=HZ/o.n,xa=xc-o.w/2,xb=xc+o.w/2,t=[],st=[],rods=[];const yT=WF,yB=WF+(o.n-1)*o.go+o.td;
      for(let i=1;i<o.n;i++){const y0=WF+(o.n-1-i)*o.go,z=i*R;if(o.alt){const lf=i%2;t.push(box(lf?xa:xc,lf?xc:xb,z-4,z,y0,y0+o.td));}else t.push(box(xa,xb,z-4,z,y0,y0+o.td));}
      const sl=Math.atan2(HZ,yB-yT),D=22/Math.cos(sl);/* zancas: canto superior pasa por las narices */
      const zN=y=>HZ*(yB-y)/(yB-yT);const strPts=[[yB,0],[yB-D*Math.cos(sl)*Math.sin(sl)*0+0.01,0],[yT,HZ+4],[yT,HZ+4-D],[yB-(D)/Math.tan(sl),0]];
      /* zanca de canto parejo: borde de arriba paralelo a la línea de narices, mismo alto en todo el largo; corte a nivel en el piso y a plomo en la pared */
      const Uz=y=>zN(y)+6,Dv=D,yU0=yB+(Uz(yB))/(HZ/(yB-yT)),yL0=yB+(Uz(yB)-Dv)/(HZ/(yB-yT));
      for(const [a,b] of [[xa-4,xa],[xb,xb+4]])st.push(prism([[yU0,0],[yT,Uz(yT)],[yT,Uz(yT)-Dv],[Math.min(yL0,yU0-1),0]],a,b,'ZY'));
      for(const x of [xa-2,xb+2]){rods.push(rod([x,zN(yB-12)+90,yB-12],[x,HZ+92,yT+4],2,10),rod([x,0,yB-8],[x,zN(yB-12)+90,yB-12],1.6,8));}
      /* altura libre mínima: sobre cada nariz, a la vertical, hasta el techo (en los bordes de la escalera) o hasta el dintel de la puerta */
      let hmin=1e9;for(let i=1;i<o.n;i++){const y0=WF+(o.n-1-i)*o.go,z=i*R;hmin=Math.min(hmin,Math.min(u(xa),u(xb))-z);}hmin=Math.min(hmin,dintel-HZ);
      Pt('ESC-'+p.escAlt,`ESC-${p.escAlt} · Escalera al altillo, ${o.nom}`,'ep',t,{fn:o.fn+` Ocupa ${f1((o.w+8)/100)} × ${f1((yB-yT)/100)} m frente a la puerta.`,sec:'huellas de 2″',med:`${o.n} alzadas de ${f1(R)} · avance ${f1(o.go)} · altura libre mínima ${f1(hmin/100)} m (la puerta P-34 tiene 1,78)`},{group:'Escalera',tags:['PB','escalera']});
      Pt('ESC-'+p.escAlt+'z',`ESC-${p.escAlt} · zancas`,'cabio',st,{fn:'Zancas de 2″×10″.'},{group:'Escalera',tags:['PB','escalera']});
      Pt('ESC-'+p.escAlt+'r',`ESC-${p.escAlt} · pasamanos`,'acero',rods,{fn:'Pasamanos de caño a ambos lados.'},{group:'Escalera',tags:['PB','escalera']});}}
  /* estructura */
  for(const s of M.ESTRUCTURA){if(s.id==='V-03')continue;
    if(s.id in AO.vigas||s.id in AO.postes||s.id==='CO-8'||s.id===AO.borde.id){if(!p.techos)continue;const u=AO.u,B=AO.borde;
      if(s.id===B.id){const zt=u(B.y0);Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',[box(B.x0,B.x1,zt-20,zt,B.y0,B.y1)],{...base(s),sec:s.sec,med:`${f1((B.x1-B.x0)/100)} m, cara de arriba a +${f1(zt/100)}, libre debajo ${f1((zt-20)/100)} m`},{group:'Techos',tags:['TE','estructura','techos']});}
      else if(s.id in AO.vigas){const x=AO.vigas[s.id];Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',[slabY(x-3.75,x+3.75,[B.y1,u(B.y1)-20],[AO.yT,u(AO.yT)-20],20)]/* de VA-1 a y 0,02, atornillada de costado a la punta de un cabio del quincho */,{...base(s),sec:s.sec,med:`4,7 m, de +${f1(u(AO.yT)/100)} a +${f1(u(B.y1)/100)} (cara de arriba)`},{group:'Techos',tags:['TE','estructura','techos']});}
      else if(s.id in AO.postes){const x=AO.postes[s.id],zt=u(AO.borde.y0)-20;Pt(s.id,`${s.id} · ${s.nombre}`,'col',box(x-5,x+5,0,zt,AO.yP-5,AO.yP+5),{...base(s),sec:s.sec,med:`alto ${f1(zt/100)} m`},{group:'Estructura',tags:['estructura']});}
      else{const g=[];for(const y of AO.correas)g.push(box(AO.xS,AO.xN,u(y+2.5),u(y+2.5)+7.5,y-2.5,y+2.5));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:`${g.length} correas`},{group:'Techos',tags:['TE','estructura','techos']});}
      continue;}
        if(s.id==='CR-1'||s.id==='CR-2'||s.id==='CR-3')continue;
    if(s.id==='CER-2'){if(p.techos){const x0=2515.5,x1=2530.5,D=5,zg=y=>407-(y-581)*(161/360)-1,rz=y=>y<352?255+(y+2)*(252/354)-6:y<690?lin(ROOF.ridge,ROOF.front,y)-6:zg(y);
        const par=(y0,y1)=>{const z0=rz(y0),z1=rz(y1),a=Math.atan2(Math.abs(z1-z0),Math.abs(y1-y0)),d=D/Math.cos(a);return box8([[x0,z0-d,y0],[x1,z0-d,y0],[x1,z1-d,y1],[x0,z1-d,y1],[x0,z0,y0],[x1,z0,y0],[x1,z1,y1],[x0,z1,y1]]);};
        const mont=y=>box(x0,x1,255,rz(y)-D,y-2.5,y+2.5);
        Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',[box(x0,x1,250,255,25,925),par(25,352),par(352,690),par(690,925),mont(352),mont(130),mont(575)],{...base(s),sec:s.sec,med:'tirante 9,0 m · todo 2″×6″ de canto'},{group:'Techos',tags:['TE','estructura','techos']});}continue;}
    if(s.id==='CER-1'){if(p.techos){/* foto 12: todo 2″×6″ con la cara ancha abajo (15 en el espesor de la pared, 5 de alto/ancho visto). Tirante apoyado sobre M-26,
        cortado por la puerta P-34 y sólo donde entra bajo los cabios; un poste a cada lado de la puerta (el derecho llega a la cumbrera) con dintel; un montante más afuera a cada lado. */
        const v=M.ABERTURAS.find(o=>o.id==='P-34'),Y0=-347.5,Y1=-332.5,T=335,u=x=>wingZ(x)-14,vx0=1817+(v?v.d:213),vx1=vx0+(v?v.w:80),vz1=(v?v.s+v.h:417),xr=(497-14-T-5)/(238/332),ta=Math.max(1835,2103-xr),tb=Math.min(2365,2103+xr);
        const post=(xc)=>box8([[xc-2.5,T,Y0],[xc+2.5,T,Y0],[xc+2.5,T,Y1],[xc-2.5,T,Y1],[xc-2.5,u(xc-2.5),Y0],[xc+2.5,u(xc+2.5),Y0],[xc+2.5,u(xc+2.5),Y1],[xc-2.5,u(xc-2.5),Y1]]);
        const dg=(xa,xb)=>box8([[xa,u(xa)-5,Y0],[xb,u(xb)-5,Y0],[xb,u(xb)-5,Y1],[xa,u(xa)-5,Y1],[xa,u(xa),Y0],[xb,u(xb),Y0],[xb,u(xb),Y1],[xa,u(xa),Y1]]);
        Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',[dg(ta,2103),dg(2103,tb),box(ta,vx0-5,T,T+5,Y0,Y1),box(vx1+5,tb,T,T+5,Y0,Y1),post(vx0-2.5),post(vx1+2.5),box(vx0,vx1,vz1,vz1+5,Y0,Y1),post(1932),post(2274)],{...base(s),sec:s.sec,med:`tirante ${f1((tb-ta)/100)} m cortado por la puerta`},{group:'Techos',tags:['TE','estructura','techos']});}continue;}
    if(s.id==='TBL-1')continue;
    if(s.id==='POR-1'||s.id==='VQ-1'){if(!p.techos)continue;const zN=y=>lin([38,283],[352,507],y),zS=y=>lin(ROOF.ridge,ROOF.front,y);
      if(s.id==='POR-1'){const g=[],D=15,uP=y=>lin([38,283],[352,507],y)-2.5,uJ=y=>lin(ROOF.ridge,ROOF.front,y)-2.5;
        const par=(x,y0,y1,u)=>{const z0=u(y0),z1=u(y1),d=D/Math.cos(Math.atan2(Math.abs(z1-z0),Math.abs(y1-y0)));return box8([[x-2.5,z0-d,y0],[x+2.5,z0-d,y0],[x+2.5,z1-d,y1],[x-2.5,z1-d,y1],[x-2.5,z0,y0],[x+2.5,z0,y0],[x+2.5,z1,y1],[x-2.5,z1,y1]]);};
        for(let x=2555;x<=2946;x+=65){g.push(par(x,x<AO.xN?AO.yC:38,352,uP),par(x,352,690,uJ));}/* Maxi 22/11: los que caen sobre T-08 siguen hasta la punta de su viga VT */
        Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:`${g.length/2} cabios continuos, cada 0,65`},{group:'Techos',tags:['TE','estructura','techos']});
        const tb=M.ESTRUCTURA.find(t=>t.id==='TBL-1');if(tb)Pt('TBL-1','TBL-1 · '+tb.nombre,'madera',[slabY(2523,AO.xN,[1,uP(1)],[352,uP(352)],2.5),slabY(AO.xN,2951,[38,uP(38)],[352,uP(352)],2.5),slabY(2523,2951,[352,uJ(352)],[690,uJ(690)],2.5)],{...base(tb),sec:tb.sec,med:'2 faldones'},{group:'Techos',tags:['TE','techos']});}
      else Pt(s.id,`${s.id} · ${s.nombre}`,'madera',[box(2523,2951,235,250,33,43)],{...base(s),sec:s.sec,med:'4,5 m'},{group:'Estructura',tags:['estructura']});continue;}
    if(s.id==='MON-1'){if(p.ep){const g=[];const zc=y=>468+(y+46)*(27/397),under=(x,y)=>{for(let r=32;r<=1332;r+=65)if(Math.abs(r-x)<5)return zc(y);return 478+(y+81)*(29/433);};
      for(let x=XS+30;x<=1300;x+=240)g.push(box8([[x-2.5,367+dEP,-94],[x+2.5,367+dEP,-94],[x+2.5,367+dEP,-79],[x-2.5,367+dEP,-79],[x-2.5,under(x,-94),-94],[x+2.5,under(x,-94),-94],[x+2.5,under(x,-79),-79],[x-2.5,under(x,-79),-79]]));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:`${Math.floor((1300-XS-30)/240)+1} parantes`},{group:'Entrepiso',tags:['EP','estructura']});}continue;}
    if(s.tipo==='columna'){const z0=s.id==='C-05'||s.id==='C-06'?-46:0,z1=s.id==='C-07'?220:s.id==='C-04'?242:s.id==='C-05'||s.id==='C-06'?255:350;const h=s.id==='C-04'?3:s.id==='C-06'?2.25:s.id==='C-03'?6:5.5;/* Maxi 7/11: C-06 de 45 × 45 mm; Maxi 8/11: C-03 de acero, 120 × 120 mm */
      Pt(s.id,`${s.id} · ${s.nombre}`,(s.id==='C-03'||s.id==='C-06')?'acero':'col',box(s.pos[0]-h,s.pos[0]+h,z0,z1,s.pos[1]-h,s.pos[1]+h),{...base(s),sec:s.sec,med:`alto ${f1((z1-z0)/100)} m`},{group:'Estructura',tags:['estructura']});}
    else if(s.id==='V-10'&&p.techos){const g=[];const z3=y=>255+(y+2)*(252/354);for(let x=1398;x<=2503;x+=65){const yv=(x>1771&&x<2442)?4+334*(1-Math.abs(x-2103)/332):28;g.push(slabY(x-2.5,x+2.5,[yv,z3(yv)-13],[352,492],13));}Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:'18 cabios'},{group:'Techos',tags:['TE','estructura','techos']});}
    else if(s.id==='V-11'&&p.techos){const zg=y=>407-(y-581)*(161/360);const tail=x=>965;const g=[];const xs=[];for(let x=1350;x<=2920;x+=130)xs.push(x);xs.push(2946);for(const x of xs)g.push(slabY(x-3,x+3,[581,389],[tail(x),zg(tail(x))-18],17));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:'14 cabios; colas de 0,30 más allá de los paños, hasta el final del quincho'},{group:'Techos',tags:['TE','estructura','techos']});
      /* MEN-1 (Maxi 16/10): ménsula que sale de C-03 y sostiene el último cabio (x 29,46) por debajo, paralela y pegada a él, triangulada con un travesaño horizontal que vuelve a la columna. Tubo de hierro 100 × 40 × 3 mm, 40 de ancho como el cabio */
      /* Maxi 16/10, 2.ª: los dos tramos de 14 de alto (tubo 140 × 40) y el travesaño más arriba: su canto inferior llega a la punta del brazo y su cara de arriba topa contra el lado inferior del brazo (corte en bisel), sin cierre vertical */
      /* Maxi 7/11: el travesaño baja a la altura del riel PV-RT (canto inferior +2,41; desde el 21/11, +2,22 como RA-1) y sigue hacia el oeste hasta 30 cm antes del árbol AR-1, donde apoya en una columna nueva de 45 × 45 mm (C-08); el brazo inclinado sigue bajo el último cabio del quincho hasta la cumbrera y baja del otro lado, bajo el cabio del faldón oeste, hasta el plomo de C-08: una cercha completa en el plano del último cabio */
      {const X0=2944,X1=2948,yA=627,yB=955,inf=y=>zg(y)-18,cs=Math.cos(Math.atan(161/360)),T=14/cs,bd=y=>inf(y)-T,zh=222,yC=AR_C08;
        const yAt=z=>581+(407-z-18-T)*360/161/* donde el lado inferior del brazo baja a la altura z */;
        const zc=ROOF.ridge[1]-100-14,yW=z=>38+314*(z+2.5+dP+TP-283)/224/* brazo oeste: su lado inferior a la altura z */,yE=z=>352+386*(507-(z+2.5+dJ+TJ))/163/* brazo este */;
        const uJ=y=>lin(ROOF.ridge,ROOF.front,y)-2.5,uP=y=>lin([38,283],[352,507],y)-2.5,kJ=Math.cos(Math.atan(163/386)),kP=Math.cos(Math.atan(224/314)),dJ=15/kJ,dP=15/kP,TJ=14/kJ,TP=14/kP;
        const m=[slabY(X0,X1,[yA,bd(yA)],[yB,bd(yB)],T),/* inclinado bajo el cabio de V-11 */
          slabY(X0,X1,[352,uJ(352)-dJ-TJ],[yA,uJ(yA)-dJ-TJ],TJ),/* sigue bajo el último cabio del faldón este hasta la cumbrera */
          slabY(X0,X1,[yC,uP(yC)-dP-TP],[352,uP(352)-dP-TP],TP),/* y baja del otro lado, bajo el cabio del faldón oeste, hasta el plomo de C-08 */
          box(2940,2952,350,bd(yA),627,639),/* suplemento sobre la cabeza de C-03 */
          box8([[X0,zc,yW(zc)],[X1,zc,yW(zc)],[X1,zc,yE(zc)],[X0,zc,yE(zc)],[X0,zc+14,yW(zc+14)],[X1,zc+14,yW(zc+14)],[X1,zc+14,yE(zc+14)],[X0,zc+14,yE(zc+14)]])/* Maxi 8/11: al oeste de C-03 el horizontal sube a 1 m bajo la cumbrera (canto superior +4,07) y va de brazo a brazo, cortado en bisel contra los dos */,box8([[X0,zh,639],[X1,zh,639],[X1,zh,yAt(zh)],[X0,zh,yAt(zh)],[X0,zh+14,639],[X1,zh+14,639],[X1,zh+14,yAt(zh+14)],[X0,zh+14,yAt(zh+14)]])/* soldado a las dos caras de C-03 *//* travesaño horizontal: de C-08 a la punta, en bisel contra el brazo */];
        Pt('MEN-1','MEN-1 · Cercha de C-03 bajo el último cabio','acero',m,{...base({id:'MEN-1',nota:''}),sec:'tubo de hierro 140 × 40 × 3 mm',med:`horizontal quebrado: al este de C-03 a +${f1(zh/100)} (canto inferior, como el riel PV-RT) hasta la punta; al oeste, a 1 m bajo la cumbrera, de brazo a brazo (${f1((yAt(zh)-yC)/100)} m); brazo bajo el último cabio de punta a punta, con la cumbrera a y 3,52`,fn:'Cercha soldada en el plano del último cabio: el brazo inclinado va pegado bajo el cabio desde la cola del techo de vidrio, pasa sobre C-03, sube hasta la cumbrera y baja del otro lado hasta la columna C-08; el horizontal va quebrado: al este de C-03, a la altura del riel PV-RT hasta la punta del brazo, donde topa en bisel; al oeste, a 1 m bajo la cumbrera, de brazo a brazo (Maxi 8/11).'},{group:'Estructura',tags:['TE','estructura']});
        Pt('C-08','C-08 · Columna de la cercha junto al árbol','acero',[box(2946-2.25,2946+2.25,3,uP(yC)-dP-TP,yC-2.25,yC+2.25)],{...base({id:'C-08',nota:'Maxi 7/11: a 30 cm del tronco de AR-1.'}),sec:'tubo de hierro 45 × 45 mm',med:`alto ${f1((uP(yC)-dP-TP)/100)} m`},{group:'Estructura',tags:['estructura']});}
      const th=Math.atan2(161,360);for(const [cid,cy] of [['CR-1',808],['CR-2',692],['CR-3',925]]){const cd=M.ESTRUCTURA.find(t=>t.id===cid);const cg=new THREE.BoxGeometry(2951-1347,17,6);cg.translate((1347+2951)/2,0,0);cg.rotateX(th);cg.translate(0,zg(cy)-8.5*Math.cos(th),cy-8.5*Math.sin(th));Pt(cid,`${cid} · ${cd.nombre}`,'cabio',[cg],{...base(cd),sec:cd.sec,med:'16,3 m'},{group:'Techos',tags:['TE','estructura','techos']});}}
    else if(s.id==='VM-1'){/* tubo 10×20 bajo los tirantes del entrepiso, empotrado en M-17 (Maxi 19/10) */const g=[box(1183,1333,220+dEP,240+dEP,340,350)];const x0=1183,x1=1333;Pt(s.id,`${s.id} · ${s.nombre}`,'acero',g,{...base(s),sec:s.sec,med:`${((x1-1198)/100).toFixed(2).replace('.',',')} m libres + empotramiento en M-17`},{group:'Estructura',tags:['estructura','EP']});}
    else if(s.id==='RA-1'){Pt(s.id,`${s.id} · ${s.nombre}`,'acero',[box(1353,2523,222,232,913,937)],{...base(s),sec:s.sec,med:'11,9 m'},{group:'Estructura',tags:['estructura']});}
    else if(s.id==='W-1'){Pt(s.id,`${s.id} · ${s.nombre}`,'acero',[box(1342,2951,350,370,628,632),box(1342,2951,350,353,622,638),box(1342,2951,367,370,622,638)]/* Maxi 23/11: el W va sólo del extremo norte hasta el final de la galería (C-01); el resto se sacó */,{...base(s),sec:s.sec,med:'16,09 m'},{group:'Estructura',tags:['estructura']});}
    else if(s.tipo==='parante-ep'&&p.ep&&DORM_CC(p)&&DORM_J_(p).some(d=>s.a[0]>d.xl-10&&s.a[0]<d.xr+10)){/* con el dormer corrido el frente es el del dormer: los parantes de la franja quedarían delante del vidrio o atravesando la chapa */}
    else if(s.tipo==='parante-ep'&&p.ep){/* parante de 2″×6″ entre ventanas, canto chico hacia afuera y adentro (Maxi) */const x=s.a[0],y=s.a[1],z0=s.z||261+dEP,zt=lin([352,490],[684,350],Math.min(y,684))-2;
      Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',[box(x-2.5,x+2.5,z0,zt,y+17.5-15,y+17.5)],{...base(s),sec:s.sec},{group:'Entrepiso',tags:['EP','aberturas']});}
    else if(s.tipo==='ventana-ep'&&p.ep&&DORM_CC(p)&&(['VE-1','VE-2','VE-3'].includes(s.id)||(p.dormers==='cg'&&s.id==='VE-4'))){/* con el dormer corrido, la franja baja queda integrada a sus ventanas (Maxi 14/10) */}
    else if(s.tipo==='ventana-ep'&&p.ep){/* franja del entrepiso al jardín: contramarco fijo y hoja proyectante que abre hacia afuera, con amortiguadores */
      const x0=s.a[0],x1=s.b[0],y=s.a[1],z0=s.z||261+dEP,zt=lin([352,490],[684,350],Math.min(y,684))-2,f=6,yo=y+17.5-6;
      Pt(s.id+'m',`${s.id} · contramarco de roble`,'roble',[box(x0,x1,z0,z0+f,yo-4,yo+4),box(x0,x1,zt-f,zt,yo-4,yo+4),box(x0,x0+f,z0,zt,yo-4,yo+4),box(x1-f,x1,z0,zt,yo-4,yo+4)],{fn:'Contramarco fijo de madera color roble.',sec:'roble 6 cm'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});
      const ang=(LUZ[s.id]||0)*Math.PI/180,hy=yo+4,hz=zt-f,M4=new THREE.Matrix4().makeTranslation(0,hz,hy).multiply(new THREE.Matrix4().makeRotationX(-ang)).multiply(new THREE.Matrix4().makeTranslation(0,-hz,-hy));HINGE[s.id]={y:hy,z:hz,s:-1,max:100,parts:[s.id+'h',s.id],dm:s.id+'d',ang:LUZ[s.id]||0};
      const sa=x0+f+.5,sb=x1-f-.5,za=z0+f+.5,zb=zt-f-.5,h=5,bx=(xa,xb,ya,yb)=>box(xa,xb,ya,yb,yo-2,yo+3).applyMatrix4(M4);
      Pt(s.id+'h',`${s.id} · hoja proyectante`,'roble',[bx(sa,sa+h,za,zb),bx(sb-h,sb,za,zb),bx(sa,sb,zb-h,zb),bx(sa,sb,za,za+h)],{fn:'Hoja de roble que cuelga de arriba y se proyecta hacia afuera. Arrastrala hacia arriba para abrirla y hacia abajo para cerrarla.',sec:'roble 5 cm'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});
      Pt(s.id,`${s.id} · ${s.nombre}`,'glass',[box(sa+h,sb-h,za+h,zb-h,yo,yo+1).applyMatrix4(M4)],{...base(s),sec:'proyectante',med:`${f1((x1-x0)/100)} × ${f1((zt-z0)/100)} m`},{...ex(s),group:'Entrepiso',tags:['EP','aberturas'],opt:{noEdges:true}});
      if(ang>.01){const dm=[];for(const xd of [sa+3,sb-3]){const p0=new THREE.Vector3(xd,za+(zb-za)*.2,yo-4);const p1=new THREE.Vector3(xd,za+(zb-za)*.5,yo+3).applyMatrix4(M4);dm.push(rod(p0.toArray(),p1.toArray(),1,8));}
        Pt(s.id+'d',`${s.id} · amortiguadores`,'acero',dm,{fn:'Pistones a gas que sostienen la hoja abierta.'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});}}
    else if(s.tipo==='ventana-gal'&&p.ep){/* galería sobre el patio (Maxi, 13/10): entre montantes, sobre el parapeto, un solo paño proyectante que abre hacia afuera (hacia el patio, −y), con amortiguadores */
      const x0=s.a[0],x1=s.b[0],z0=s.z||367+dEP,zt=478+(-94+81)*(29/433)-2,f=5,yo=-90;/* contramarco: de y −94 (cara de afuera de los montantes) a −86 */
      Pt(s.id+'m',`${s.id} · contramarco`,'roble',[box(x0,x1,z0,z0+f,yo-4,yo+4),box(x0,x1,zt-f,zt,yo-4,yo+4),box(x0,x0+f,z0,zt,yo-4,yo+4),box(x1-f,x1,z0,zt,yo-4,yo+4)],{fn:'Contramarco fijo entre montantes, sobre la tapa del parapeto.',sec:'roble 5 cm'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});
      const ang=(LUZ[s.id]||0)*Math.PI/180,hy=yo-4,hz=zt-f,M4=new THREE.Matrix4().makeTranslation(0,hz,hy).multiply(new THREE.Matrix4().makeRotationX(ang)).multiply(new THREE.Matrix4().makeTranslation(0,-hz,-hy));HINGE[s.id]={y:hy,z:hz,s:1,max:100,parts:[s.id+'h',s.id],dm:s.id+'d',ang:LUZ[s.id]||0};
      const sa=x0+f+.5,sb=x1-f-.5,za=z0+f+.5,zb=zt-f-.5,h=5,bx=(xa,xb,ya,yb)=>box(xa,xb,ya,yb,yo-3,yo+2).applyMatrix4(M4);
      Pt(s.id+'h',`${s.id} · hoja proyectante`,'roble',[bx(sa,sa+h,za,zb),bx(sb-h,sb,za,zb),bx(sa,sb,zb-h,zb),bx(sa,sb,za,za+h)],{fn:'Hoja de un paño que cuelga de bisagras arriba (cara de afuera) y se proyecta hacia el patio. Arrastrala hacia arriba para abrirla.',sec:'roble 5 cm'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});
      Pt(s.id,`${s.id} · ${s.nombre}`,'glass',[box(sa+h,sb-h,za+h,zb-h,yo-1,yo).applyMatrix4(M4)],{...base(s),sec:'proyectante de un paño',med:`${f1((x1-x0)/100)} × ${f1((zt-z0)/100)} m`},{...ex(s),group:'Entrepiso',tags:['EP','aberturas'],opt:{noEdges:true}});
      if(ang>.01){const dm=[];for(const xd of [sa+3,sb-3]){const p0=new THREE.Vector3(xd,za+(zb-za)*.2,yo+4);const p1=new THREE.Vector3(xd,za+(zb-za)*.5,yo-3).applyMatrix4(M4);dm.push(rod(p0.toArray(),p1.toArray(),1,8));}
        Pt(s.id+'d',`${s.id} · amortiguadores`,'acero',dm,{fn:'Pistones a gas que sostienen la hoja abierta.'},{group:'Entrepiso',tags:['EP','aberturas',s.id]});}}
    else if(s.id==='CIE-1'&&p.ep){const zu=y=>478+(y+81)*(29/433)-.5;const gl=box8([[XS-1,367+dEP,-96],[XS+1,367+dEP,-96],[XS+1,367+dEP,7.5],[XS-1,367+dEP,7.5],[XS-1,zu(-96),-96],[XS+1,zu(-96),-96],[XS+1,zu(7.5),7.5],[XS-1,zu(7.5),7.5]]);
      Pt(s.id,`${s.id} · ${s.nombre}`,'chapa',[box(XS-2,XS,240+dEP,367+dEP,-98,7.5)],{...base(s),sec:s.sec,med:'1,05 de chapa + ventana hasta el techo'},{...ex(s),group:'Entrepiso',tags:['EP','estructura']});
      Pt('CIE-1v','CIE-1 · ventana','glass',[gl],{fn:'Ventana sobre el parapeto, del alto de la baranda hasta el techo.'},{group:'Entrepiso',tags:['EP','aberturas','CIE-1'],opt:{noEdges:true}});
      Pt('CIE-1m','CIE-1 · marco de roble','roble',[box(XS-2.5,XS+2.5,367+dEP,372+dEP,-96,7.5),box(XS-2.5,XS+2.5,367+dEP,zu(-96),-96,-91),box(XS-2.5,XS+2.5,367+dEP,zu(7.5),2.5,7.5)],{fn:'Marco de la ventana del extremo sur.'},{group:'Entrepiso',tags:['EP','aberturas','CIE-1']});}
    else if(s.id==='CIE-2'&&p.ep){const zu=y=>478+(y+81)*(29/433)-.5;const ch=M.CHIMENEAS.find(c=>c.id==='CH-1'),xc=ch?ch.pos[0]-ch.w/2:1332.5,yc=ch?ch.pos[1]-ch.dp/2:40;Pt(s.id,`${s.id} · ${s.nombre}`,'chapa',[box8([[xc-2,240+dEP,-98],[xc,240+dEP,-98],[xc,240+dEP,yc],[xc-2,240+dEP,yc],[xc-2,zu(-98),-98],[xc,zu(-98),-98],[xc,zu(yc),yc],[xc-2,zu(yc),yc]]),box(1323,xc,240+dEP,H_EP,-98,-77)],{...base(s),sec:s.sec,med:'del piso de la galería al techo'},{...ex(s),group:'Entrepiso',tags:['EP','estructura']});}
    else if(s.id==='BAR-1'&&p.ep){Pt(s.id,`${s.id} · ${s.nombre}`,'chapa',[box(XS,1323,240+dEP,367+dEP,-98,-96)],{...base(s),sec:s.sec,med:'13,2 m · 1,05 de alto'},{...ex(s),group:'Entrepiso',tags:['EP','estructura']});Pt('BAR-1i','BAR-1 · cara interior de fenólico y tapa','ep',[box(XS,1323,H_EP,367+dEP,-79,-77),box(XS,1323,367+dEP,370+dEP,-94,-75)],{fn:'Fenólico del lado de la galería y tabla de remate sobre el parapeto.',sec:'fenólico 18 mm · tapa 2″×8″'},{group:'Entrepiso',tags:['EP','estructura','BAR-1']});}
    else if(s.id==='TIR-1'&&p.ep){const g=[];const yEnd=x=>x<=993?690:x<=1318?(p.dormers==='cg'?690:620):YEDGE;for(let x=65+61*Math.ceil((XS+5)/61);x<=1410;x+=61)g.push(box(x-2.5,x+2.5,240+dEP,260+dEP,25,yEnd(x)));if(p.dormers==='cg')g.push(box(1334,1339,240+dEP,260+dEP,603,690));/* Maxi 22/11: con el volado del estudio los tirantes siguen hasta y 6,90, y uno corto de borde en x 13,365 (apoyado en M-07) lleva la columna C-13 *//* tirante de borde bajo el canto del voladizo, al ras de la cara norte de ESC-ZE2 (Maxi) */g.push(box(1437,1442,240+dEP,260+dEP,25,YEDGE));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:`${Math.floor((1499-132)/61)+1} tirantes; terminan dentro de la fachada (M-05 / M-07)`},{group:'Entrepiso',tags:['EP','estructura']});
      /* Maxi 3/12: cenefa que tapa las cabezas de los tirantes del volado del estudio (sobre la fachada retranqueada M-07), al ras de la punta de los tirantes y debajo de la solera del frente; vuelve por el costado norte */
      if(p.dormers==='cg')Pt('CEN-1','CEN-1 · Cenefa del volado del estudio','cabio',[box(968.5,1341.5,243,266,690,692.5),box(1339,1341.5,243,266,637.5,690)],{fn:'Tabla de 1″ × 10″ (2,5 × 23) clavada a la punta de los tirantes del volado del estudio, de la esquina de la fachada al jardín hasta la punta norte, y vuelta por el costado norte hasta la fachada retranqueada. Tapa las cabezas de los tirantes; arriba llega a la solera del frente.',sec:'tabla 1″ × 10″ (2,5 × 23)',med:`${((1341.5-968.5)/100).toFixed(2).replace('.',',')} + ${((690-637.5)/100).toFixed(2).replace('.',',')} m`},{group:'Entrepiso',tags:['EP','terminaciones']});
      /* Maxi 3/12: «tapá estos tirantes con machimbre de cielorraso, ½″ × 4″»: cielorraso bajo los tirantes del volado, de M-06 a la cenefa del costado norte y de M-07 a la cenefa del frente */
      if(p.dormers==='cg'){const zc=240+dEP;Pt('CIE-3','CIE-3 · Cielorraso del volado del estudio','cabio',[box(1010.5,1339,zc-1.27,zc,637.5,690)],{fn:'Machimbre de cielorraso de ½″ × 4″ (1,27 × 10,2) clavado bajo los tirantes del volado del estudio, tablas a lo largo de la fachada (x), clavado a cada tirante con clavo sin cabeza en el macho. De la cara de M-06 hasta la cenefa del costado norte, y de la cara de M-07 hasta la cenefa del frente; la cenefa lo tapa de canto.',sec:'machimbre ½″ × 4″ (1,27 × 10,2)',med:`${((1339-1010.5)/100).toFixed(2).replace('.',',')} × ${((690-637.5)/100).toFixed(2).replace('.',',')} m = ${((1339-1010.5)*(690-637.5)/1e4).toFixed(2).replace('.',',')} m²`},{group:'Entrepiso',tags:['EP','terminaciones']});}}
    else if(s.id==='COS-1'&&p.ep){const g=[];for(let x=30+61*Math.ceil(XS/61);x<=1300;x+=61)g.push(box(x-2.5,x+2.5,246+dEP,260+dEP,-95,100));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:`${Math.floor((1300-30-61*Math.ceil(XS/61))/61)+1} tirantes`},{group:'Entrepiso',tags:['EP','estructura']});}
    else if(s.id==='MON-1'&&p.ep){const g=[];for(let x=30+61*Math.ceil(XS/61);x<=1300;x+=61)g.push(box(x-2.5,x+2.5,H_EP,roofZ(-82,0)-8,-82,-77));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec},{group:'Entrepiso',tags:['EP','estructura']});}
    else if(s.id==='CAB-2'&&p.techos){const g=[];const zc=y=>468+(y+46)*(27/397),yE=-124;for(let x=32+65*Math.ceil((XS-5)/65);x<=1332;x+=65)g.push(slabY(x-2.5,x+2.5,[yE,zc(yE)],[351,495],7));Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:'21 cabios'},{group:'Techos',tags:['TE','estructura','techos']});}
    else if(s.id==='CAB-3'&&p.techos){const g=[],rb=y=>lin([352,490],[684,350],y),LUs=M.TECHOS.filter(l=>/^LU-/.test(l.id)&&!DORM_SKIP(p).includes(l.id)),LU=LUs.map(l=>{const xs=l.poly.map(q=>q[0]),ys=l.poly.map(q=>q[1]);return [Math.min(...xs)-6,Math.max(...xs)+6,Math.min(...ys)-6,Math.max(...ys)+6];});
      if(DORM_ON(p))for(const d of DORM_J_(p))LU.push([d.xl+3,d.xr-3,300,760]);/* los cabios del medio se sacan enteros: los reemplaza el dormer */
      for(let x=32+65*Math.ceil((XS-5)/65);x<=1332;x+=65){let segs=[[352,684]];for(const [a,b,c,d] of LU)if(x+2.5>a&&x-2.5<b)segs=segs.flatMap(([u,v])=>d<=u||c>=v?[[u,v]]:[[u,c],[d,v]].filter(([p,q])=>q-p>5));for(const [u,v] of segs)g.push(slabY(x-2.5,x+2.5,[u,rb(u)],[v,rb(v)],12));}
      LU.forEach(([a,b,c,d],i)=>{if(!LUs[i]||['LU-1','LU-2'].includes(LUs[i].id))return;/* Maxi: sin cabezales en LU-1 y LU-2 */const xa=32+65*Math.floor((a-32)/65)-2.5,xb=32+65*Math.ceil((b-32)/65)+2.5;Pt(LUs[i].id+'k',`${LUs[i].id} · cabezales`,'cabio',[slabY(xa,xb,[c-5,rb(c-5)],[c,rb(c)],12),slabY(xa,xb,[d,rb(d)],[d+5,rb(d+5)],12)],{fn:`Cabezales arriba y abajo del agujero de ${LUs[i].id}: reciben los cabios de CAB-3 que se cortaron para la lucarna y descargan en los cabios enteros de cada lado.`,sec:'misma sección que los cabios',med:`${f1((xb-xa)/100)} m c/u`},{group:'Techos',tags:['TE','estructura','techos',LUs[i].id]});});Pt(s.id,`${s.id} · ${s.nombre}`,'cabio',g,{...base(s),sec:s.sec,med:'21 cabios'},{group:'Techos',tags:['TE','estructura','techos']});}}

  /* ---------- cabios que faltaban (Maxi 14/10, fotos 10 y 13): living (los dos faldones) y ala, cada 65 como CAB-2/CAB-3, y limahoyas ---------- */
  if(p.techos){const TEc={group:'Techos',tags:['TE','estructura','techos']};const rb=y=>lin([352,490],[684,350],y),z3=y=>255+(y+2)*(252/354);
    const yv=x=>x<2103?4+(x-1771)*(334/332):4+(2442-x)*(334/339);
    /* faldón al jardín sobre el living (sigue a CAB-3) */const g4=[];for(let x=32+65*Math.ceil((1340-32)/65);x<=2520;x+=65)g4.push(slabY(x-2.5,x+2.5,[352,rb(352)],[684,rb(684)],12));
    Pt('CAB-4','CAB-4 · Cabios del faldón al jardín sobre el living','cabio',g4,{fn:'Cabios cada 65 de la cumbrera al alero, como CAB-3; a la vista desde el living con el machimbre encima (foto 13).',sec:'5 × 12 cada 65',med:`${g4.length} cabios`},TEc);
    /* faldón al patio sobre el living: entre x 17,71 y 24,42 los corta la limahoya del techo del ala */const g5=[];for(let x=1330;x<=2520;x+=65){const y0=(x>1771&&x<2442)?Math.max(-2,yv(x)):-2;if(352-y0<20)continue;g5.push(slabY(x-2.5,x+2.5,[y0,z3(y0)-12],[352,z3(352)-12],12));}
    Pt('CAB-5','CAB-5 · Cabios del faldón al patio sobre el living','cabio',g5,{fn:'Cabios cada 65 del alero del patio a la cumbrera; entre el ala y el living mueren contra las limahoyas.',sec:'5 × 12 cada 65',med:`${g5.length} cabios`},TEc);
    /* techo a dos aguas del ala: cabios a lo ancho (en x), cada 65 a lo largo; en el tramo de la limahoya van de la limahoya a la cumbrera */
    const g6=[],D=DORM_A,alt=DORM_ALT(p),seg=(y,x0,x1)=>{if(x1-x0>15)g6.push(slabX(y-2.5,y+2.5,[x0,wingZ(x0)-12],[x1,wingZ(x1)-12],12));};
    for(let y=-825;y<336;y+=65){const xl=y>4?1771+(y-4)*(332/334):1771,xr=y>4?2442-(y-4)*(339/334):2442;seg(y,xl,2098);
      if(alt&&y>D.y0-12&&y<D.y1+12){seg(y,2108,D.x0);seg(y,D.xf+5,xr);}else seg(y,2108,xr);}
    Pt('CAB-6','CAB-6 · Cabios del techo del ala (dos aguas)','cabio',g6,{fn:'Cabios cada 65 a los dos lados de la cumbrera CU-2; entre la cocina y el living llegan a las limahoyas. Medidas supuestas iguales al resto (5 × 12): verificar en obra.',sec:'5 × 12 cada 65 (supuesto)',med:`${g6.length} tramos`},TEc);
    const lim=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L*4,ny=dx/L*4,za=z3(a[1])-20,zb=z3(b[1])-20;return box8([[a[0]+nx,za,a[1]+ny],[a[0]-nx,za,a[1]-ny],[b[0]-nx,zb,b[1]-ny],[b[0]+nx,zb,b[1]+ny],[a[0]+nx,za+20,a[1]+ny],[a[0]-nx,za+20,a[1]-ny],[b[0]-nx,zb+20,b[1]-ny],[b[0]+nx,zb+20,b[1]+ny]]);};
    Pt('LIM-1','LIM-1 · Limahoyas del living y el ala','cabio',[lim([1771,4],[2103,338]),lim([2442,4],[2103,338])],{fn:'Las dos vigas en diagonal donde se encuentran el faldón al patio del living y el techo del ala (foto 13): reciben los cabios cortados de los dos techos.',sec:'8 × 20'},TEc);}
  /* ---------- dormers: un agua, con su esqueleto ---------- */
  if(p.techos&&DORM_ON(p)){const TE={group:'Techos',tags:['TE','techos','dormers']};
    const wYZ=(x0,x1,y0,y1,zb,zt)=>box8([[x0,zb(y0),y0],[x1,zb(y0),y0],[x1,zb(y1),y1],[x0,zb(y1),y1],[x0,zt(y0),y0],[x1,zt(y0),y0],[x1,zt(y1),y1],[x0,zt(y1),y1]]);
    const wXZ=(y0,y1,x0,x1,zb,zt)=>box8([[x0,zb(x0),y0],[x1,zb(x1),y0],[x1,zb(x1),y1],[x0,zb(x0),y1],[x0,zt(x0),y0],[x1,zt(x1),y0],[x1,zt(x1),y1],[x0,zt(x0),y1]]);
    const RT=y=>lin(ROOF.ridge,ROOF.front,y)+6,rb=y=>lin([352,490],[684,350],y),T4=Math.tan(4*Math.PI/180);
    for(const d of DORM_J_(p)){const {xa,xb,xl,xr}=d,DT=y=>502-(y-352)*T4,DU=y=>DT(y)-15,YF=d.yf??690,YT=d.yt??YF,Z0=d.integrada?H_EP:350,zw0=d.zw0??(d.integrada?H_EP+6:362),VT=DU(YF),VB=VT-15,SA=VB-5,zw1=d.integrada?SA-1:445,/* Maxi 01/12: en el corrido la ventana llega a 1 cm de la solera alta, bajo su 2″×6″ */zwt=d.zwt??(d.integrada?348:405),W2=d.ventanas||[[xa+15,xb-15]];
      const es=[],ch=[],gl=[],mk=[],tc=[],fl=[];const pt0=xa-7.5<=XS+5,sA=!!d.sinA,yB0=d.latB0??352,fx0=pt0?XS+35:sA?xl:xa-7.5,cxa=sA?xl:xa-9,rxb=d.latB0?xr+1.5:null;/* sA: sigue otro dormer a la izquierda (sin lateral); latB0: a la derecha sigue otro más corto, el lateral sólo cubre el escalón y apoya en el retorno M-06 *//* Maxi 28/10: si llega a la pared del fondo, M-04 sube hasta los cabios y hace de lateral: sin cabio doble, lateral ni chapa de ese lado, y el frente arranca en la cara de adentro del muro */
      /* 1 · cabios dobles a cada lado (al existente se le atornilla uno nuevo) y cabezal doble contra la cumbrera */
      for(const [x,y0] of [...(pt0||sA?[]:[[xl+5,352]]),...(d.latB0?[]:[[xr-5,352]])]){const y1=Math.min(684,YF+25);es.push(slabY(x-2.5,x+2.5,[y0,rb(y0)],[y1,rb(y1)],12));}
      es.push(box(xl+7.5,xr-7.5,rb(352),rb(352)+12,352,362));
      /* 2 · frente: solera baja sobre la viga de borde de la fachada, montantes de 2″×4″ cada 40, dintel doble y solera alta doble */
      /* Maxi 01/12 («Sí, armalo así»): en el corrido el frente es de 12 de fondo: solera baja 2″×5″ acostada sobre el entrepiso, parantes dobles de 2″×5″ de canto en cada separación entre ventanas,
         solera alta 2″×5″ acostada corrida bajo el 2″×6″ parado que Maxi ya puso bajo los cabios (la viga del frente). Donde caen las paredes del baño no van parantes; en las puntas, las columnas */
      const vf=[];
      /* Maxi 8/12 («la estructura es el marco»): con las 4 corredizas, las soleras corridas hacen de umbral y cabezal de todas las ventanas y los postes dobles, todos del mismo largo, de costado: van como piezas FRE-* y VJk-PD/PI, no en el esqueleto */const FREN=!!(d.corrVJ&&d.corrVJ.length),FRB0=Z0+3.8,FRB1=VB-3.8;
      if(d.integrada){if(!FREN)es.push(box(fx0,xb+7.5,Z0,Z0+5,YF-7,YF+5),box(fx0,xb+7.5,SA,VB,YF-7,YF+5));vf.push(box(fx0,xb+7.5,VB,VT,YF,YF+5));
        if(!FREN)for(let i=0;i+1<W2.length;i++){const g0=W2[i][1],g1=W2[i+1][0],xc=(g0+g1)/2;if((d.postes||[]).some(m=>Math.abs(m-xc)<8))continue;if(g1-g0>14){/* Maxi 3/12: columna ancha: un parante doble a cada lado del vano y la pared (o un relleno) en el medio */es.push(box(g0+1,g0+11,Z0+5,SA,YF-7,YF+5),box(g1-11,g1-1,Z0+5,SA,YF-7,YF+5));if(g1-g0>30)es.push(box(g0+11,g1-11,Z0+5,SA,YF+3,YF+5));continue;}es.push(box(g0+1,xc,Z0+5,SA,YF-7,YF+5),box(xc,g1-1,Z0+5,SA,YF-7,YF+5));}}
      else{es.push(box(fx0,xb+7.5,Z0,Z0+5,YF-7,YF+5),box(fx0,xb+7.5,DU(YF)-10,DU(YF),YF-7,YF+5));for(const [xw0,xw1] of W2)es.push(box(xw0-5,xw1+5,zw1,zw1+15,YF-7,YF+5));}
      for(const xp of d.postes||[])es.push(box(xp-5,xp+5,H_EP,rb(357),352,362));/* postes bajo el cabezal largo, sobre los tabiques */
      for(const c of d.cols||[]){const ct=d.integrada?(FREN?FRB1:SA):DU(YF)-10;Pt(c.id,`${c.id} · ${c.nombre}`,'acero',[box(c.x[0],c.x[1],c.z0,ct,c.y[0],c.y[1])],{fn:'Puesta en obra (Maxi 13/11). Sostiene la punta del frente del dormer, bajo la solera alta.',sec:c.sec,med:`alto ${f1((ct-c.z0)/100)} m`},{group:'Estructura',tags:['estructura','dormers']});}
      const sx=d.integrada?[]:(d.cols||[]).some(c=>Math.abs(c.x[0]-fx0)<1)?[]:[fx0];if(!d.integrada){for(let x=xa;x<xb;x+=40)if(x>=fx0+5)sx.push(x);if(!(d.cols||[]).some(c=>c.x[0]<xb+7.5&&c.x[1]>xb+2.5))sx.push(xb+2.5);}
      for(const x of sx){const inW=W2.some(([xw0,xw1])=>x>xw0-5&&x<xw1);if(!inW)es.push(box(x,x+5,Z0+5,DU(YF)-10,YF-7,YF+5));else es.push(box(x,x+5,Z0+5,zw0-5,YF-7,YF+5),box(x,x+5,zw1+15,DU(YF)-10,YF-7,YF+5));}
      if(!d.integrada)for(const [xw0,xw1] of W2)es.push(box(xw0-10,xw0-5,Z0+5,zw1,YF-7,YF+5),box(xw1+5,xw1+10,Z0+5,zw1,YF-7,YF+5),box(xw0-5,xw1+5,zw0-5,zw0,YF-7,YF+5));
      /* 3 · laterales: solera inclinada sobre el cabio doble, montantes cada 40 hasta los cabios del dormer */
      for(const [x,y0,zf] of [...(pt0||sA?[]:[[xa-7.5,362,y=>rb(y)+12]]),[xb+2.5,Math.max(362,yB0),d.latB0?(()=>362):(y=>rb(y)+12)]]){es.push(wYZ(x,x+5,y0,YF-7,zf,y=>zf(y)+5));for(let y=y0+38;y<YF-10;y+=40){const zb=zf(y)+5,zt=DU(y);if(zt-zb>8)es.push(box(x,x+5,zb,zt,y-2.5,y+2.5));}}
      /* 4 · cabios del dormer 2″×6″ cada ~50, del cabezal al frente con su alero (25; el corrido hasta la galería 75: Maxi 10/11 «en la realidad tiene unos 50 cm más hacia el jardín») */
      const AL=d.alero??25;
      const nr=Math.max(2,Math.round((xb-xa)/50));for(let i=0;i<=nr;i++){const x=xa-5+(xb-xa+10)*i/nr;es.push(slabY(x-2.5,x+2.5,[357,DU(357)],[YT+AL,DU(YT+AL)],15));}
      /* 5 · machimbre, aislación y chapa (4°), babetas y cupertina */
      const punta=xa-7.5<=XS+5,xt0=punta?XS-43:xa-15;/* Maxi 15/10: si el dormer llega a la pared del fondo, su chapa vuela como el alero del hastial (x −0,43) y no queda una tira de faldón al costado */
      tc.push(slabY(sA?xl+1.5:xt0,rxb??xb+15,[350,DT(350)+3],[YT+AL+5,DT(YT+AL+5)+3],3));es.push(slabY(punta?XS-40:sA?xl+1.5:xa-12,rxb??xb+12,[352,DT(352)],[YT+AL+3,DT(YT+AL+3)],2.5));
      const latW=[];for(const [x0,x1,y0,zf] of [...(pt0||sA?[]:[[xa-9,xa-7.5,352,RT]]),[xb+7.5,xb+9,yB0,d.latB0?(()=>362):RT]])(d.madera&&d.latB0&&x0>xa?latW:ch).push(wYZ(x0,x1,y0,YF+5,zf,DT));/* Maxi 6/11: el cierre del escalón queda a la vista: de madera */
      const cf=d.madera?[...latW]:ch;cf.push(box(cxa,xb+9,Z0,zw0,YF+5,YF+6.5),box(cxa,xb+9,zw1,DT(YF+6),YF+5,YF+6.5));{let px=cxa;for(const [xw0,xw1] of W2){if(xw0-px>1)cf.push(box(px,xw0,zw0,zw1,YF+5,YF+6.5));px=xw1;}if(xb+9-px>1)cf.push(box(px,xb+9,zw0,zw1,YF+5,YF+6.5));}
      if(d.madera)Pt(d.id+'r',`${d.id} · frente de madera`,'roble',cf,{fn:'Frente del dormer en madera (Maxi 6/11: madera y vidrio nada más): montantes de 12 entre paños, faja baja sobre el entrepiso y faja alta hasta el techo.',sec:'tabla de roble sobre fenólico'},{...TE});
      for(const [x0,x1] of [...(punta||sA?[]:[[xa-14,xa-9]]),...(d.latB0?[]:[[xb+9,xb+14]])])fl.push(wYZ(x0,x1,352,YF,RT,y=>RT(y)+10));fl.push(box(punta?XS-43:sA?xl+1.5:xa-12,rxb??xb+12,DT(YT+AL+5)-2,DT(YT+AL+5)+4,YT+AL+4,YT+AL+6));
      /* 6 · ventana: paño fijo arriba y hoja proyectante abajo, marco de roble */
      /* Maxi 13/11, alternativa: en los dormitorios (no el baño) la abertura entera es una puerta corrediza de 2 paños, con baranda por fuera (no hay balcón) */
      const CORR=([xw0,xw1])=>p.dmVent==='corr'&&d.id==='DM-C'&&!(xw0>=360&&xw1<=580),cH=[],cV=[],cB=[],cR=[],cvE=[],cvI=[],cmI=[],VJ=[];/* VJ: piezas sueltas de las ventanas al jardín (Maxi 2/12: «decime a dónde voy a encontrar el 3D de las piezas»), secciones reales */const VQ=3.8,VR=1.9,VMD=11.4,mmV=v=>Math.round(v*10).toLocaleString('es-AR'),OPS={reb:'rebaje de 19 × 38 en las dos puntas, en todo el fondo de la pieza',rec:'corte recto, sin rebaje'};
      for(const [xw0,xw1] of W2){const m0=CORR([xw0,xw1])?YF-2:d.integrada?YF-7:YF+1,m1=d.integrada&&!CORR([xw0,xw1])?YF+5:YF+6;if(d.integrada)(globalThis.__ventanas=globalThis.__ventanas||[]).push({dormer:d.id,k:W2.findIndex(w=>w[0]===xw0)+1,xw0,xw1,zw0,zw1,zwt,YF,m0,m1,corr:CORR([xw0,xw1]),mov:!d.moviles||d.moviles.includes(W2.findIndex(w=>w[0]===xw0)+1),H_EP,SA,VB});/* para el despiece (Maxi 2/12) *//* Maxi 01/12: en el dormer corrido, marco de eucalipto 2″×5″ de canto (antes 2″×6″): 5 a la vista, 12 de fondo, al ras de los parantes del frente por los dos lados *//* Maxi 2/12: esquinas a rebajo simple (modelo de referencia en el chat de la unión): travesaños pasantes con un rebaje de la mitad de su alto (19 mm) por el largo del espesor del parante (38 mm) en cada punta, en todo el fondo; parantes con corte recto, apoyados en el fondo del rebaje; 3 tornillos 5 × 70 por esquina desde la cara de afuera del travesaño */
        const kV=W2.findIndex(w=>w[0]===xw0)+1,VI=`VJ${kV}`,mr0=YF+5-VMD,mr1=YF+5,mov=!d.moviles||d.moviles.includes(kV);
        const FRV=FREN&&d.corrVJ.includes(kV),FB0=Z0+VQ,FB1=VB-VQ;/* FRV: el marco de esta ventana es el frente (soleras FRE-SB/SA y postes) */
        if(FRV){const Lp=FB1-FB0,piedra0=kV===1&&pt0,post=(x0,dbl)=>dbl?[box(x0,x0+VQ,FB0,FB1,mr0,mr1),box(x0+VQ,x0+2*VQ,FB0,FB1,mr0,mr1)]:[box(x0,x0+VQ,FB0,FB1,mr0,mr1)];
          const txt=dbl=>`Poste ${dbl?'doble ':''}del frente de las ventanas (Maxi 8/12: la estructura es el marco). ${dbl?'Dos piezas':'Una pieza'} de eucalipto 2″ × 5″ cepillado (38 × 114) de canto, ${dbl?'encoladas y atornilladas entre sí (76 × 114), ':''}de ${mmV(Lp)} mm: todos los postes del mismo largo, corte recto en las dos puntas. Va a presión entre las dos soleras con los puntales puestos, y atornillado cada 40 a la pared o al relleno de al lado (Maxi 8/12: simple, uno por ventana; lo frena de costado). Arriba: 2 tornillos estructurales 6 × 120 por pieza desde arriba de la solera alta, por los 6 cm que quedan libres al lado del 2″ × 6″. Abajo: 2 tornillos 5 × 90 en diagonal por cara, desde el costado del poste (a 4 cm de la solera, a 30° de la vertical) hacia la solera.${piedra0&&!dbl?' Junto a la piedra va simple, atornillado a la piedra con tarugos.':''}`;
          const PP=(c,nm,g,dbl)=>VJ.push({id:`${VI}-${c}`,nm:`${VI}-${c} · ${nm} (ventana ${kV} al jardín)`,mat:'euc',g,fn:txt(dbl),sec:dbl?'2 × eucalipto 2″ × 5″ (76 × 114)':'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(Lp)} mm`});
          PP('PD','poste de la izquierda visto desde el jardín (el sur)',post(xw0,false),false);
          PP('PI','poste de la derecha visto desde el jardín (el norte)',post(xw1-VQ,false),false);}
        else if(d.integrada&&!CORR([xw0,xw1])){/* Maxi 2/12: secciones reales (2″ × 5″ cepillado = 38 × 114), cada pieza por separado; códigos iguales a los del despiece. Izquierda y derecha, mirando al jardín desde adentro */
          const P5=(c,nm,g,L,op)=>VJ.push({id:`${VI}-${c}`,nm:`${VI}-${c} · ${nm} (ventana ${kV} al jardín)`,mat:'euc',g,fn:`Marco de la ventana ${kV} al jardín. Eucalipto 2″ × 5″ cepillado (38 × 114), de canto: 38 a la vista, 114 de fondo. Largo ${mmV(L)} mm. ${op}. Esquinas a rebajo simple: 3 tornillos 5 × 70 por esquina desde la cara de afuera del travesaño, a 20, 57 y 94 del canto y a 19 de la punta; cabeza fresada; cola PU D4.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(L)} mm`});
          P5('CAB','cabezal',[box(xw0,xw1,zw1-VR,zw1,mr0,mr1),box(xw0+VQ,xw1-VQ,zw1-VQ,zw1-VR,mr0,mr1)],xw1-xw0,'Pasante; '+OPS.reb+', en la cara de abajo');
          P5('UMB','umbral',[box(xw0,xw1,zw0,zw0+VR,mr0,mr1),box(xw0+VQ,xw1-VQ,zw0+VR,zw0+VQ,mr0,mr1)],xw1-xw0,'Pasante; '+OPS.reb+', en la cara de arriba');
          P5('PI','parante izquierdo',[box(xw1-VQ,xw1,zw0+VR,zw1-VR,mr0,mr1)],zw1-zw0-2*VR,OPS.rec+'; apoya en el fondo del rebaje y traba contra el hombro');
          P5('PD','parante derecho',[box(xw0,xw0+VQ,zw0+VR,zw1-VR,mr0,mr1)],zw1-zw0-2*VR,OPS.rec+'; apoya en el fondo del rebaje y traba contra el hombro');}
        else if(d.integrada)mk.push(box(xw0,xw1,zw0,zw0+2.5,m0,m1),box(xw0+5,xw1-5,zw0+2.5,zw0+5,m0,m1),box(xw0,xw1,zw1-2.5,zw1,m0,m1),box(xw0+5,xw1-5,zw1-5,zw1-2.5,m0,m1),box(xw0,xw0+5,zw0+2.5,zw1-2.5,m0,m1),box(xw1-5,xw1,zw0+2.5,zw1-2.5,m0,m1));
        else mk.push(box(xw0,xw1,zw0,zw0+5,m0,m1),box(xw0,xw1,zw1-5,zw1,m0,m1),box(xw0,xw0+5,zw0,zw1,m0,m1),box(xw1-5,xw1,zw0,zw1,m0,m1));
      if(CORR([xw0,xw1])){/* dos hojas de roble 55 × 35 en dos rieles (la de adentro y la de afuera se solapan 5 en el medio); vidrio laminado 3+3; baranda de hierro por fuera */
        const c0=xw0+5,c1=xw1-5,hw=(c1-c0)/2+2.5,za=zw0+5.5,zb=zw1-5.5;
        for(const [x0,x1,y0,y1] of [[c0,c0+hw,YF+2.3,YF+5.8],[c1-hw,c1,YF-1.5,YF+2]]){cH.push(box(x0,x0+5.5,za,zb,y0,y1),box(x1-5.5,x1,za,zb,y0,y1),box(x0+5.5,x1-5.5,za,za+9,y0,y1),box(x0+5.5,x1-5.5,zb-5.5,zb,y0,y1));cV.push(box(x0+4.5,x1-4.5,za+8,zb-4.5,(y0+y1)/2-.32,(y0+y1)/2+.32));}
        cR.push(box(xw0+5,xw1-5,zw0+5,zw0+5.5,YF-1.5,YF+5.8));/* riel de aluminio embutido en el umbral */
        const zf=H_EP,y0=YF+7.5,y1=YF+8.7,zt=zf+95;cB.push(box(xw0+1,xw1-1,zt-1,zt,y0-1.2,y1+1.2),box(xw0+1,xw1-1,zf+8,zf+11,y0,y1));
        const n=Math.ceil((xw1-xw0-4)/12.2);for(let i=0;i<=n;i++){const x=xw0+2+(xw1-xw0-4-1.2)*i/n;cB.push(box(x,x+1.2,zf+11,zt-1,y0,y1));}
        for(const x of [xw0+1,xw1-4])for(const z of [zf+12,zt-12])cB.push(box(x,x+3,z,z+6,YF+6,y0));/* grampas a los montantes del frente */
        continue;}
      if(d.integrada){if(mov)VJ.push({id:`${VI}-TM`,nm:`${VI}-TM · travesaño del medio (ventana ${kV} al jardín)`,mat:'euc',g:[box(xw0+VQ,xw1-VQ,zwt-VR,zwt+VR,mr0,mr1)],fn:`Travesaño del medio del marco de la ventana ${kV}, entre el paño fijo y la hoja. Eucalipto 2″ × 5″ cepillado (38 × 114). Largo ${mmV(xw1-xw0-2*VQ)} mm, corte recto, a tope entre los parantes con cola PU y 2 tornillos 5 × 70 por punta desde afuera del parante (propuesta, a confirmar). Su eje a ${mmV(zwt-zw0)} mm del piso del vano.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(xw1-xw0-2*VQ)} mm`});}
      else mk.push(box(xw0,xw1,zwt-2.5,zwt+2.5,m0,YF+6));
      if(d.integrada){/* Maxi 01/12 «marcos, contramarcos, contravidrios»: paño fijo de abajo en galce armado con listones (supuesto: secciones y lado del contravidrio).
           Afuera un listón fijo de 2 × 2 al ras de la cara del marco (encolado y clavado, con sellador contra el marco); vidrio 3+3 asentado en silicona neutra con 3 mm de luz
           a cada lado; adentro el contravidrio de 2 × 2, clavado sin cola para poder cambiar el vidrio */
        const a0=xw0+VQ,a1=xw1-VQ,b0=zw0+VQ,b1=mov?zwt-VR:zw1-VQ,L=(y0,y1)=>[box(a0,a1,b0,b0+2,y0,y1),box(a0,a1,b1-2,b1,y0,y1),box(a0,a0+2,b0+2,b1-2,y0,y1),box(a1-2,a1,b0+2,b1-2,y0,y1)];
        if(d.pleg){/* plegable: no hay paño fijo, las hojas van por afuera */}
        else if(!(d.corrVJ&&d.corrVJ.includes(kV))){
        const lfTxt=`2 horizontales de ${mmV(a1-a0)} mm y 2 verticales de ${mmV(b1-b0-4)} mm, listón de eucalipto cepillado de 20 × 20 (supuesto)`;
        VJ.push({id:`${VI}-LFE`,nm:`${VI}-LFE · listones de afuera del paño fijo (ventana ${kV} al jardín)`,mat:'euc',g:L(mr1-2,mr1),fn:`Galce del paño fijo de la ventana ${kV}, del lado de afuera, al ras de la cara del marco: ${lfTxt}. Encolados y clavados, con sellador contra el marco; el de abajo con el sellador arriba para que el agua no entre al galce.`,sec:'eucalipto 20 × 20',med:`${mmV(a1-a0)} y ${mmV(b1-b0-4)} mm`},
          {id:`${VI}-LFI`,nm:`${VI}-LFI · contravidrios del paño fijo (ventana ${kV} al jardín)`,mat:'euc',g:L(mr1-5.24,mr1-3.24),fn:`Contravidrios del paño fijo de la ventana ${kV}, del lado de adentro: ${lfTxt}. Clavados sin cabeza y sin cola, para poder cambiar el vidrio desde adentro.`,sec:'eucalipto 20 × 20',med:`${mmV(a1-a0)} y ${mmV(b1-b0-4)} mm`});
        gl.push(box(a0+.3,a1-.3,b0+.3,b1-.3,mr1-2.94,mr1-2.3));
        }
        else{/* Maxi 3/12: corrediza de madera de dos hojas dentro del marco de 2″ × 5″: hoja de afuera y hoja de adentro, cada una en 2″ × 4″ acostado (89 a la vista, 38 de fondo),
             travesaños pasantes y montantes entre ellos; se solapan 5 cm en el medio. Guías de madera de 15 × 18 en el umbral y el cabezal (una al medio y topes de 10 a cada lado) */
          /* paño fijo abajo (Maxi 7/12): en el baño hasta la altura de la bañera (56 sobre el piso), o el tercio de abajo; arriba de su travesaño corre la corrediza */
          const B0=FRV?FB0:b0,B1=FRV?FB1:b1;/* Maxi 8/12: entre las soleras corridas */
          const zf=d.fijoAb==='tercio'?B0+(B1-B0)/3:d.fijoAb&&d.fijoAb[kV]==='bañera'?H_EP+56+VR:null,cb0=zf?zf+VR:B0;
          if(zf){const f1b=zf-VR,Lf=(y0,y1)=>[box(a0,a1,B0,B0+2,y0,y1),box(a0,a1,f1b-2,f1b,y0,y1),box(a0,a0+2,B0+2,f1b-2,y0,y1),box(a1-2,a1,B0+2,f1b-2,y0,y1)],lt=`2 horizontales de ${mmV(a1-a0)} mm y 2 verticales de ${mmV(f1b-B0-4)} mm, listón de eucalipto cepillado de 20 × 20`;
            VJ.push({id:`${VI}-TM`,nm:`${VI}-TM · travesaño del medio (ventana ${kV} al jardín)`,mat:'euc',g:[box(xw0+VQ,xw1-VQ,zf-VR,zf+VR,mr0,mr1)],fn:`Travesaño del marco de la ventana ${kV} entre el paño fijo de abajo y la corrediza: hace de umbral de la corrediza. Eucalipto 2″ × 5″ cepillado (38 × 114). Largo ${mmV(xw1-xw0-2*VQ)} mm, corte recto, a tope entre los parantes con cola PU y 2 tornillos 5 × 70 por punta desde afuera del parante. Su cara de arriba a ${mmV(zf+VR-(FRV?Z0:zw0))} mm del piso del vano${d.fijoAb==='tercio'?' (un tercio del alto)':' (la altura del borde de la bañera)'}.`,sec:'eucalipto 2″ × 5″ (38 × 114)',med:`${mmV(xw1-xw0-2*VQ)} mm`},
              {id:`${VI}-LFE`,nm:`${VI}-LFE · listones de afuera del paño fijo (ventana ${kV} al jardín)`,mat:'euc',g:Lf(mr1-2,mr1),fn:`Galce del paño fijo de abajo de la ventana ${kV}, del lado de afuera: ${lt}. Encolados y clavados, con sellador contra el marco.`,sec:'eucalipto 20 × 20',med:`${mmV(a1-a0)} y ${mmV(f1b-B0-4)} mm`},
              {id:`${VI}-LFI`,nm:`${VI}-LFI · contravidrios del paño fijo (ventana ${kV} al jardín)`,mat:'euc',g:Lf(mr1-5.24,mr1-3.24),fn:`Contravidrios del paño fijo de abajo de la ventana ${kV}, del lado de adentro: ${lt}. Clavados sin cabeza y sin cola.`,sec:'eucalipto 20 × 20',med:`${mmV(a1-a0)} y ${mmV(f1b-B0-4)} mm`});
            gl.push(box(a0+.3,a1-.3,B0+.3,f1b-.3,mr1-2.94,mr1-2.3));}
          /* Maxi 8/12 (despiece con cortes exactos): sobre el fondo de 114 quedan tope 10 | canal 40 | guía 14 | canal 40 | tope 10; las hojas de 38 corren con 1 mm por lado.
             Maxi 14/12: abajo, 2 ruedas con canaleta sobre un riel media caña de 10 × 5 en el centro de cada canal: 8 de aire bajo la hoja, entra 7 en las regletas de 15;
             arriba 42 de aire y regletas de 52 (la hoja entra 10; para sacarla se levanta). Hojas a media madera (travesaños y montantes enteros),
             solape de 89 en el medio (los montantes del encuentro, uno detrás del otro) y 3 de juego contra cada poste */
          const S=8.9,E=3.8,mid=(mr0+mr1)/2,JG=.3,hw=(a1-a0-2*JG+S)/2,trav=(a1-a0-2*JG)-hw,sb0=cb0+.8,Hh=B1-cb0-5,sb1=sb0+Hh,Wh=hw,GA=5.2;
          const G=[box(a0,a1,cb0,cb0+1.5,mid-.7,mid+.7),box(a0,a1,B1-GA,B1,mid-.7,mid+.7),box(a0,a1,cb0,cb0+1.5,mr1-1,mr1),box(a0,a1,B1-GA,B1,mr1-1,mr1),box(a0,a1,cb0,cb0+1.5,mr0,mr0+1),box(a0,a1,B1-GA,B1,mr0,mr0+1)];
          VJ.push({id:`${VI}-GU`,nm:`${VI}-GU · guías de la corrediza (ventana ${kV} al jardín)`,mat:'euc',g:G,fn:`Regletas de eucalipto: abajo una al medio de 14 × 15 y topes de 10 × 15 afuera y adentro; arriba igual pero de 52 de alto (la hoja entra 10 y se levanta para sacarla). Quedan dos canales de 40 para hojas de 38. Largo ${mmV(a1-a0)} mm, 6 piezas. La guía del medio y los topes de afuera encolados y clavados; los topes de adentro atornillados cada 30 cm (se sacan para sacar las hojas); las de abajo con una ranura de desagüe cada 30 cm hacia afuera. En el centro de cada canal de abajo, un riel de aluminio en T para las ruedas.`,sec:'eucalipto 14 × 15 y 10 × 15 abajo; 14 × 52 y 10 × 52 arriba',med:`${mmV(a1-a0)} mm × 6`});
          for(const [c,nom,x0,y0,y1,dir] of [['HE','hoja de afuera',a0+JG,mr1-1.1-E,mr1-1.1,1],['HI','hoja de adentro',a1-JG-hw,mr0+1.1,mr0+1.1+E,-1]]){
            const id=`${VI}-${c}`,off=dir*(Math.max(0,Math.min(100,LUZ[id]||0))/100)*trav,X=x0+off,x1=X+hw,pz=[];
            const ym=(y0+y1)/2,MM='A media madera: rebaje de 89 × 19 en cada punta (travesaños de un lado, montantes del otro), con cola PU D4 y 2 tornillos 5 × 35 por esquina';
            const piezas=[['TA','travesaño de arriba',[box(X+S,x1-S,sb1-S,sb1,y0,y1),box(X,X+S,sb1-S,sb1,y0,ym),box(x1-S,x1,sb1-S,sb1,y0,ym)],Wh,MM],['TB','travesaño de abajo',[box(X+S,x1-S,sb0,sb0+S,y0,y1),box(X,X+S,sb0,sb0+S,y0,ym),box(x1-S,x1,sb0,sb0+S,y0,ym)],Wh,MM+'; 2 ruedas con canaleta cajeadas abajo, a 100 de cada punta'],
              ['MI','montante izquierdo',[box(x1-S,x1,sb0+S,sb1-S,y0,y1),box(x1-S,x1,sb0,sb0+S,ym,y1),box(x1-S,x1,sb1-S,sb1,ym,y1)],Hh,MM],['MD','montante derecho',[box(X,X+S,sb0+S,sb1-S,y0,y1),box(X,X+S,sb0,sb0+S,ym,y1),box(X,X+S,sb1-S,sb1,ym,y1)],Hh,MM]];
            for(const [q,nm,g,Lq,op] of piezas){const pid=`${id}-${q}`;HPART[pid]=id;pz.push(pid);VJ.push({id:pid,nm:`${pid} · ${nm}, ${nom} (ventana ${kV} al jardín)`,mat:'euc',g,fn:`Corrediza de la ventana ${kV}: ${nom} de ${mmV(Wh)} × ${mmV(Hh)} mm. Eucalipto 2″ × 4″ cepillado acostado (89 a la vista, 38 de fondo). Largo ${mmV(Lq)} mm. ${op}. Arrastrala para abrirla.`,sec:'eucalipto 2″ × 4″ acostado (89 × 38)',med:`${mmV(Lq)} mm`});}
            HPART[id+'v']=id;pz.push(id+'v');VJ.push({id:id+'v',nm:`${id} · vidrio de la ${nom} (ventana ${kV})`,mat:'glass',g:[box(X+S-1,x1-S+1,sb0+S-1,sb1-S+1,(y0+y1)/2-.32,(y0+y1)/2+.32)],fn:`Laminado 3+3 de ${mmV(Wh-2*S+2)} × ${mmV(Hh-2*S+2)} mm en galce de 10, con contravidrio del lado de adentro.`});
            HINGE[id]={vec:v=>new THREE.Vector3(dir*v/100*trav,0,0),max:100,parts:pz,ang:Math.max(0,Math.min(100,LUZ[id]||0)),horizDrag:-dir/* vista desde adentro: se arrastra hacia donde corre */};}}
        /* contramarco interior de 7 × 2 que tapa la junta del marco con el revestimiento (pisa 1 el marco); entre dos vanos una sola tabla de 14; abajo hace de zócalo hasta el piso */
        const xi=mr0-2,xo=mr0,piedra=xw0===W2[0][0]&&pt0,nx=W2.find(w=>w[0]>xw1),e0=piedra?xw0:xw0-6,e1=nx?(xw1+nx[0])/2:xw1+6;
        if(!piedra&&xw0===W2[0][0])cmI.push(box(xw0-6,xw0+1,zw0+1,zw1-1,xi,xo));
        cmI.push(nx?box(xw1-1,nx[0]+1,zw0+1,zw1-1,xi,xo):box(xw1-1,xw1+6,zw0+1,zw1-1,xi,xo));
        cmI.push(box(e0,e1,zw1-1,zw1+6,xi,xo),box(e0,e1,zw0-6,zw0+1,xi,xo));}
      else{gl.push(box(xw0+5,xw1-5,zw0+5,zwt-2.5,YF+3,YF+3.6));gl.push(box(xw0+5,xw1-5,zwt+2.5,zw1-5,YF+3,YF+3.6));}}
      if(cH.length){const nCo=W2.filter(CORR).length;
        Pt(d.id+'c',`${d.id} · puertas corredizas de los dormitorios`,'roble',[...cH,...cR],{fn:`Alternativa (Maxi 13/11): en los dormitorios la abertura entera es una puerta corrediza de dos hojas, de piso a techo del dormer (${nCo} aberturas). Cada hoja: bastidor de roble de 55 × 35 mm (travesaño de abajo de 90), a caja y espiga. Dos rieles: la hoja de afuera y la de adentro se solapan 5 cm en el medio, con burlete de felpa. Abajo, riel de aluminio embutido en el umbral y 2 ruedas regulables de 40 kg por hoja; arriba, guía en U en el marco. Cierre embutido con gancho en la hoja de adentro. El marco se ensancha a 8 cm de fondo para los dos rieles.`,sec:'roble 55 × 35 mm',med:`alto de hoja ${f1((zw1-zw0-11)/100)} m`},{...TE});
        Pt(d.id+'cv',`${d.id} · vidrios de las corredizas`,'glass',cV,{fn:'Laminado 3+3 en las dos hojas (va hasta el piso: obligatorio).'},{...TE,opt:{noEdges:true}});
        Pt(d.id+'b',`${d.id} · barandas de las corredizas`,'acero',cB,{fn:'Baranda por fuera de cada puerta corrediza, porque no hay balcón: pasamanos de planchuela de 50 × 10 a 0,95 del piso del entrepiso, solera de 32 × 6 abajo y barrotes de 12 × 12 con 11 cm libres como máximo entre ellos (que no pase una esfera de 11). Se fija con 4 grampas a los montantes del frente, fuera de la chapa. Hierro con antióxido y esmalte negro.',sec:'planchuela 50 × 10, barrotes 12 × 12'},{...TE});}
      if(d.integrada)W2.forEach(([xw0,xw1],k)=>{if(CORR([xw0,xw1])||(d.moviles&&!d.moviles.includes(k+1)))return;/* Maxi 14/10: en el dormer corrido el paño de arriba es una hoja proyectante (cuelga de arriba, abre hacia el jardín) y el de abajo queda fijo.
        Maxi 13/11: para fabricar (motor/proyectante.js): bisagra piano en la cara de afuera, pistones a gas por adentro, tope con burlete y fallebas */
        const id=`${d.id}p${k+1}`,VI=`VJ${k+1}`,hy=YF+5,hz=zw1-VQ-.3;/* Maxi 01/12: «Sacarle los compases, no agregan nada»: vuelve a colgar de la bisagra piano, 3 mm bajo el marco */
        /* Maxi 30/11: eucalipto, hojas de 2″×4″; Maxi 01/12: marcos de 2″×5″ (ya tiene los 2″×4″ de las hojas); hoja de canto (Maxi 01/12: «cambialo», 5 a la vista, 10 de fondo) que cierra contra un listón de tope */
        const V=proyectante(geo,THREE,{x0:xw0+VQ+.3,x1:xw1-VQ-.3,zb:zwt+VR+.3,hz,hy,out:1,ang:LUZ[id]||0,f:VQ,D:8.9,wg:-4.13,cMarco:VMD,cPist:VMD+.8,xPist:3.5,tope:{z0:zwt+VR,ancho:2,fondo:2},/* Maxi 2/12: secciones reales: 2″ × 4″ cepillado = 38 × 89 */
          cierre:'cremona',/* Maxi 01/12; pistones detrás del listón de tope, el fijo en una placa al canto del marco */
          madera:{nom:'eucalipto',dens:650,perfil:'de tirante de 2″ × 4″ cepillado, de canto: 38 a la vista y 89 de fondo; el peso es con eucalipto de ~650 kg/m³ y cambia con la especie'},
          marcoTxt:'Marco de eucalipto de 2″ × 5″ de canto (5 a la vista, 12 de fondo) que forra el costado del vano, al ras de los parantes del frente. La hoja cierra contra un listón de tope de 2 × 2 clavado y encolado al marco por adentro, con burlete EPDM tipo D de 9 × 7 mm; luz de 3 mm entre hoja y marco. Travesaño de abajo del vano con pendiente de 10° hacia afuera y goterón.'});
        for(const c of ['HTA','HTB','HMI','HMD','CV'])HPART[`${VI}-${c}`]=id;HINGE[id]={y:hy,z:hz,s:-1,max:V.max,parts:[...['HTA','HTB','HMI','HMD','CV'].map(c=>`${VI}-${c}`),id,id+'k'],dm:id+'d',ang:Math.min(LUZ[id]||0,V.max)};
        const TT={...TE,tags:[...TE.tags,id]};
        {/* Maxi 3/12: mosquitero proyectante hacia adentro, colgado arriba del contramarco: se levanta, se abre la hoja con la cremona y se vuelve a bajar */
          const MQ=`${VI}-MQ`,yh=YF+5-VMD-2,zh=zw1-VQ+1,z0=zwt+VR-1,mx0=xw0+VQ-1,mx1=xw1-VQ+1,aM=Math.min(LUZ[MQ]||0,85),th=aM*Math.PI/180,c=Math.cos(th),s=Math.sin(th);
          const R=([x,z,y])=>{const dz=z-zh,dy=y-yh;return [x,zh+dz*c-dy*s,yh+dz*s+dy*c];},rb=(x0,x1,za,zb,ya,yb)=>box8([[x0,za,ya],[x1,za,ya],[x1,za,yb],[x0,za,yb],[x0,zb,ya],[x1,zb,ya],[x1,zb,yb],[x0,zb,yb]].map(R));
          const b=2.5,fr=[rb(mx0,mx1,zh-b,zh,yh-b,yh),rb(mx0,mx1,z0,z0+b,yh-b,yh),rb(mx0,mx0+b,z0+b,zh-b,yh-b,yh),rb(mx1-b,mx1,z0+b,zh-b,yh-b,yh)];
          const Wm=mx1-mx0,Hm=zh-z0;
          Pt(MQ,`${MQ} · mosquitero (ventana ${k+1} al jardín)`,'euc',fr,{fn:`Mosquitero de la hoja de la ventana ${k+1}: bastidor de 25 × 25 de eucalipto (${mmV(Wm)} × ${mmV(Hm)} mm) colgado de arriba con 2 bisagras al contramarco de adentro, 1 cm por fuera del hueco en los cuatro lados. Se abre hacia adentro y arriba (arrastralo): levantarlo, abrir o cerrar la hoja con la cremona, y bajarlo. Un imán o una traba lo deja levantado. Queda 2 cm por dentro del marco, libre de los pistones.`,sec:'eucalipto 25 × 25 y tela de fibra de vidrio gris',med:`${mmV(Wm)} × ${mmV(Hm)} mm`},{...TE,tags:[...TE.tags,id]});
          Pt(MQ+'m',`${MQ} · tela del mosquitero`,'chapon',[rb(mx0+b/2,mx1-b/2,z0+b/2,zh-b/2,yh-1.35,yh-1.15)],{fn:'Tela de fibra de vidrio gris oscura, tensada y engrampada al bastidor, tapada con un listón de 5 × 15.'},{...TE,tags:[...TE.tags,id],opt:{op:.35,noEdges:true}});
          HPART[MQ+'m']=MQ;HINGE[MQ]={y:yh,z:zh,s:1,max:85,parts:[MQ,MQ+'m'],ang:aM};}
        {const Wh=(xw1-xw0-2*VQ-.6),Hh=(hz-zwt-VR-.3),hf=`Hoja proyectante de la ventana ${k+1} al jardín (${mmV(Wh)} × ${mmV(Hh)} mm). Arrastrala hacia arriba para abrirla. Eucalipto 2″ × 4″ cepillado (38 × 89), de canto: 38 a la vista, 89 de fondo, sin nudos. `,hs={sec:'eucalipto 2″ × 4″ (38 × 89)'};
          const PH=(c,nm,g,L,op)=>Pt(`${VI}-${c}`,`${VI}-${c} · ${nm} (ventana ${k+1} al jardín)`,'euc',g,{fn:hf+`Largo ${mmV(L)} mm. ${op}.`,...hs,med:`${mmV(L)} mm`},TT);
          PH('HTA','travesaño de arriba de la hoja',V.piezas.ta,Wh,'Pasante; '+OPS.reb+', en la cara que mira al vidrio; galce del vidrio (a confirmar)');
          PH('HTB','travesaño de abajo de la hoja',V.piezas.tb,Wh,'Pasante; '+OPS.reb+', en la cara que mira al vidrio; galce del vidrio (a confirmar) y goterón de 8 × 8 abajo, a 15 de la cara de afuera');
          PH('HMI','montante izquierdo de la hoja',V.piezas.md,Hh-2*VR,OPS.rec+'; galce del vidrio (a confirmar); 3 tornillos 5 × 70 por punta desde los travesaños, a 20, 44 y 69 del canto');
          PH('HMD','montante derecho de la hoja',V.piezas.mi,Hh-2*VR,OPS.rec+'; galce del vidrio (a confirmar); 3 tornillos 5 × 70 por punta desde los travesaños, a 20, 44 y 69 del canto');
          Pt(`${VI}-CV`,`${VI}-CV · contravidrios de la hoja (ventana ${k+1} al jardín)`,'euc',V.piezas.cv,{fn:`Contravidrios de la hoja de la ventana ${k+1}, por adentro, atornillados con tornillos inox 3 × 25 cada 20 cm. Sección a definir con el galce. `+V.spec.vidrio,sec:'eucalipto (sección a definir)'},TT);}
        Pt(id,`${id} · vidrio de la hoja proyectante`,'glass',V.vidrio,{fn:V.spec.vidrio},{...TT,opt:{noEdges:true}});
        Pt(id+'k',`${id} · bisagra, cremona y soportes`,'acero',V.herraje,{fn:V.spec.bisagra+' '+V.spec.cierre},TT);
        Pt(id+'d',`${id} · pistones a gas`,'acero',[...V.piston,...V.herrajeF],{fn:V.spec.piston,sec:`bisagra piano inox · 2 pistones 10/22 · 550/350 · ${V.Fn} N · abre ${V.max}°`},TT);
        Pt(`${VI}-LT`,`${VI}-LT · listones de tope de la hoja (ventana ${k+1} al jardín)`,'euc',V.tope,{fn:`Listones de tope del hueco de la hoja de la ventana ${k+1}: 2 verticales y 1 abajo (arriba no lleva: ahí está la bisagra), eucalipto cepillado de 20 × 20, detrás de la hoja (89 de hoja + 20 de listón dentro de los 114 del marco), encolados y clavados sin cabeza, con burlete EPDM tipo D de 9 × 7 del lado de la hoja. Abajo ${mmV(xw1-xw0-2*VQ)} mm; los verticales, del listón de abajo al cabezal.`,sec:'eucalipto 20 × 20'},TT);});
      if(d.integrada&&d.pleg){/* Maxi 7/12: plegables tipo garage, como la V-07 (mismo mecanismo): dos hojas de 2″ × 4″ de canto por afuera del frente, a 3 del frente.
          Las tres líneas de giro en la arista de adentro: A arriba (bisagras a un listón sobre el vano), J entre hojas, B abajo (rueditas que suben por los cajones).
          La de arriba gira −q en A y la de abajo +q en J: B sube derecho pegado al frente y a 90° quedan apiladas en horizontal, bajo el alero.
          Contrapeso: el centro de gravedad sube la mitad de lo que sube B, así que un contrapeso igual al peso de una hoja las equilibra en cualquier ángulo (aparejo 2:1, uno por lado).
          Cajones: entre dos aberturas hay 21,5 de columna; un solo cajón la ocupa entera y lleva los contrapesos de las dos. La primera, junto a la piedra, no tiene lugar del lado sur:
          lleva un solo cajón del lado norte con el contrapeso doble (como la V-07) */
        const sO=3,DP=8.9,f=VQ,yW=YF+6.5,BW=10,HB=sO+DP;
        W2.forEach(([xw0,xw1],k)=>{const kV=k+1,id=`VJ${kV}`,primera=!W2[k-1]/* contra la piedra: el cajón del sur va dentro del vano y la hoja es 11 más angosta */,X0=primera?xw0+BW+1:xw0,X1=xw1,zT=zw1,zB=zw0,L=zT-zB,ell=L/2,Wd=X1-X0;
          const prev=W2[k-1],next=W2[k+1],ladoS=true;
          const W=(x,h,t)=>new THREE.Vector3(x,zT-t,yW+h);
          const bl=(x0,x1,h0,h1,t0,t1,Mx)=>box8([[x0,h0,t0],[x1,h0,t0],[x1,h0,t1],[x0,h0,t1],[x0,h1,t0],[x1,h1,t0],[x1,h1,t1],[x0,h1,t1]].map(([x,h,t])=>{const v=new THREE.Vector3(x,h,t);if(Mx)v.applyMatrix4(Mx);return W(v.x,v.y,v.z);}));
          const RXl=(q,h,tt)=>new THREE.Matrix4().makeTranslation(0,h,tt).multiply(new THREE.Matrix4().makeRotationX(q)).multiply(new THREE.Matrix4().makeTranslation(0,-h,-tt));
          const angD=Math.max(0,Math.min(LUZ[id]||0,90)),q=angD*Math.PI/180,MU=RXl(-q,sO,0),j=new THREE.Vector3(0,sO,ell).applyMatrix4(MU),ML=new THREE.Matrix4().makeTranslation(0,j.y-sO,j.z-ell).multiply(RXl(q,sO,ell));
          const h0=sO,h1=sO+DP,mH=(2*f*DP*ell+2*f*DP*(Wd-2*f))*.65/1000+(Wd-2*f)*(ell-2*f)*.6*2.5/1000,lados=(ladoS?1:0)+1,cwL=Math.ceil(mH*(2/lados)*1000/11.3/64);
          const hojas=[];
          for(const [c,nom,t0,t1,Mx] of [['A','de arriba',0,ell,MU],['B','de abajo',ell,L,ML]]){const pz=[];
            for(const [q2,nm,g,Lc,op] of [['TA','travesaño de arriba',[bl(X0,X1,h0,h1,t0,t0+f/2,Mx),bl(X0+f,X1-f,h0,h1,t0+f/2,t0+f,Mx)],Wd,'Pasante; rebaje de 19 × 38 en las dos puntas, del lado del vidrio'],
              ['TB','travesaño de abajo',[bl(X0,X1,h0,h1,t1-f/2,t1,Mx),bl(X0+f,X1-f,h0,h1,t1-f,t1-f/2,Mx)],Wd,'Pasante; rebaje de 19 × 38 en las dos puntas, del lado del vidrio'+(c==='B'?'; goterón abajo':'')],
              ['MI','montante izquierdo',[bl(X1-f,X1,h0,h1,t0+f/2,t1-f/2,Mx)],t1-t0-f,'Corte recto; apoya en los dos rebajes; 3 tornillos 5 × 70 por punta desde los travesaños'],
              ['MD','montante derecho',[bl(X0,X0+f,h0,h1,t0+f/2,t1-f/2,Mx)],t1-t0-f,'Corte recto; apoya en los dos rebajes; 3 tornillos 5 × 70 por punta desde los travesaños']]){
              const pid=`${id}-${c}${q2}`;HPART[pid]=id;pz.push(pid);VJ.push({id:pid,nm:`${pid} · ${nm} de la hoja ${nom} (ventana ${kV} al jardín, plegable)`,mat:'euc',g,fn:`Hoja ${nom} de la ventana ${kV} plegable (${mmV(Wd)} × ${mmV(ell)} mm, ~${Math.round(mH)} kg). Eucalipto 2″ × 4″ cepillado (38 × 89) de canto, sin nudos. Largo ${mmV(Lc)} mm. ${op}. Arrastrá la hoja de arriba hacia arriba para abrir.`,sec:'eucalipto 2″ × 4″ (38 × 89)',med:`${mmV(Lc)} mm`});}
            const gid=`${id}-${c}V`;HPART[gid]=id;pz.push(gid);VJ.push({id:gid,nm:`${gid} · vidrio de la hoja ${nom} (ventana ${kV})`,mat:'glass',g:[bl(X0+f,X1-f,(h0+h1)/2-.3,(h0+h1)/2+.3,t0+f,t1-f,Mx)],fn:`Laminado 3+3 de ${mmV(Wd-2*f+2)} × ${mmV(ell-2*f+2)} mm en galce, con contravidrio del lado de adentro.`});
            hojas.push(pz);}
          /* listón de las bisagras sobre el vano (contramarco de 3 de fondo) */
          const cj=[bl(X0,X1,0,sO,-8,0)];
          const sides=[[prev?X0-1-(xw0-prev[1]-2)/2:xw0,X0-1],[X1+1,X1+1+(next?(next[0]-xw1-2)/2:BW)]];
          for(const [c0,c1] of sides)cj.push(bl(c0,c1,0,HB,-8,L));
          VJ.push({id:`${id}-CJ`,nm:`${id}-CJ · listón de bisagras y cajones de contrapeso (ventana ${kV}, plegable)`,mat:'euc',g:cj,fn:`Arriba, listón de 3 × 8 sobre el vano donde van las bisagras de la hoja de arriba. A los costados, cajones de contrapeso de fondo ${mmV(HB)} mm (su cara al ras de la de las hojas, a 1 cm de su canto), del alto de la abertura: adentro corren las rueditas de la hoja de abajo y cuelga el contrapeso. Entre dos aberturas, un solo cajón ocupa la columna de 21,5 y lleva los contrapesos de las dos.${primera?' Junto a la piedra no hay columna: el cajón del sur va dentro del vano, contra la piedra, y las hojas son 11 cm más angostas.':''}`,sec:'eucalipto cepillado 2″ (38) y fenólico de 18',med:`${mmV(L)} mm de alto`});
          const tB=2*ell*Math.cos(q),tc=4+(L-tB)/2,cw=[];
          for(const [c0,c1] of sides){const xc=(c0+c1)/2;cw.push(bl(xc-4,xc+4,1.5,9.5,tc,tc+cwL),rod(W(xc,5.5,-6).toArray(),W(xc,5.5,tc).toArray(),.25,6),new THREE.CylinderGeometry(3.5,3.5,1.5,16).rotateZ(Math.PI/2).translate(...W(xc,5.5,-6).toArray()));}
          VJ.push({id:`${id}-CP`,nm:`${id}-CP · contrapesos (ventana ${kV}, plegable)`,mat:'acero',g:cw,fn:`Contrapeso de plomo de 8 × 8 × ${cwL} cm por cajón (~${Math.round(mH*2/lados)} kg), con aparejo 2:1: el cable sale de la ruedita de la hoja de abajo, sube a la roldana de arriba del cajón, baja a la roldana del contrapeso y vuelve arriba. Las hojas quedan equilibradas en cualquier ángulo.`,sec:`plomo 8 × 8 × ${cwL}`,med:`~${Math.round(mH*2/lados)} kg c/u`});
          const nh=Math.max(2,Math.round(Wd/70)),hxs=[...Array(nh)].map((_,i)=>X0+15+(Wd-30-10)*(nh===1?.5:i/(nh-1)));
          const hk=[],hk2=[];for(const xh of hxs){hk.push(bl(xh,xh+10,sO-.25,sO,-6,0),bl(xh,xh+10,sO,sO+.25,0,6,MU),bl(xh,xh+10,sO-.6,sO+.6,-.6,.6),bl(xh,xh+10,sO,sO+.25,ell-6,ell,MU),bl(xh,xh+10,sO-.6,sO+.6,ell-.6,ell+.6,MU));hk2.push(bl(xh,xh+10,sO,sO+.25,ell,ell+6,ML));}
          for(const [c0,c1] of sides){const xr=c0<X0?X0-3:X1+3;hk2.push(bl(Math.min(xr,c0<X0?X0:X1),Math.max(xr,c0<X0?X0:X1),sO-.6,sO+.6,L-6.6,L-5.4,ML));const cc=new THREE.Vector3(0,sO,L-6).applyMatrix4(ML);hk2.push(new THREE.CylinderGeometry(2.5,2.5,1.5,16).rotateZ(Math.PI/2).translate(...W(xr,cc.y,cc.z).toArray()));}
          VJ.push({id:`${id}-BA`,nm:`${id}-BA · bisagras de la hoja de arriba (ventana ${kV})`,mat:'acero',g:hk,fn:`Bisagras de arriba (fijas al listón) y del medio, ${nh} por línea, con el nudo en la arista de adentro.`});
          VJ.push({id:`${id}-BB`,nm:`${id}-BB · bisagras y rueditas de la hoja de abajo (ventana ${kV})`,mat:'acero',g:hk2,fn:'Mitad de abajo de las bisagras del medio y ejes con rueditas en las esquinas de abajo, que corren dentro de los cajones.'});
          HPART[`${id}-BA`]=id;HPART[`${id}-BB`]=id;
          const Aw=W(0,sO,0),Jw=W(0,sO,ell);HINGE[id]={y:Aw.z,z:Aw.y,s:-1,max:90,parts:[...hojas[0],`${id}-BA`],ang:angD,fold:{parts:[...hojas[1],`${id}-BB`],y:Jw.z,z:Jw.y}};});}
      if(FREN){/* Maxi 8/12: soleras corridas (umbral y cabezal de todas las ventanas) y los tornillos de los postes */
        const mr0=YF+5-11.4,mr1=YF+5,mm=v=>Math.round(v*10).toLocaleString('es-AR'),x0=fx0,x1=xb+7.5,cortes=[x0,546.9,1044.6,x1].filter(x=>x>=x0&&x<=x1),tr=[];for(let i=0;i+1<cortes.length;i++)tr.push([cortes[i],cortes[i+1]]);
        const trTxt=tr.map(([a,b])=>mm(b-a)).join(', ');
        VJ.push({id:'FRE-SB',nm:'FRE-SB · solera baja (umbral de las 4 ventanas)',mat:'euc',g:tr.map(([a,b])=>box(a+.05,b-.05,Z0,FRB0,mr0,mr1)),fn:`Solera baja del frente, corrida de punta a punta: hace de umbral de las cuatro ventanas (Maxi 8/12: la estructura es el marco). Eucalipto 2″ × 5″ cepillado acostado (38 de alto, 114 de fondo), en ${tr.length} tramos de ${trTxt} mm que empalman a tope en el medio de un poste. Se atornilla al entrepiso cada 40 con tornillos 6 × 120. Va primero, con los puntales sosteniendo el techo.`,sec:'eucalipto 2″ × 5″ acostado (38 × 114)',med:`${tr.length} tramos: ${trTxt} mm`});
        VJ.push({id:'FRE-SA',nm:'FRE-SA · solera alta (cabezal de las 4 ventanas)',mat:'euc',g:tr.map(([a,b])=>box(a+.05,b-.05,FRB1,VB,mr0,mr1)),fn:`Solera alta del frente, corrida bajo el 2″ × 6″ de canto que ya está: hace de cabezal de las cuatro ventanas. Eucalipto 2″ × 5″ cepillado acostado (38 × 114), en ${tr.length} tramos de ${trTxt} mm que empalman a tope sobre el medio de un poste. Se atornilla desde abajo al 2″ × 6″ cada 30 (tornillos 6 × 90). La distancia entre las dos soleras tiene que ser pareja en todo el largo: ${mm(FRB1-FRB0)} mm, que es el largo de todos los postes (verificarla con los puntales puestos antes de cortar). Como la solera tiene 114 de fondo y el 2″ × 6″ sólo 50, quedan 64 libres por adentro para atornillar los postes desde arriba.`,sec:'eucalipto 2″ × 5″ acostado (38 × 114)',med:`${tr.length} tramos: ${trTxt} mm`});
        /* postes: los mismos que VJk-PD/PI */const piezasX=[];W2.forEach(([xa_,xb_],k)=>{if(!d.corrVJ.includes(k+1))return;piezasX.push([xa_,xa_+3.8],[xb_-3.8,xb_]);});
        const cil=(L,r)=>new THREE.CylinderGeometry(r,r,L,8),tA=[],tB=[],th=Math.PI/6;
        for(const [p0,p1] of piezasX){const xc=(p0+p1)/2;for(const y of [mr0+2,mr0+4.6])tA.push(cil(12,.3).translate(xc,VB-6,y),cil(.25,.65).translate(xc,VB+.1,y));
}
        /* en diagonal sólo por las caras libres de cada poste (en el doble, no entre las dos piezas encoladas) */
        const postesX=[];for(const q of piezasX){const u=postesX.find(P=>Math.abs(P[1]-q[0])<.01);if(u)u[1]=q[1];else postesX.push([...q]);}
        for(const [p0,p1] of postesX)for(const [xf,sg] of [[p0,1],[p1,-1]])for(const y of [mr0+3,mr1-3]){const zs=FRB0+4,cx=xf+sg*Math.sin(th)*4.5,cz=zs-Math.cos(th)*4.5;tB.push(cil(9,.25).rotateZ(sg*th).translate(cx,cz,y));}
        VJ.push({id:'FRE-TA',nm:'FRE-TA · tornillos de arriba de los postes',mat:'acero',g:tA,fn:'Arriba de cada pieza de poste, 2 tornillos estructurales de 6 × 120 desde arriba de la solera alta, por los 64 mm que quedan libres al lado del 2″ × 6″: atraviesan los 38 de la solera y entran 80 en la testa del poste. Pre-agujerear la solera con mecha de 5.',sec:'tornillo estructural 6 × 120',med:`${tA.length/2} tornillos`});
        VJ.push({id:'FRE-TB',nm:'FRE-TB · tornillos de abajo de los postes (en diagonal)',mat:'acero',g:tB,fn:'Abajo, tornillos de 5 × 90 en diagonal, 2 por cada costado libre del poste (4 por poste; en los dobles, no entre las dos piezas encoladas): entran por el costado a 4 cm de la solera, a 30° de la vertical, bajando hacia el poste, atraviesan la punta del poste y se clavan en la solera. Pre-agujerear el primer centímetro para que no raje.',sec:'tornillo 5 × 90',med:`${tB.length} tornillos`});}
      for(const q of VJ)Pt(q.id,q.nm,q.mat,q.g,{fn:q.fn,sec:q.sec,med:q.med},{...TE,tags:[...TE.tags,'despiece',q.id.split('-')[0]]});
      if(cmI.length){if(cvE.length)Pt(d.id+'g',`${d.id} · contravidrios de los paños fijos`,'euc',[...cvE,...cvI],{fn:'Paños fijos de abajo (SUPUESTO, a confirmar por Maxi: secciones y de qué lado va el contravidrio). Galce armado con listones de eucalipto cepillado de 2 × 2 en los 4 lados: afuera un listón fijo al ras de la cara del marco, encolado y clavado, con sellador contra el marco; el vidrio 3+3 asienta en silicona neutra con 3 mm de luz contra el marco en todo el perímetro; adentro el contravidrio de 2 × 2 clavado con clavos sin cabeza y sin cola, para poder cambiar el vidrio desde adentro. El listón de afuera de abajo lleva el sellador arriba para que el agua no entre al galce.',sec:'listones de eucalipto 2 × 2 (afuera fijo, adentro desmontable)'},{...TE});
        Pt(d.id+'cm',`${d.id} · contramarcos interiores`,'euc',cmI,{fn:'Contramarco interior (SUPUESTO, a confirmar por Maxi): tabla de eucalipto cepillada de 7 × 2 que pisa 1 cm el marco y queda en el plano del revestimiento de adentro (que se asume de 2 de espesor sobre los parantes): el revestimiento llega hasta el canto del contramarco. Entre dos vanos va una sola tabla de 14 × 2. Abajo baja hasta el piso y hace de zócalo. Junto al muro de piedra (vano 1) no lleva: el marco va contra la piedra con sellador. Esquinas a inglete, clavado sin cabeza.',sec:'eucalipto cepillado 7 × 2 (entre vanos 14 × 2)'},{...TE});}
      const W=f1((xb-xa)/100),hf=f1((DU(YF)-H_EP)/100);
      Pt(d.id,`${d.id} · Dormer al jardín`,'chapa',ch,{fn:`Dormer de un agua sobre el ${d.local}, al ras de la fachada. Laterales y frente revestidos en chapa negra. Alto libre adentro: ${f1((DU(400)-H_EP)/100)} junto a la cumbrera, ${hf} en el frente.`,sec:'chapa lisa negra sobre fenólico',med:`${W} m de ancho libre · techo a 4°`},{...TE});
      if(d.integrada){const yc=YT+AL,zc=DT(yc),c0=xa-7.5,c1=xb+7.5;/* Maxi 3/12: cenefa de 1″ × 5″ que tapa las cabezas de los cabios del dormer, como la del volado del estudio */
        Pt('CEN-2','CEN-2 · Cenefa del alero del dormer al jardín','cabio',[box(c0,c1,zc-12.7,zc,yc,yc+2.5)],{fn:`Tabla de 1″ × 5″ (2,5 × 12,7) clavada a la punta de los cabios de 2″ × 6″ del dormer corrido, de punta a punta del alero. Arriba al ras del machimbre (queda bajo la chapa); abajo asoman 2,3 cm de cabio. Cabeza de los clavos hacia el jardín, 2 clavos 2½″ por cabio.`,sec:'tabla 1″ × 5″ (2,5 × 12,7)',med:`${((c1-c0)/100).toFixed(2).replace('.',',')} m`},{group:'Techo',tags:['techo','terminaciones']});}
      if(d.integrada){
        Pt(d.id+'w',`${d.id} · viga del frente (2″×6″ parado, ya puesto)`,'cabio',vf,{fn:'El 2″×6″ parado que Maxi ya puso bajo los cabios, a lo largo de todo el frente (01/12). Queda como viga: no se toca. SUPUESTO: su cara de afuera al ras del frente; medir dónde quedó.',sec:'2″×6″ parado (5 × 15)',med:`largo ${f1((xb+7.5-fx0)/100)} m`},{...TE});}
      if(d.integrada)Pt(d.id+'e',`${d.id} · esqueleto`,'cabio',es,{fn:`Frente (Maxi 01/12), todo de 12 de fondo como los marcos: 1) solera baja de 2″×5″ acostada (12 × 5), corrida sobre el entrepiso y atornillada cada 40; 2) solera alta de 2″×5″ acostada, corrida bajo el 2″×6″ parado que ya está, clavada desde abajo cada 30; 3) parantes dobles de 2″×5″ de canto (dos de 5 × 12 pegados y atornillados = 10 × 12) en cada separación entre ventanas, a presión entre las soleras y con 2 tornillos en diagonal arriba y abajo; 4) recién ahí sacar los puntales; 5) marcos de las ventanas con 1 cm de espuma por los 4 lados contra soleras y parantes. Donde caen las paredes del baño (x 3,70 y 5,70) no van parantes: el marco se atornilla a la pared. En las puntas, las columnas C-12 y C-13 llegan a la solera alta.`,sec:'2″×5″ soleras y parantes · 2″×6″ cabios y cabezal',med:`${nr+1} cabios de dormer · ${2*(W2.length-1-(d.postes||[]).length)} parantes de 2″×5″ (alto ${f1((SA-Z0-5)/100)} m)`},{...TE});
      else Pt(d.id+'e',`${d.id} · esqueleto`,'cabio',es,{fn:`Cómo se arma (en este orden): 1) atornillar un cabio nuevo a cada cabio que queda de borde (x ${f1(xl/100)} y ${f1(xr/100)}): cabios dobles; 2) cabezal doble de 2″×6″ contra la cumbrera, entre los dobles; 3) sacar los cabios del medio; 4) solera baja sobre la viga de borde de la fachada (verificar que tome el frente: ~${Math.round((xb-xa)/100*180)} kg), montantes de 2″×4″ cada 40, dintel doble sobre la ventana y solera alta doble; 5) laterales: solera inclinada sobre cada cabio doble y montantes cada 40; 6) cabios del dormer de 2″×6″ cada ~50, colgados del cabezal con estribos y apoyados en la solera alta, 25 de alero; 7) machimbre, barrera de vapor, aislación de 50, fenólico y chapa; babetas a los costados y cupertina al frente.`,sec:'2″×6″ cabios, cabezal y dobles · 2″×4″ montantes y soleras',med:`${nr+1} cabios de dormer · ${sx.length} montantes al frente`},{...TE});
      Pt(d.id+'t',`${d.id} · techo de chapa`,'techo',tc,{fn:'Chapa sinusoidal como el resto, a 4° (pendiente mínima con solape de una onda y sellador).'},{...TE});
      Pt(d.id+'z',`${d.id} · zinguería`,'acero',fl,{fn:'Babetas a los dos costados (chapa plegada bajo la chapa del faldón y contra el lateral) y cupertina al frente.'},{...TE});
      if(mk.length)Pt(d.id+'m',`${d.id} · marco de la ventana`,d.integrada?'euc':'roble',mk,{fn:d.integrada?'Marco de las ventanas del dormer corrido, de piso a techo: paño fijo abajo y hoja proyectante arriba. Eucalipto de 2″ × 5″ de canto (5 a la vista, 12 de fondo) forrando el costado del vano, al ras de los parantes del frente (Maxi 01/12). Esquinas a rebajo simple (Maxi 2/12): el umbral y el cabezal pasan enteros y llevan en cada punta un rebaje de 19 mm de profundidad × 38 mm de largo en todo el fondo de la pieza; los parantes, con corte recto y sin rebaje, apoyan en el fondo del rebaje y traban contra el hombro. 3 tornillos 5 × 70 por esquina, desde la cara de afuera del travesaño hacia la testa del parante: a 20 mm de cada canto y uno al centro, alineados a 19 mm de la punta; cabeza fresada al ras. Pegado con cola PU D4.':'Ventana del dormer: paño fijo arriba y hoja proyectante abajo, sobre la franja de ventanas VE de la fachada.',...(d.integrada?{sec:'eucalipto 2″ × 5″ de canto (5 × 12)'}:{})},{...TE});
      Pt(d.id+'v',`${d.id} · vidrios`,'glass',gl,{fn:d.integrada?'Paños fijos de abajo: laminado 3+3 incoloro (6,4 mm, 15 kg/m²), el mismo que las hojas que abren (Maxi 30/11). Van hasta el piso, por eso de seguridad.':'Vidrios del dormer.',...(d.integrada?{sec:'laminado 3+3 (6,4 mm)'}:{})},{...TE,opt:{noEdges:true}});
      if(d.integrada&&d.xl<XS+100&&xa-7.5>XS+31)Pt(d.id+'f',`${d.id} · cierre de la punta sur`,'chapa',[box(XS+30,xa-7.5,H_EP,352,YF-7,YF+6)],{fn:'Con el dormer corrido la franja VE-1…3 se reemplaza por las ventanas del dormer, de piso a techo; este paño cierra lo que queda de VE-1 al sur.'},{...TE});}
    if(DORM_ALT(p)){/* DM-3: altillo, faldón norte del ala (hacia la pileta), un agua a 6° */
      const D=DORM_A,T6=Math.tan(6*Math.PI/180),DT=x=>495-(x-D.x0)*T6,DU=x=>DT(x)-15,RW=x=>wingZ(x)+6,RU=x=>wingZ(x)-15,XF=D.xf,ym=(D.y0+D.y1)/2,yw0=ym-120,yw1=ym+120,zw0=350,zw1=440;
      const es=[],ch=[],gl=[],mk=[],tc=[],fl=[];
      for(const y of [D.y0-5,D.y1+5])es.push(slabX(y-5,y+5,[2103,RU(2103)],[2442,RU(2442)],15));/* cabios dobles del ala (supuestos 2″×6″) a los lados */
      es.push(box(D.x0-10,D.x0,RU(D.x0),RU(D.x0)+15,D.y0,D.y1));/* cabezal doble arriba */
      es.push(box(XF-7,XF+5,RW(XF)-2,RW(XF)+3,D.y0-10,D.y1+10),box(XF-7,XF+5,DU(XF)-10,DU(XF),D.y0-10,D.y1+10),box(XF-7,XF+5,zw1,zw1+15,yw0-5,yw1+5),box(XF-7,XF+5,zw0-5,zw0,yw0-5,yw1+5));
      for(let y=D.y0-10;y<=D.y1+5;y+=40){const inW=y>yw0-5&&y<yw1;if(!inW)es.push(box(XF-7,XF+5,RW(XF)+3,DU(XF)-10,y,y+5));else es.push(box(XF-7,XF+5,RW(XF)+3,zw0-5,y,y+5),box(XF-7,XF+5,zw1+15,DU(XF)-10,y,y+5));}
      es.push(box(XF-7,XF+5,RW(XF)+3,zw1,yw0-10,yw0-5),box(XF-7,XF+5,RW(XF)+3,zw1,yw1+5,yw1+10));
      for(const y of [D.y0-10,D.y1+5]){es.push(wXZ(y,y+5,D.x0,XF-7,x=>RW(x),x=>RW(x)+5));for(let x=D.x0+40;x<XF-10;x+=40){const zb=RW(x)+5,zt=DU(x);if(zt-zb>8)es.push(box(x-2.5,x+2.5,zb,zt,y,y+5));}}
      const nr=Math.max(2,Math.round((D.y1-D.y0)/50));for(let i=0;i<=nr;i++){const y=D.y0-5+(D.y1-D.y0+10)*i/nr;es.push(slabX(y-2.5,y+2.5,[D.x0,DU(D.x0)],[XF+25,DU(XF+25)],15));}
      es.push(slabX(D.y0-12,D.y1+12,[D.x0,DT(D.x0)],[XF+28,DT(XF+28)],2.5));tc.push(slabX(D.y0-15,D.y1+15,[D.x0-8,DT(D.x0-8)+3],[XF+30,DT(XF+30)+3],3));
      for(const [y0,y1] of [[D.y0-12,D.y0-10],[D.y1+10,D.y1+12]])ch.push(wXZ(y0,y1,D.x0,XF+5,RW,DT));
      ch.push(box(XF+5,XF+6.5,RW(XF),zw0,D.y0-12,D.y1+12),box(XF+5,XF+6.5,zw1,DT(XF+6),D.y0-12,D.y1+12),box(XF+5,XF+6.5,zw0,zw1,D.y0-12,yw0),box(XF+5,XF+6.5,zw0,zw1,yw1,D.y1+12));
      for(const [y0,y1] of [[D.y0-17,D.y0-12],[D.y1+12,D.y1+17]])fl.push(wXZ(y0,y1,D.x0-8,XF+5,RW,x=>RW(x)+10));fl.push(box(XF+5,XF+12,RW(XF),RW(XF)+12,D.y0-15,D.y1+15),box(XF+29,XF+31,DT(XF+30)-2,DT(XF+30)+4,D.y0-15,D.y1+15));
      mk.push(box(XF+1,XF+6,zw0,zw0+5,yw0,yw1),box(XF+1,XF+6,zw1-5,zw1,yw0,yw1),box(XF+1,XF+6,zw0,zw1,yw0,yw0+5),box(XF+1,XF+6,zw0,zw1,yw1-5,yw1));gl.push(box(XF+3,XF+3.6,zw0+5,zw1-5,yw0+5,yw1-5));
      Pt(D.id,`${D.id} · Dormer del altillo (a la pileta)`,'chapa',ch,{fn:`Dormer de un agua en el faldón norte del ala, mirando a la pileta (queda adelante a la derecha). Frente retirado ${f1((2442-XF)/100)} del alero. Alto libre adentro: ${f1((DU(XF)-H_ALT)/100)} en el frente; la ventana tiene antepecho de ${f1((zw0-H_ALT)/100)}.`,sec:'chapa lisa negra sobre fenólico',med:`${f1((D.y1-D.y0)/100)} m de ancho libre · techo a 6°`},{...TE,tags:['TE','techos','dormers','altillo']});
      Pt(D.id+'e',`${D.id} · esqueleto`,'cabio',es,{fn:'Cómo se arma: 1) cabios dobles del ala a cada lado del hueco (los del ala no están relevados: supongo 2″×6″ cada ~60; medirlos antes); 2) cabezal doble bajo la cumbrera; 3) cortar los cabios del medio y colgarlos del cabezal; 4) frente sobre el faldón: solera sobre los cabios, montantes de 2″×4″ cada 40, dintel doble, solera alta doble; 5) laterales con solera inclinada y montantes cada 40; 6) cabios del dormer de 2″×6″ cada ~50 con 25 de alero; 7) machimbre, aislación, fenólico, chapa, babetas, cupertina y la babeta de pie al frente.',sec:'2″×6″ y 2″×4″'},{...TE,tags:['TE','techos','dormers','altillo']});
      Pt(D.id+'t',`${D.id} · techo de chapa`,'techo',tc,{fn:'Chapa a 6°.'},{...TE});Pt(D.id+'z',`${D.id} · zinguería`,'acero',fl,{fn:'Babetas a los costados, babeta de pie al frente (donde el frente apoya en el faldón) y cupertina.'},{...TE});
      Pt(D.id+'m',`${D.id} · marco de la ventana`,'roble',mk,{fn:'Ventana de 2,40 × 0,90, paño fijo o proyectante.'},{...TE});Pt(D.id+'v',`${D.id} · vidrio`,'glass',gl,{fn:'Vidrio del dormer del altillo.'},{...TE,opt:{noEdges:true}});}}
  /* techos */
  const zT2=y=>478+(y+81)*(29/433);   // cara inferior de T-02 (faldón al patio)
  if(p.techos){for(const t of M.TECHOS){if(t.linea)continue;let g;const [x0,x1]=[Math.min(...t.poly.map(q=>q[0])),Math.max(...t.poly.map(q=>q[0]))];
    if(t.id==='T-01'){/* faldón con los agujeros de las lucarnas (siguen a las lucarnas si se mueven) */let tp=t.poly;if(p.dormers==='cg')tp=[[XS-43,352],[2523,352],[2523,690],[1342,690],[1342,DORM_Y0],[XS-43,DORM_Y0]];/* corrido hasta la galería: queda sólo la tira de la cumbrera y el faldón desde la galería */
      else if(DORM_ON(p)){/* dormers al ras de la fachada: el faldón se corta de la cumbrera al borde, alero incluido */const n=[];for(const q of t.poly){n.push(q);}tp=[[XS-43,352],[2523,352],[2523,690],[993,690],[993,738],...[...DORM_J_(p)].reverse().flatMap(d=>d.xa-7.5<=XS+5?[[d.xb+7.5,738],[d.xb+7.5,DORM_Y0],[XS-43,DORM_Y0]]:[[d.xb+7.5,738],[d.xb+7.5,DORM_Y0],[d.xa-7.5,DORM_Y0],[d.xa-7.5,738]]),...(DORM_J_(p).some(d=>d.xa-7.5<=XS+5)?[]:[[XS-43,738]])];}const sh=new THREE.Shape(tp.map(q=>new THREE.Vector2(q[0],-q[1])));
      for(const l of M.TECHOS.filter(l=>/^LU-/.test(l.id)&&!DORM_SKIP(p).includes(l.id))){const xs=l.poly.map(q=>q[0]),ys=l.poly.map(q=>q[1]);/* el agujero nunca toca el borde del faldón */const eave=Math.max(...xs)>993?690:738;if(Math.max(...ys)>eave-10)ys.push(...ys.map(()=>eave-10)),ys.splice(0,ys.length,...ys.map(y=>Math.min(y,eave-10)));if(Math.min(...xs)<x0+10||Math.max(...xs)>x1-10)continue;sh.holes.push(new THREE.Path([[Math.min(...xs),Math.min(...ys)],[Math.min(...xs),Math.max(...ys)],[Math.max(...xs),Math.max(...ys)],[Math.max(...xs),Math.min(...ys)]].map(q=>new THREE.Vector2(q[0],-q[1]))));}
      g=[geo.mapGeo(new THREE.ExtrudeGeometry(sh,{depth:6,bevelEnabled:false,curveSegments:1}),(u,v,w)=>[u,lin(ROOF.ridge,ROOF.front,-v)+w,-v])];}
    else if(t.id==='T-02'){const y0=Math.min(...t.poly.map(q=>q[1]));g=slabY(x0,x1,[y0,zT2(y0)],[352,507],6);}
    else if(t.id==='T-03'){const z3=y=>255+(y+2)*(252/354);const q=pts=>box8([...pts.map(([x,y])=>[x,z3(y),y]),...pts.map(([x,y])=>[x,z3(y)+6,y])]);g=[slabY(1322,1771,[-2,255],[352,507],6),slabY(2442,2523,[-2,255],[352,507],6),q([[1771,4],[2103,338],[2103,352],[1771,352]]),q([[2103,338],[2442,4],[2442,352],[2103,352]])];}
    else if(t.id==='T-04'||t.id==='T-07'){/* vidrios sueltos: uno por tramo entre cabios (cada 1,30) y dos a lo largo, cortados en la correa CR-1 (y 8,08) */
      const zg=y=>407-(y-581)*(161/360)+1;const xs=[];for(let x=1350;x<=2920;x+=130)xs.push(x);xs.push(2946);const xr=xs.filter(x=>x>=x0-1&&x<=x1+1);if(xr[0]>x0+1)xr.unshift(x0);if(xr[xr.length-1]<x1-1)xr.push(x1);g=[];
      for(let i=0;i<xr.length-1;i++)if(xr[i+1]-xr[i]>12)for(const [ya,yb] of [[690,807],[809,965]])g.push(slabY(xr[i]+3.5,xr[i+1]-3.5,[ya,zg(ya)],[yb,zg(yb)],1));}
    else if(t.id==='T-08'){const c=y=>AO.u(y)+7.8;g=[slabY(AO.xS,AO.xN,[AO.yW,c(AO.yW)],[-2,c(-2)],1),slabY(2523,AO.xN,[-2,c(-2)],[AO.yT,c(AO.yT)],1)];}/* Maxi 22/11: llega a y 0,02, debajo de la chapa de T-05 que baja a apoyarse */
    else if(t.id==='T-05'){const z=y=>lin([38,283],[352,507],y);g=[slabY(2523,2951,[352,507],[690,lin(ROOF.ridge,ROOF.front,690)],6),slabY(2523,AO.xN,[-3,z(-3)],[352,507],6),slabY(AO.xN,2951,[38,283],[352,507],6)];}/* Maxi 22/11: sobre T-08 la chapa baja hasta y −0,03 y apoya en la de T-08 */
    else if(t.id==='T-06'){const q=(pts)=>box8([...pts.map(([x,y])=>[x,wingZ(x),y]),...pts.map(([x,y])=>[x,wingZ(x)+6,y])]);g=[q([[1771,-828],[2103,-828],[2103,338],[1771,4]])];
      if(DORM_ALT(p)){const D=DORM_A;g.push(q([[2103,-828],[2442,-828],[2442,D.y0-7.5],[2103,D.y0-7.5]]),q([[2103,D.y1+7.5],[2442,D.y1+7.5],[2442,4],[2103,338]]),q([[2103,D.y0-7.5],[D.x0,D.y0-7.5],[D.x0,D.y1+7.5],[2103,D.y1+7.5]]),q([[D.xf+8,D.y0-7.5],[2442,D.y0-7.5],[2442,D.y1+7.5],[D.xf+8,D.y1+7.5]]));}
      else g.push(q([[2103,-828],[2442,-828],[2442,4],[2103,338]]));}
    else if(DORM_SKIP(p).includes(t.id))continue;
    else if(t.id.startsWith('LU')){/* Lucarna (Maxi, 13/10). Todo se arma en el plano del faldón (cortes a escuadra, nada a plomo):
        x a lo largo de la cumbrera, t pendiente abajo, h perpendicular al faldón (0 = cara de la chapa).
        · Marco fijo: 2″×6″ de canto alrededor del agujero, de h −6 a h 14.
        · Marco móvil: 2″×6″ de canto por AFUERA del fijo (luz 0,5), de h 3 a h 17; vidrio de 1 cm apoyado en su canto, al ras de los lados.
        · Listón de 1″×1″ adentro del móvil, con burlete de 0,5 abajo: al cerrar apoya en el canto del fijo, así el vidrio queda 3 cm por encima del fijo.
        · Bisagras: un cabezal de 7,5 × 3 sobre la chapa, del lado de la cumbrera; bisagras de libro con el eje en la arista donde se juntan
          la cara de arriba del cabezal y la cara de afuera del faldón del móvil (h 3). Una hoja de la bisagra va atornillada arriba del cabezal y la otra
          en la cara de afuera del móvil. Al abrir, el faldón del móvil se aleja de la chapa (no la toca).
        · Dos hojas (tipo garage): la de arriba gira en esas bisagras; la de abajo cuelga de bisagras en la arista de abajo de la junta (h 3, del lado de adentro),
          así las dos hojas se pliegan en Λ sin que los faldones se choquen; el borde de abajo corre con rueditas por dos rieles a los lados (h 3). */
      const xs=t.poly.map(q=>q[0]),ys=t.poly.map(q=>q[1]),X0=Math.min(...xs),X1=Math.max(...xs),Y0=Math.min(...ys),Y1=Math.max(...ys),zr=y=>lin(ROOF.ridge,ROOF.front,y)+6;
      const al=Math.atan2(ROOF.ridge[1]-ROOF.front[1],ROOF.front[0]-ROOF.ridge[0]),ca=Math.cos(al),sa=Math.sin(al);
      const B=new THREE.Matrix4().makeBasis(new THREE.Vector3(1,0,0),new THREE.Vector3(0,ca,sa),new THREE.Vector3(0,-sa,ca)).setPosition(0,zr(Y0),Y0);
      const W=(h,tt)=>new THREE.Vector3(0,h,tt).applyMatrix4(B);/* punto local → mundo (y,z del eje) */
      const T=(Y1-Y0)/ca,c=5,H=14,gap=.5,f=5,FH=14,L1=2.5,WS=.5,GL=1,top=H+WS+L1,hb=top-FH;
      const bx=(xa,xb,h0,h1,t0,t1,M)=>{const g0=box(xa,xb,h0,h1,t0,t1);return M?g0.applyMatrix4(new THREE.Matrix4().multiplyMatrices(B,M)):g0.applyMatrix4(B);};
      Pt(t.id+'z',`${t.id} · marco fijo`,'roble',[bx(X0-c,X0,-6,H,-c,T+c),bx(X1,X1+c,-6,H,-c,T+c),bx(X0,X1,-6,H,-c,0),bx(X0,X1,-6,H,T,T+c)],{fn:'Marco fijo de 2″×6″ de canto alrededor del agujero del faldón, cortado a escuadra. Su canto de arriba recibe el listón con burlete del marco móvil.',sec:'2″×6″ de canto'},{group:'Techos',tags:['TE','techos',t.id]});
      const ox0=X0-c-gap-f,ox1=X1+c+gap+f,ot0=-c-gap-f,ot1=T+c+gap+f,two=p.luTipo==='2',tm=(ot0+ot1)/2;
      const lado=p.luTipo==='4'?(luLados(M,p)[t.id]||0):0,costado=!!lado,slide=p.luTipo==='3'||(p.luTipo==='4'&&!lado);const angDeg=Math.min(LUZ[t.id]||0,slide||costado?100:two?85:LU_ABRE),ang=(slide||costado?0:angDeg)*Math.PI/180;
      const RXl=(a,h,tt)=>new THREE.Matrix4().makeTranslation(0,h,tt).multiply(new THREE.Matrix4().makeRotationX(a)).multiply(new THREE.Matrix4().makeTranslation(0,-h,-tt));
      const MU=RXl(-ang,hb,ot0);/* hoja de arriba (o única): gira en el eje de las bisagras (t ot0, h 3) */
      const jm=new THREE.Vector3(0,hb,tm).applyMatrix4(MU);const ML=new THREE.Matrix4().makeTranslation(0,jm.y-hb,jm.z-tm).multiply(RXl(ang,hb,tm));
      const nh=Math.max(2,Math.round((ox1-ox0)/70));const hxs=[...Array(nh)].map((_,k)=>ox0+12+(ox1-ox0-24)*(nh===1?.5:k/(nh-1)));
      const leaf=(ta,tb,M,sub,shB)=>{/* shB: travesaño de abajo sin faldón (sólo de h 14,5 a 17) para que pase por arriba del marco fijo al plegarse */const fr=[bx(ox0,ox0+f,hb,top,ta,tb,M),bx(ox1-f,ox1,hb,top,ta,tb,M),bx(ox0+f,ox1-f,hb,top,ta,ta+f,M),bx(ox0+f,ox1-f,shB?H+WS:hb,top,tb-f,tb,M)];
        const ix0=ox0+f,ix1=ox1-f,st=[],ws=[],sT=ta<=ot0+.1,sB=tb>=ot1-.1,it0=sT?ta+f:ta+f,it1=sB?tb-f:tb-f;
        st.push(bx(ix0,ix0+L1,top-L1,top,it0,it1,M),bx(ix1-L1,ix1,top-L1,top,it0,it1,M));ws.push(bx(ix0,ix0+L1,H,H+WS,it0,it1,M),bx(ix1-L1,ix1,H,H+WS,it0,it1,M));
        if(sT){st.push(bx(ix0+L1,ix1-L1,top-L1,top,it0,it0+L1,M));ws.push(bx(ix0+L1,ix1-L1,H,H+WS,it0,it0+L1,M));}
        if(sB){st.push(bx(ix0+L1,ix1-L1,top-L1,top,it1-L1,it1,M));ws.push(bx(ix0+L1,ix1-L1,H,H+WS,it1-L1,it1,M));}
        Pt(t.id+'m'+sub,`${t.id} · marco móvil${two?(sub?' de abajo':' de arriba'):''}`,'roble',[...fr,...st],{fn:'Marco móvil de 2″×6″ de canto que calza por afuera del fijo, cortado a escuadra; adentro, listón de 1″×1″ que al cerrar apoya en el canto del fijo. Arrastralo hacia arriba para abrir y hacia abajo para cerrar.',sec:'2″×6″ de canto + listón 1″×1″',med:`${f1((ox1-ox0)/100)} × ${f1((tb-ta)/100)} m (exterior, medido sobre el faldón)`},{group:'Techos',tags:['TE','techos',t.id]});
        Pt(t.id+'w'+sub,`${t.id} · burlete${two?(sub?' (abajo)':' (arriba)'):''}`,'acero',ws,{fn:'Burlete de goma bajo el listón de 1″×1″: sella contra el canto del marco fijo.'},{group:'Techos',tags:['TE','techos',t.id]});
        return bx(ox0,ox1,top,top+GL,ta,tb,M);};
      /* bisagras de la cumbrera: cabezal fijo + hoja fija (estáticos) y hoja móvil + nudo (se mueven con el marco) */
      const fixedH=[bx(ox0,ox1,0,hb,ot0-7.5,ot0)],movH=[];for(const xh of hxs){fixedH.push(bx(xh-5,xh+5,hb,hb+.25,ot0-4,ot0-.6));movH.push(bx(xh-5,xh+5,hb,hb+4,ot0-.25,ot0,MU),bx(xh-5,xh+5,hb-.6,hb+.6,ot0-.6,ot0+.0,MU));}
      if(costado){/* corrediza hacia el costado: sube 12 (rampa al final de los rieles) y corre paralela a la cumbrera; rieles arriba y abajo de la hoja, sobre postes a la chapa */
        const W0=ox1-ox0,CR=LU_CARRERA(W0),LIFT=12,off=a=>({h:Math.min(a/12,1)*LIFT,x:lado*Math.max(0,(a-12)/88)*CR});const o0=off(angDeg);
        const MS=new THREE.Matrix4().makeTranslation(o0.x,o0.h,0);g=[leaf(ot0,ot1,MS,'')];
        const wh=[];for(const tt of [ot0-2.5,ot1+2.5])for(const xr of [ox0+18,ox1-18])wh.push(bx(xr-3,xr+3,hb+5,hb+10,tt-1.5,tt+1.5,MS));
        Pt(t.id+'k',`${t.id} · ruedas`,'acero',wh,{fn:'Cuatro ruedas, dos arriba y dos abajo de la hoja: trepan la rampa del final del riel (sube 12, despega del burlete) y corren de costado.'},{group:'Techos',tags:['TE','techos',t.id]});
        const rh0=hb+LIFT+5-3,rh1=hb+LIFT+5,xa=lado>0?ox0+10:ox0-CR-2,xb=lado>0?ox1+CR+2:ox1-10,rl=[];
        for(const tt of [ot0-2.5,ot1+2.5]){rl.push(bx(xa,xb,rh0,rh1,tt-2,tt+2));for(let xx=xa+8;xx<xb;xx+=Math.max(60,(xb-xa-16)/Math.ceil((xb-xa-16)/90))){const w0=new THREE.Vector3(xx,rh0,tt).applyMatrix4(B);const zr0=roofZ(w0.z,xx)+6;rl.push(box(xx-2,xx+2,zr0,w0.y,w0.z-2,w0.z+2));}}
        fixedH.length=0;fixedH.push(...rl);
        const nv=new THREE.Vector3(0,ca,sa);HINGE[t.id]={vec:a=>{const o=off(a);return nv.clone().multiplyScalar(o.h).add(new THREE.Vector3(o.x,0,0));},max:100,parts:[t.id+'m',t.id+'w',t.id,t.id+'k'],ang:angDeg};}
      else if(!two&&!slide){const gl=leaf(ot0,ot1,MU,'');g=[gl];
        Pt(t.id+'k',`${t.id} · bisagras (parte móvil)`,'acero',movH,{fn:'Hojas de las bisagras atornilladas a la cara de afuera del marco móvil, con el nudo en la arista de abajo.'},{group:'Techos',tags:['TE','techos',t.id]});
        const A=W(hb,ot0);HINGE[t.id]={y:A.z,z:A.y,s:-1,max:LU_ABRE,parts:[t.id+'m',t.id+'w',t.id,t.id+'k'],dm:t.id+'d',ang:angDeg};
        if(ang>.01){const dm=[];for(const [xd,xo] of [[ox0-2,ox0],[ox1+2,ox1]]){const a=W(1.5,T*.55),b=new THREE.Vector3(xd,hb+5,ot0+(ot1-ot0)*.35).applyMatrix4(new THREE.Matrix4().multiplyMatrices(B,MU));a.x=xd;dm.push(rod(a.toArray(),b.toArray(),1.3,8));}
          Pt(t.id+'d',`${t.id} · amortiguadores a gas`,'acero',dm,{fn:'Dos pistones a gas por afuera de los costados: abajo en un taco sobre la chapa, arriba en la cara de afuera del marco móvil.'},{group:'Techos',tags:['TE','techos',t.id]});}}
      else if(two){g=[leaf(ot0,tm,MU,'')];const gl2=leaf(tm,ot1,ML,'2',true);Pt(t.id+'v2',`${t.id} · vidrio de abajo`,'glass',[gl2],{fn:'Vidrio de la hoja de abajo, apoyado en el canto del marco móvil, al ras de los lados.'},{group:'Techos',tags:['TE','techos',t.id]});
        /* bisagras del medio: nudo en la arista de abajo de la junta (h 3); una hoja en la cara de abajo de cada travesaño */
        const mu=[],ml=[];for(const xh of hxs){mu.push(bx(xh-5,xh+5,hb-.25,hb,tm-4,tm,MU),bx(xh-5,xh+5,hb-.6,hb+.6,tm-.6,tm+.6,MU));ml.push(bx(xh-5,xh+5,hb-.25,hb,tm,tm+4,ML));}
        /* rueditas en el borde de abajo y rieles a los lados */
        const rd=[],rl=[];for(const xr of [ox0-1.5,ox1+1.5]){rd.push(bx(xr-1.5,xr+1.5,hb-2,hb+1,ot1-6,ot1-2,ML));rl.push(bx(xr-1.5,xr+1.5,0,hb-2,ot0+10,ot1));}
        Pt(t.id+'k',`${t.id} · bisagras (hoja de arriba)`,'acero',[...movH,...mu],{fn:'Bisagras de la cumbrera (parte móvil) y de la junta entre hojas.'},{group:'Techos',tags:['TE','techos',t.id]});
        Pt(t.id+'k2',`${t.id} · bisagras y rueditas (hoja de abajo)`,'acero',[...ml,...rd],{fn:'Hoja inferior de las bisagras de la junta y rueditas que corren por los rieles.'},{group:'Techos',tags:['TE','techos',t.id]});
        fixedH.push(...rl);
        const A=W(hb,ot0),J=W(hb,tm);HINGE[t.id]={y:A.z,z:A.y,s:-1,max:85,parts:[t.id+'m',t.id+'w',t.id,t.id+'k'],ang:angDeg,fold:{parts:[t.id+'m2',t.id+'w2',t.id+'v2',t.id+'k2'],y:J.z,z:J.y}};}
      else{/* corrediza hacia arriba: primero sube 12 (las ruedas trepan una rampa al final del riel) y después corre hacia la cumbrera, por rieles que siguen en voladizo más allá de la cumbrera */
        const LS=ot1-ot0+5,LIFT=12,off=a=>({h:Math.min(a/12,1)*LIFT,t:-Math.max(0,(a-12)/88)*LS});const o0=off(angDeg);
        const MS=new THREE.Matrix4().makeTranslation(0,o0.h,o0.t);g=[leaf(ot0,ot1,MS,'')];
        const wh=[];for(const xr of [ox0-2.5,ox1+2.5])for(const tt of [ot0+15,ot1-15])wh.push(bx(xr-1.5,xr+1.5,hb+5,hb+10,tt-3,tt+3,MS));
        Pt(t.id+'k',`${t.id} · ruedas`,'acero',wh,{fn:'Cuatro ruedas en los costados del marco móvil: trepan la rampa del final del riel (sube 12) y después corren hacia la cumbrera.'},{group:'Techos',tags:['TE','techos',t.id]});
        const rh0=hb+LIFT+5-3,rh1=hb+LIFT+5,ta0=ot0-LS-5,rl=[];for(const xr of [ox0-2.5,ox1+2.5]){rl.push(bx(xr-2,xr+2,rh0,rh1,ta0,ot1-20),bx(xr-2,xr+2,hb+2,hb+5,ot1-20,ot1+2));
          for(let tt=ot1-30;tt>ta0;tt-=90){const w0=new THREE.Vector3(xr,rh0,tt).applyMatrix4(B);const zr0=roofZ(w0.z,xr)+6;rl.push(box(xr-2,xr+2,zr0,w0.y,w0.z-2,w0.z+2));}}
        fixedH.length=0;fixedH.push(...rl);
        const nv=new THREE.Vector3(0,ca,sa),sv=new THREE.Vector3(0,-sa,ca);HINGE[t.id]={vec:a=>{const o=off(a);return nv.clone().multiplyScalar(o.h).add(sv.clone().multiplyScalar(o.t));},max:100,parts:[t.id+'m',t.id+'w',t.id,t.id+'k'],ang:angDeg};}
      Pt(t.id+'b',costado?`${t.id} · rieles laterales`:slide?`${t.id} · rieles en voladizo`:`${t.id} · cabezal de bisagras${two?' y rieles':''}`,'roble',fixedH,{fn:'Cabezal de 7,5 × 3 sobre la chapa del lado de la cumbrera, con la hoja fija de cada bisagra arriba'+(two?'; rieles a los lados para las rueditas de la hoja de abajo':'')+'.'},{group:'Techos',tags:['TE','techos',t.id]});
      const yo=W(0,ot0-7.5);Pt(t.id+'c',`${t.id} · chapón de cumbrera`,'chapon',[slabY(ox0-12,ox1+12,[352,zr(352)+.6],[yo.z,zr(yo.z)+.6],.8)],{fn:'Chapa lisa desde la cumbrera hasta el cabezal de las bisagras, montada sobre la chapa acanalada; el cabezal y el faldón del marco móvil la cubren.'},{group:'Techos',tags:['TE','techos',t.id]});}
    else{const y0=Math.min(...t.poly.map(q=>q[1])),y1=Math.max(...t.poly.map(q=>q[1]));g=[slabY(x0,x1,[y0,roofZ(y0,x0)+8],[y1,roofZ(y1,x0)+8],3),slabY(x0,x0+6,[y0,roofZ(y0,x0)+6],[y1,roofZ(y1,x0)+6],10),slabY(x1-6,x1,[y0,roofZ(y0,x0)+6],[y1,roofZ(y1,x0)+6],10)];}
    const cat=(t.id==='T-04'||t.id==='T-07'||t.id.startsWith('LU'))?'glass':'techo';
    Pt(t.id,`${t.id} · ${t.nombre}`,cat,g,{...base(t),sec:`${t.mat||''}${t.pend?' · pendiente '+t.pend:''}`,med:`${f1((x1-x0)/100)} m de largo`},{...ex(t),group:'Techos',tags:['TE','techos']});}
    Pt('CU-1','CU-1 · Cumbrera principal','cabio',box(XS-43,2951,497,507,347,357),{fn:M.TECHOS.find(t=>t.id==='CU-1').nota,med:'30,1 m a +5,07 (sigue sobre el quincho)'},{group:'Techos',tags:['TE','techos']});
    Pt('CU-2','CU-2 · Cumbrera del ala','cabio',box(2098,2108,487,497,-828,337),{fn:'+4,97',med:'11,6 m'},{group:'Techos',tags:['TE','techos']});}

  /* objetos */
  {const sal=M.CHIMENEAS.find(c=>c.id==='SAL-1');if(sal&&p.techos){/* tiraje de la salamandra (Maxi): sube, corre junto al perfil W-1, atraviesa la cercha CER-2 y sube al pasar el final del quincho */
    const [sx,sy]=sal.pos,y=652,z=360,xe=2978,r=7.5;const pts=[[sx,200,y],[sx,z,y],[xe,z,y],[xe,585,y]];const g=[];for(let i=0;i<pts.length-1;i++)g.push(rod(pts[i],pts[i+1],r,16));
    g.push(rod([xe,585,y],[xe,600,y],r+3,16),box(xe-16,xe+16,605,608,y-16,y+16));Pt('TIR-SAL','TIR-SAL · tiraje de la salamandra','acero',g,{fn:'Caño de Ø15: sube de SAL-1, corre junto al perfil W-1, sale por la cercha CER-2 y sube al pasar el final del quincho, hasta +6,05 con sombrerete.',sec:'caño de acero Ø15'},{group:'Objetos',tags:['PB','objetos','SAL-1']});}}
  for(const c of M.CHIMENEAS){if(p.equip!==false&&(c.id==='MES-1'||c.id==='HEL-1'))continue;/* con equipamiento, la cocina la arma el escenario activo */let g;if(c.id==='SAL-1'){/* foto 11: cilindro verde con hombros redondeados arriba y abajo (cápsula) */const R=40,F=18,z0=30,z1=200,pr=[new THREE.Vector2(0,z0)];
      for(let i=0;i<=8;i++){const t=-Math.PI/2+i/8*Math.PI/2;pr.push(new THREE.Vector2(R-F+F*Math.cos(t),z0+F+F*Math.sin(t)));}
      for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;pr.push(new THREE.Vector2(R-F+F*Math.cos(t),z1-F+F*Math.sin(t)));}
      pr.push(new THREE.Vector2(0,z1));const lg=new THREE.LatheGeometry(pr,32);lg.translate(c.pos[0],0,c.pos[1]);g=lg;}
    else if(c.tipo==='hogar'&&c.box){const [x0,x1,z0,z1,y0,y1]=c.box;g=[box(x0,x1,0,20,y0,y1),box(x0,x1,20,110,y0,y0+20),box(x0,x1,20,110,y1-20,y1),box(x0,x1,110,150,y0,y1),box(x0,x0+(x1-x0)*.6,150,z1,y0+15,y1-15),box(x0,x0+12,20,110,y0+20,y1-20)];}
    else if(c.tipo==='hogar'){/* fotos 13 y 19 + video seg. 102: macizo de ladrillo saliente hasta el techo; boca baja al sur con dintel de ladrillo;
        al norte, nicho bajo arqueado para leña, mesada de madera y caja de estantes de madera embutida; ladrillo arriba hasta el techo. Maxi 19/10: corrido 0,58 al sur, hasta tocar el borde del entrepiso (x 1442) */
      const Y0=46,Y1=100,zt=y=>255+(y+2)*(252/354)-6,top=(xa,xb,z0)=>box8([[xa,z0,Y0],[xb,z0,Y0],[xb,z0,Y1],[xa,z0,Y1],[xa,zt(Y0),Y0],[xb,zt(Y0),Y0],[xb,zt(Y1),Y1],[xa,zt(Y1),Y1]]);
      g=[box(1442,1642,0,20,Y0,Y1+8),box(1442,1497,20,110,Y0,Y1),box(1587,1642,20,110,Y0,Y1),box(1492,1592,110,122,Y0,Y1+2),top(1442,1642,122),
         /* Maxi 9/11 (foto desde el living): la mitad norte llega hasta la pared de las ventanas, M-20, que sigue hasta el frente del hogar (Maxi 9/11, 2.ª vuelta con la foto: la pared revocada con los enchufes a la derecha del ladrillo es la punta de M-20; el hogar termina en x 17,995), sin pilar aparte. Abajo, nicho abierto y puerta doble de madera;
            arriba, nicho con estantes en marco de madera oscura; medidas sacadas de la foto (Maxi: «no son significativas») */
         box(1642,1799.5,0,10,Y0,Y1+6),box(1642,1649.5,10,100,Y0,Y1),box(1704,1714,10,100,Y0,Y1),box(1792,1799.5,10,100,Y0,Y1),box(1714,1792,10,100,Y0,Y1-4),box(1649.5,1704,10,100,Y0,Y0+10),
         box(1642,1799.5,100,125,Y0,Y1),top(1642,1799.5,245)];
      const est=[box(1642,1799.5,125,131,Y0,Y1+4),box(1642,1648.5,131,245,Y0,Y1),box(1793,1799.5,131,245,Y0,Y1),box(1642,1799.5,237,245,Y0,Y1),box(1648.5,1793,131,237,Y0,Y0+6),box(1648.5,1793,170,173,Y0+6,Y1-4),box(1648.5,1793,205,208,Y0+6,Y1-4),
         box(1649.5,1704,52,55,Y0+10,Y1-2),box(1714.5,1753,12,98,Y1-4,Y1),box(1754,1791.5,12,98,Y1-4,Y1)];
      Pt(c.id+'h',`${c.id} · fondo de la boca`,'acero',[box(1497,1587,20,110,Y0,56)],{fn:'Fondo ennegrecido de la boca del hogar.'},{group:'Objetos',tags:['PB','objetos',c.id]});
      Pt(c.id+'e',`${c.id} · estantes, mesada y puertas de madera`,'madera',est,{fn:'Nicho con dos estantes en marco de madera oscura sobre una mesada que asoma; abajo, un nicho abierto con un estante y una puerta doble de madera (foto del 9/11).'},{group:'Objetos',tags:['PB','objetos',c.id]});}
    else if(c.id==='HEL-1'){/* heladera roja (fotos 12 y 13): cuerpo, puerta de freezer arriba, puerta grande abajo, manijas y patas; frente hacia la cocina (+x) */
      const [x0,x1,z0,z1,y0,y1]=c.box,zf=z1-55;g=[box(x0,x1-3,z0+4,z1-2,y0,y1),box(x0+2,x1-5,z1-2,z1,y0+2,y1-2),box(x1-3,x1,zf+1,z1-3,y0+1,y1-1),box(x1-3,x1,z0+5,zf-1,y0+1,y1-1)];
      Pt(c.id+'k',`${c.id} · manijas, burletes y patas`,'acero',[box(x1,x1+3,zf+8,zf+38,y0+6,y0+9),box(x1,x1+3,zf-50,zf-6,y0+6,y0+9),box(x1-3.2,x1+.2,zf-1,zf+1,y0+1,y1-1),box(x0+3,x0+8,z0,z0+4,y0+3,y0+8),box(x0+3,x0+8,z0,z0+4,y1-8,y1-3),box(x1-10,x1-5,z0,z0+4,y0+3,y0+8),box(x1-10,x1-5,z0,z0+4,y1-8,y1-3)],{fn:'Manijas, burlete entre puertas y patas de la heladera.'},{group:'Objetos',tags:['PB','objetos',c.id]});}
    else if(c.id==='MES-1'){/* mesada: zócalo, bajo mesada con frentes de madera (cajones arriba, puertas abajo) y tapa; frente hacia la cocina (+x) */
      const [x0,x1,z0,z1,y0,y1]=c.box,xf=x1-4,mods=Math.max(1,Math.round((y1-y0)/60)),mw=(y1-y0)/mods;g=[box(x0,xf-6,z0,z0+10,y0,y1),box(x0,xf,z0+10,z1-4,y0,y1)];
      const fr=[],hd=[];for(let i=0;i<mods;i++){const a=y0+i*mw+.3,b=y0+(i+1)*mw-.3;fr.push(box(xf,x1-1,z1-20,z1-5,a,b),box(xf,x1-1,z0+11,z1-21,a,b));hd.push(box(x1-1,x1+1.5,z1-14,z1-11,(a+b)/2-6,(a+b)/2+6),box(x1-1,x1+1.5,z1-32,z1-24,i%2?a+4:b-6,i%2?a+6:b-4));}
      Pt(c.id+'f',`${c.id} · frentes de madera`,'roble',fr,{fn:'Cajones arriba y puertas abajo, de madera.'},{group:'Objetos',tags:['PB','objetos',c.id]});
      Pt(c.id+'k',`${c.id} · tiradores`,'acero',hd,{fn:'Tiradores de cajones y puertas.'},{group:'Objetos',tags:['PB','objetos',c.id]});
      Pt(c.id+'t',`${c.id} · tapa`,'piso',[box(x0,x1+2,z1-4,z1,y0,y1)],{fn:'Tapa de la mesada.'},{group:'Objetos',tags:['PB','objetos',c.id]});}
    else if(c.tipo==='mueble'){const b=c.box;g=box(b[0],b[1],b[2],b[3],b[4],b[5]);}
    else if(c.tipo==='chimenea'&&c.id==='CH-2'){/* chimenea de la pared del fondo: relieve de ladrillo por fuera de M-04, desde el suelo, y conducto sobre el techo (Maxi) */const w=c.w||60,dp=c.dp||90,y0=c.pos[1]-dp/2,y1=c.pos[1]+dp/2,zt=c.alto||600;
      g=[box(XS-32,XS,-20,Math.min(roofZ(y0,0),roofZ(y1,0))+2,y0,y1),box(XS-32,c.pos[0]+w/2,Math.min(roofZ(y0,0),roofZ(y1,0))-60,zt,y0,y1),box(XS-38,c.pos[0]+w/2+6,zt,zt+8,y0-6,y1+6)];}
    else if(c.tipo==='chimenea'){if(!p.techos)continue;const w=c.w||90,dp=c.dp||50;const rz=Math.min(roofZ(c.pos[1]-dp/2,c.pos[0]),roofZ(c.pos[1]+dp/2,c.pos[0]))+20;const zt=c.alto||rz+150;g=[box(c.pos[0]-w/2,c.pos[0]+w/2,rz-60,zt,c.pos[1]-dp/2,c.pos[1]+dp/2),box(c.pos[0]-w/2-6,c.pos[0]+w/2+6,zt,zt+8,c.pos[1]-dp/2-6,c.pos[1]+dp/2+6)];}
    else if(c.id==='OBJ-1')g=[box(1500,1512,48,255,310,561),box(1588,1600,48,255,310,561),box(1500,1600,240,255,310,561)];
    else g=box(2032,2577,199,408,627,649);   // (sin uso)
    Pt(c.id,`${c.id} · ${c.nombre}`,(c.tipo==='hogar'||c.tipo==='chimenea')?'ladrillo':c.id==='SAL-1'?'chapon':c.id==='HEL-1'?'heladera':c.tipo==='mueble'?'mesada':'obj',g,{...base(c)},{group:'Objetos',tags:['PB','objetos'],opt:{op:c.id==='SAL-1'||c.tipo==='hogar'||c.tipo==='chimenea'||c.tipo==='mueble'?1:.5,noEdges:c.id==='SAL-1'}});
    if(c.id==='SAL-1'){/* Maxi 3/12: negro mate y boca redonda de Ø40 a 20 del borde de abajo, hacia el living (oeste) */const [sx,sy]=c.pos,xf=sx-40,zc=30+20+20;
      Pt('SAL-1b','SAL-1 · boca de la salamandra','perno',[rod([xf+.6,zc,sy],[xf-.4,zc,sy],22,40)],{fn:'Boca redonda de Ø40 con aro de acero, a 20 cm del borde de abajo de la salamandra, mirando al living.'},{group:'Objetos',tags:['PB','objetos']});
      Pt('SAL-1f','SAL-1 · interior de la boca','chapon',[rod([xf-.3,zc,sy],[xf-.6,zc,sy],20,40)],{fn:'Interior de la boca (hogar de la salamandra).'},{group:'Objetos',tags:['PB','objetos'],opt:{noEdges:true}});}}

  /* exterior */
  /* terreno: el deck queda ~20 cm sobre el pasto, que baja otros ~20 cm al alejarse de la casa (Maxi) */
  window.__terreno={t:p.ext?-20:-0.05,c:p.ext?20:0};
  if(p.ext)Pt('PLA-1','PLA-1 · platea y zócalo de la casa','piso',[box(XS-1,1342,-21,-.6,7,708),box(1322,2530,-21,-.6,8,935),box(1799,2400,-21,-.6,-810,8)],{fn:'Platea de la casa: el piso interior está ~20 cm sobre el terreno.'},{group:'Exterior',tags:['exterior']});
  if(p.ext){for(const d of M.DECK)Pt(d.id,`${d.id} · ${d.nombre}`,'deck',prism(d.poly,-20,d.z||0,'XZ'),{...base(d),sec:'tablas de 19 cm con 1 cm de luz',med:d.z?`+${d.z} sobre el deck`:'~20 cm sobre el terreno'},{group:'Exterior',tags:['exterior']});
    {/* LAV-1 (Maxi, 13/10): afuera, contra M-20 bajo las ventanas de la cocina (V-21, V-38), mesada de 3 m con pileta de lavadero; piso del patio a −0,03 */
      const L1={id:'LAV-1',nombre:'Mesada de lavadero con pileta',estado:'proyecto',nota:'Maxi: pileta de lavadero del lado de afuera de las ventanas de la cocina, en el patio, con una mesada de 3 m. Tapa a +0,87 (0,90 sobre el piso de ladrillos), 10 cm debajo del antepecho de las ventanas.'};
      const xw=1799.5,D=60,x0=xw-D,y0=-330,y1=-30,zf=-3,zt=zf+90,tt=4,py0=-242-30,py1=-242+30,px0=x0+6,px1=xw-8,pz=zt-35;
      const tapa=[box(x0,xw,zt-tt,zt,y0,py0),box(x0,xw,zt-tt,zt,py1,y1),box(x0,px0,zt-tt,zt,py0,py1),box(px1,xw,zt-tt,zt,py0,py1)];
      const pil=[box(px0,px1,pz,pz+3,py0,py1),box(px0,px0+3,pz,zt-tt,py0,py1),box(px1-3,px1,pz,zt-tt,py0,py1),box(px0,px1,pz,zt-tt,py0,py0+3),box(px0,px1,pz,zt-tt,py1-3,py1)];
      const pies=[];for(const y of [y0+5,py0-8,py1+8,y1-5])pies.push(box(x0+5,xw,zf,zt-tt,y-6,y+6));pies.push(box(x0+5,xw,zf+15,zf+18,y0+5,y1-5));
      Pt('LAV-1',`LAV-1 · mesada de lavadero (3 m)`,'mesada',tapa,{...base(L1),sec:'tapa de hormigón alisado de 4 cm sobre pilares de ladrillo y estante bajo',med:'3,00 × 0,60 · tapa a +0,87'},{group:'Exterior',tags:['exterior','LAV-1']});
      Pt('LAV-1p',`LAV-1 · pileta de lavadero`,'acero',[...pil,rod([xw,zt+8,-242],[xw-16,zt+8,-242],1.2,10),rod([xw-16,zt+8,-242],[xw-16,zt+2,-242],1.2,10)],{fn:'Pileta de acero inoxidable de 60 × 50, 35 de hondo, embutida en la tapa bajo V-21, con la canilla en la pared, justo debajo del antepecho.',sec:'acero inoxidable',med:'60 × 50 × 35'},{group:'Exterior',tags:['exterior','LAV-1']});
      Pt('LAV-1b',`LAV-1 · pilares y estante`,'ladrillo',pies,{fn:'Pilares de ladrillo de 12 y estante bajo de hormigón a 15 cm del piso.'},{group:'Exterior',tags:['exterior','LAV-1']});}
    for(const o of M.IMPLANTACION){if(o.tipo==='patio'){/* piso de ladrillos, a ras del terreno */Pt(o.id,`${o.id} · ${o.nombre}`,'ladrillo',[prism(o.poly,-21,-3,'XZ')],{...base(o),sec:'ladrillo común de plano, junta tomada',med:'piso de ladrillos'},{group:'Exterior',tags:['exterior']});continue;}
      if(o.tipo==='arboleda'||o.tipo==='arbol')continue;/* árboles y arbustos: los arma arboles.js con ez-tree (Maxi 14/10: follaje mejor, sin cotas) */
      if(o.tipo==='arboleda'){const ra=[],ho=[];const a=[(o.poly[0][0]+o.poly[3][0])/2,(o.poly[0][1]+o.poly[3][1])/2],b=[(o.poly[1][0]+o.poly[2][0])/2,(o.poly[1][1]+o.poly[2][1])/2],n=o.n||12;for(let i=0;i<n;i++){const t=(i+.5)/n,cx=a[0]+(b[0]-a[0])*t+((i*37)%11-5)*20,cz=a[1]+(b[1]-a[1])*t+((i*53)%13-6)*25;const tr=arbol(cx,cz,16+(i*7)%9,i+1,true);ra.push(...tr.ramas);ho.push(...tr.hojas);}
        ra.forEach(q=>q.translate(0,-38,0));ho.forEach(q=>q.translate(0,-38,0));Pt(o.id,`${o.id} · ${o.nombre}`,'corteza',ra,{...base(o)},{group:'Exterior',tags:['exterior'],opt:{noEdges:true,merge:true}});Pt(o.id+'f',`${o.id} · follaje`,'follaje',ho,{fn:o.nombre},{group:'Exterior',tags:['exterior'],opt:{noEdges:true,op:1,vcol:true,merge:true,map:hojaTex(),alphaTest:.45,smooth:true}});
        /* arbustos desde el suelo, a lo largo de la fila */const bu=[];const L=Math.hypot(b[0]-a[0],b[1]-a[1]),nb=Math.round(L/110);for(let i=0;i<nb;i++){const t=(i+.5)/nb,j=((i*7919)%97)/97,k=((i*104729)%89)/89;const r=70+j*80,cx=a[0]+(b[0]-a[0])*t,cz=a[1]+(b[1]-a[1])*t+(k-.5)*260;
          const gg=new THREE.IcosahedronGeometry(r,1);gg.scale(1.25,.85,1.1);gg.translate(cx,r*.75,cz);bu.push(gg);if(j>.4){const g2=new THREE.IcosahedronGeometry(r*.7,1);g2.translate(cx+r*.6,r*1.3,cz-r*.3);bu.push(g2);}}
        bu.forEach(q=>q.translate(0,-38,0));Pt(o.id+'b',`${o.id} · arbustos`,'arbusto',bu,{fn:'Arbustos bajo la fila de árboles, desde el suelo.'},{group:'Exterior',tags:['exterior',o.id],opt:{noEdges:true,merge:true}});continue;}
      if(o.tipo==='cerco'){/* cerco: postes cada 2,50 y tablas de 2,5 cm, del terreno a o.h */const g=[],z0=-20,H=o.h||200;
        for(let i=0;i<o.linea.length-1;i++){const [ax,ay]=o.linea[i],[bx,by]=o.linea[i+1],L=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.round(L/250));
          const hx=Math.abs(bx-ax)>=Math.abs(by-ay);g.push(hx?box(Math.min(ax,bx),Math.max(ax,bx),z0+8,z0+H,ay-1.25,ay+1.25):box(ax-1.25,ax+1.25,z0+8,z0+H,Math.min(ay,by),Math.max(ay,by)));
          for(let k=0;k<=n;k++){const x=ax+(bx-ax)*k/n,y=ay+(by-ay)*k/n;g.push(box(x-4,x+4,z0,z0+H+5,y-4,y+4));}}
        Pt(o.id,`${o.id} · ${o.nombre}`,'madera',g,{...base(o),sec:'postes de 8 × 8 cada 2,50 y tablas',med:`alto ${f1(H/100)} m`},{group:'Exterior',tags:['exterior'],opt:{merge:true}});continue;}
      if(o.tipo==='vecina'){const xs=o.poly.map(q=>q[0]),ys=o.poly.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),hw=o.h||280,hr=o.hr||430,ym=(y0+y1)/2;Pt(o.id,`${o.id} · ${o.nombre}`,'ladrillo',[box(x0,x1,-35,hw,y0,y1),prism([[y0,hw],[y1,hw],[ym,hr]],x0,x0+1,'ZY'),prism([[y0,hw],[y1,hw],[ym,hr]],x1-1,x1,'ZY')],{...base(o)},{group:'Exterior',tags:['exterior']});
        Pt(o.id+'t',`${o.id} · techo`,'techo',[slabY(x0-30,x1+30,[y0-30,hw-14],[ym,hr],5),slabY(x0-30,x1+30,[y1+30,hw-14],[ym,hr],5)],{fn:'Techo a dos aguas (volumen supuesto).'},{group:'Exterior',tags:['exterior']});continue;}
      if(o.tipo==='arbol'){const t=arbol(o.pos[0],o.pos[1],o.r);Pt(o.id,`${o.id} · ${o.nombre}`,'corteza',t.ramas,{...base(o),med:'tronco ø 0,7 · alto ~16 m · copa ~14 m'},{group:'Exterior',tags:['exterior'],opt:{noEdges:true,merge:true}});Pt(o.id+'f',`${o.id} · follaje`,'follaje',t.hojas,{fn:'Copa del árbol AR-1, estimada del video.'},{group:'Exterior',tags:['exterior'],opt:{noEdges:true,op:1,vcol:true,merge:true,map:hojaTex(),alphaTest:.45,smooth:true}});}
      else if(o.tipo==='pileta'){/* Maxi 18/10: forma y lugar del modelo original (Onshape) más las fotos; vaso de 2 m, sin la plataforma de la cabecera oeste */
        const V=o.vaso,P=o.prof,t=15,zA=-(o.agua||20),tg={group:'Exterior',tags:['exterior',o.id]},rect=(x0,x1,y0,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
        Pt(o.id,`${o.id} · ${o.nombre}`,'agua',[box(V.x0,V.x1,zA-2,zA,V.y0,V.y1)],{...base(o),med:`vaso ${f1((V.x1-V.x0)/100)} × ${f1((V.y1-V.y0)/100)} m · ${f1(P/100)} de hondo · agua a ${f1(zA/100)}`},{...tg,opt:{op:.75,noEdges:true,hueco:o.hueco}});
        /* vaso: fondo y paredes de 15 cm (hormigón pintado) hasta abajo del solado; escalera en la esquina noreste (fotos 7, 8 y 9) */
        const va=[box(V.x0-t,V.x1+t,-P-t,-P,V.y0-t,V.y1+t),box(V.x0-t,V.x0,-P,-30,V.y0,V.y1),box(V.x1,V.x1+t,-P,-30,V.y0,V.y1),box(V.x0-t,V.x1+t,-P,-30,V.y0-t,V.y0),box(V.x0-t,V.x1+t,-P,-30,V.y1,V.y1+t)];
        const E=o.escalera;if(E)for(let k=1;k<=E.n;k++)va.push(box(E.x0,E.x1,-P,-E.a*k,E.y1-E.p*k,E.y1-E.p*(k-1)));
        Pt(o.id+'c',`${o.id} · vaso`,'pileta',va,{fn:`Fondo y paredes del vaso, hormigón pintado de azul. ${f1(P/100)} m de hondo.${E?` Escalera de ${E.n} escalones (${E.a} × ${E.p}) en la esquina noreste, bajando hacia el oeste (supuesto, de las fotos).`:''}`},tg);
        /* solado de baldosas: el contorno del original menos el vaso y la rampa */
        const so=o.solado.map(r=>box(r[0],r[1],-30,1,r[2],r[3]));
        Pt(o.id+'b',`${o.id} · solado`,'baldosa',so,{fn:'Solado de baldosas cerámicas alrededor del vaso (fotos 1, 2 y 9): 1,3 m en la cabecera oeste, 0,95 al sur, 0,45 al norte (pasillo junto al cantero) y 0,8 en la cabecera este.'},tg);
        if(o.rampa){const R=o.rampa;Pt(o.id+'r',`${o.id} · rampa`,'baldosa',[prism([[R.x0,1],[R.x1,1-R.dz],[R.x1,-30],[R.x0,-30]],R.y0,R.y1,'XY')],{fn:`Rampa de baldosas al sur del vaso: baja ${R.dz} cm hacia el norte y entra al agua (Maxi 19/10, como en el original).`},tg);}
        if(o.cantero){const C=o.cantero,w=C.muro,zt=C.tope;
          Pt(o.id+'k',`${o.id} · cantero`,'adoquin',[box(C.x1-w,C.x1,-40,zt,C.y0,C.y1),box(C.x0,C.x1-w,-40,zt,C.y0,C.y0+w),box(C.x0,C.x1-w,-40,zt,C.y1-w,C.y1)],{fn:'Cantero corrido junto al pasillo norte, con muro de adoquines de granito (fotos 10 a 13).'},tg);
          Pt(o.id+'kt',`${o.id} · tierra del cantero`,'tierra',[box(C.x0,C.x1-w,-40,C.fondo,C.y0+w,C.y1-w)],{fn:`Tierra a ${f1(C.fondo/100)}.`},tg);}
        if(o.pozo){const Q=o.pozo,w=10;Pt(o.id+'p',`${o.id} · pozo`,'piso',[box(Q.x0,Q.x1,-Q.prof-w,-Q.prof,Q.y0,Q.y1),box(Q.x0,Q.x0+w,-Q.prof,4,Q.y0,Q.y1),box(Q.x1-w,Q.x1,-Q.prof,4,Q.y0,Q.y1),box(Q.x0+w,Q.x1-w,-Q.prof,4,Q.y0,Q.y0+w)],{fn:`Pozo de hormigón en la punta oeste del cantero, ${f1(Q.prof/100)} m de hondo (original y fotos 14 y 15). Del lado del cantero lo cierra su muro.`},tg);}
        if(o.filtro){const F=o.filtro,w=12,zt=11;const fg=[box(F.x0,F.x1,-F.prof-8,-F.prof,F.y0,F.y1),box(F.x0,F.x0+w,-F.prof,zt,F.y0,F.y1),box(F.x1-w,F.x1,-F.prof,zt,F.y0,F.y1),box(F.x0+w,F.x1-w,-F.prof,zt,F.y0,F.y0+w),box(F.x0+w,F.x1-w,-F.prof,zt,F.y1-w,F.y1)];
          Pt(o.id+'f',`${o.id} · caja del filtro`,'ladrillo',fg,{fn:'Caja de ladrillo con borde de adoquines para el filtro, junto al pozo (fotos 14, 16 y 17). Lugar y medidas a confirmar.'},tg);
          const r=30,sg=new THREE.SphereGeometry(r,20,14);sg.translate((F.x0+F.x1)/2+8,-F.prof+r,(F.y0+F.y1)/2-8);Pt(o.id+'fs',`${o.id} · filtro`,'tabique',[sg],{fn:'Filtro de arena esférico (foto 17).'},tg);}}
      else if(o.tipo==='deckAlto'){/* deck elevado junto a la pileta (Maxi 14/10): tablas de 19 + 1 sobre vigas 2×6 y postes de 10 × 10 */
        const xs=o.poly.map(q=>q[0]),ys=o.poly.map(q=>q[1]),X0=Math.min(...xs),X1=Math.max(...xs),Y0=Math.min(...ys),Y1=Math.max(...ys),H=o.h||100,tg=['exterior',o.id],grp={group:'Exterior',tags:tg};
        Pt(o.id,`${o.id} · ${o.nombre}`,'deck',[box(X0,X1,H-4,H,Y0,Y1)],{...base(o),med:`${f1((X1-X0)/100)} × ${f1((Y1-Y0)/100)} m a +${f1(H/100)}`,sec:'tablas de 19 cm con 1 cm de luz'},grp);
        const est=[];const nX=Math.ceil((X1-X0)/190);for(let i=0;i<=nX;i++){const x=X0+5+(X1-X0-10)*i/nX;for(const y of [Y0+5,Y1-20])est.push(box(x-5,x+5,0,H-19,y-5,y+5));}
        for(const y of [Y0+5,Y1-20])est.push(box(X0,X1,H-19,H-4,y-2.5,y+2.5));for(let x=X0+2.5;x<X1;x+=40)est.push(box(x-2.5,x+2.5,H-19,H-4,Y0,Y1));
        est.push(box(X0,X1,H-19,H-4,Y0,Y0+2),box(X0,X1,H-19,H-4,Y1-2,Y1),box(X1-2,X1,H-19,H-4,Y0,Y1));
        Pt(o.id+'e',`${o.id} · estructura`,'madera',est,{fn:'Postes de 10 × 10 cada ~1,9 m sobre el deck, vigas de 2″×6″ de canto y tirantes cada 40 cm; frentes de 2 cm.'},grp);
        /* escalera hacia la casa (sur, −x): 6 alzadas de H/6, pedada 28, ancho 100 */
        const n=6,ri=H/n,pd=28,ya=Y0+30,yb=ya+100,es=[];for(let k=1;k<n;k++){const z=ri*k,x1=X0-pd*(n-1-k),x0=x1-pd;es.push(box(x0,x1+1,z-4,z,ya,yb));}
        for(const y of [ya,yb-4]){const a=[X0-pd*(n-1)-10,0],b=[X0,H-4];const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ang=Math.atan2(b[1]-a[1],b[0]-a[0]);const g=new THREE.BoxGeometry(L,20,4);g.rotateZ(ang);g.translate((a[0]+b[0])/2,(a[1]+b[1])/2+2,y+2);es.push(g);}
        Pt(o.id+'s',`${o.id} · escalera`,'madera',es,{fn:`Escalera hacia la casa: ${n} alzadas de ${f1(ri)} cm y pedadas de ${pd}, ancho 1,00, zancas de 2″×8″.`},grp);
        /* barandas: atrás (oeste, y = Y0) y al norte (x = X1); postes de 7 × 7, pasamanos a +1,00 sobre el deck y varillas cada 11 cm */
        const ba=[],Hb=H+100;const lado=(ax,ay,bx,by)=>{const L=Math.hypot(bx-ax,by-ay),nP=Math.ceil(L/150);for(let i=0;i<=nP;i++){const t=i/nP,x=ax+(bx-ax)*t,y=ay+(by-ay)*t;ba.push(box(x-3.5,x+3.5,H,Hb,y-3.5,y+3.5));}
          const hor=Math.abs(bx-ax)>Math.abs(by-ay);if(hor){ba.push(box(Math.min(ax,bx),Math.max(ax,bx),Hb,Hb+4,ay-4,ay+4),box(Math.min(ax,bx),Math.max(ax,bx),H+8,H+12,ay-2,ay+2));for(let x=Math.min(ax,bx)+11;x<Math.max(ax,bx)-5;x+=11)ba.push(box(x-1,x+1,H+12,Hb,ay-1,ay+1));}
          else{ba.push(box(ax-4,ax+4,Hb,Hb+4,Math.min(ay,by),Math.max(ay,by)),box(ax-2,ax+2,H+8,H+12,Math.min(ay,by),Math.max(ay,by)));for(let y=Math.min(ay,by)+11;y<Math.max(ay,by)-5;y+=11)ba.push(box(ax-1,ax+1,H+12,Hb,y-1,y+1));}};
        lado(X0+4,Y0+4,X1-4,Y0+4);lado(X1-4,Y0+4,X1-4,Y1-4);
        Pt(o.id+'b',`${o.id} · barandas`,'madera',ba,{fn:'Barandas al oeste (atrás) y al norte: pasamanos a +1,00 sobre el deck, varillas cada 11 cm (pasa menos de 10 cm). El sur queda libre para la escalera y el este para el trampolín.'},grp);
        /* trampolín: tabla de 2,40 × 0,50, base atornillada al deck y fulcro; vuela ~1,9 m sobre el agua */
        const xc=(X0+X1)/2,yb0=Y1-50,yb1=yb0+240,tilt=3*Math.PI/180,pv=new THREE.Vector3(xc,H+8,yb0);
        const tb=box(xc-25,xc+25,H+6,H+11,yb0,yb1);tb.translate(-pv.x,-pv.y,-pv.z);tb.rotateX(-tilt);tb.translate(pv.x,pv.y,pv.z);
        Pt(o.id+'t',`${o.id} · trampolín`,'tabique',[tb],{fn:'Trampolín (springboard) de 2,40 × 0,50 con superficie antideslizante, inclinado 3° hacia arriba; vuela ~1,9 m sobre el espejo.'},grp);
        Pt(o.id+'f',`${o.id} · base del trampolín`,'acero',[box(xc-28,xc+28,H,H+3,yb0-5,yb0+48),box(xc-27,xc-23,H,H+16,yb0+30,yb0+40),box(xc+23,xc+27,H,H+16,yb0+30,yb0+40),rod([xc-27,H+15,yb0+35],[xc+27,H+15,yb0+35],2,10),box(xc-27,xc+27,H,H+7,yb0-5,yb0+3)],{fn:'Base de acero galvanizado atornillada a la estructura del deck: anclaje trasero y fulcro regulable.'},grp);}
      else Pt(o.id,`${o.id} · ${o.nombre}`,'tabique',[prism(o.poly,0,124,'XZ'),prism(o.poly,193,198,'XZ')],{...base(o)},{group:'Exterior',tags:['exterior']});}}

  const panes={video3d:videoHTML(),ayuda:`<h3>Qué es cada cosa</h3><p>Lo que ves en color es mi modelo, armado desde la misma base que la planta: los mismos códigos, los mismos locales, las mismas aberturas. En gris transparente va tu GLB de Onshape (<b>Calco GLB</b>): donde no coinciden, manda el GLB.</p>
    <h3>Cómo usarlo</h3><ul><li>Tocá una pieza: te muestra qué es, medidas, y las cotas en azul de cada arista.</li><li>Los códigos en cualquier texto (por ejemplo M-08, T-04, L-07) también la seleccionan.</li><li><b>Corte horizontal</b> saca lo que está arriba de una altura: a +1,20 ves la planta baja como un plano; a +4,00, el entrepiso.</li><li><b>Explotar</b> levanta techos y entrepiso para ver adentro.</li><li>Las vistas de arriba son fijas: Planta, Jardín, Patio, Norte, Sur.</li><li><b>Teclado</b>: W/S avanzar y retroceder hacia donde mirás, A/D de costado, Q/E bajar y subir, flechas para girar la vista; Shift + ↑/↓ sube y baja la cámara.</li></ul>
    <h3>Alturas que usé</h3><ul><li>Cumbrera +5,07 · alero al jardín +3,44 · faldón al patio del ala dormitorios de +5,07 a +4,78 · sobre el living baja a +2,55.</li><li>Techo de vidrio de +4,07 a +2,46. Ventanal y tímpano vidriado hasta +2,41 y el hastial de vidrio hasta el techo.</li><li>Entrepiso a +2,66 (piso; Maxi midió 2,67 sobre el piso de PB sin terminar). Altillo a +2,62 (estimado). Fachada al jardín hasta +2,64 con la franja alta hasta +3,45.</li><li>Ala al patio: cumbrera +4,97, aleros +2,59.</li></ul><p>Todas salen del GLB. Lo que no está ahí (pared sur hasta el techo, muros interiores hasta +2,62) es supuesto.</p>`};
  const spec=`<span>v<b>${M.META.version}</b> · ${M.META.fecha}</span><span>${parts.length} piezas</span><span>cumbrera <b>+5,07</b></span><span>entrepiso <b>+${(H_EP/100).toFixed(2).replace('.',',')}</b></span><span>cotas en m</span>`;
  /* ediciones de Maxi que no viven en los datos: borrar o mover piezas armadas a mano */
  {const bid=id=>id.replace(/[a-z]$/,'');for(let i=parts.length-1;i>=0;i--){const pp=parts[i],b=bid(pp.id);const qt=ED.E[pp.id]&&ED.E[pp.id].quitar;if(qt&&qt.length){pp.geos=pp.geos.filter((g,k)=>!qt.includes(k));if(!pp.geos.length){parts.splice(i,1);continue;}}const e=ED.E[b]||ED.E[pp.id];if(!e)continue;const datos=ED.enDatos(b);
    if(!datos&&e.borrado){parts.splice(i,1);continue;}if(!datos&&e.mov){const {x=0,y=0,z=0}=e.mov;pp.geos=pp.geos.map(g=>{const c=g.clone();c.translate(x,z,y);return c;});}
    /* caras estiradas (empujar/tirar): se corren los vértices que están sobre el plano de la cara */
    if(e.caras&&e.caras.length){pp.geos=pp.geos.map(g=>{const c=g.clone();const P=c.attributes.position;for(const f of e.caras){const [nx,ny,nz]=f.n;for(let k=0;k<P.count;k++){const x=P.getX(k),y=P.getY(k),z=P.getZ(k);if(Math.abs(nx*x+ny*y+nz*z-f.d)<0.6)P.setXYZ(k,x+nx*f.t,y+ny*f.t,z+nz*f.t);}}
      P.needsUpdate=true;c.computeVertexNormals();c.computeBoundingBox();return c;});}}}
  return {parts,panes,spec,joints:[],steps:[],selExtra:pp=>`<div class="renrow"><button class="btn" data-hide="${pp.id}">Ocultar pieza</button><button class="btn" data-showall>Mostrar todo</button></div>`+N.editorHTML(pp.id),
    selIntro:'<div class="k">Selección</div><h2>Tocá una pieza</h2><p style="margin:0;color:var(--muted);font-size:13px">O un código en cualquier texto. Las cotas en azul son el largo real de cada arista.</p>',
    defaultView:'iso',
    views:{iso:{label:'Iso',p:[4600,2400,3900],t:[1350,120,250]},planta:{label:'Planta',p:[1400,5200,250.1],t:[1400,0,250]},jardin:{label:'Jardín (E)',p:[1300,420,4600],t:[1300,180,300]},patio:{label:'Patio (O)',p:[1300,520,-4200],t:[1300,180,0]},norte:{label:'Pileta (N)',p:[6600,700,400],t:[1600,150,300]},sur:{label:'Fondo (S)',p:[-3800,700,300],t:[1200,150,300]}},
    dims:({tag,dimLine})=>{dimLine([0,2,-140],[2523,2,-140],[0,0,-8],'25,23');dimLine([-120,2,8],[-120,2,708],[-8,0,0],'7,00');dimLine([-60,0,8],[-60,507,8],[-8,0,0],'5,07');dimLine([2600,0,937],[2600,241,937],[8,0,0],'2,41');dimLine([1800,2,-840],[2400,2,-840],[0,0,-8],'6,00');dimLine([2460,2,-792],[2460,2,8],[8,0,0],'8,00');
      /* etiquetas de nombre: sólo al seleccionar (Maxi, 12/10) */}};
}

const COL={washi:'#f3eee2',esmerilado:'#e3ecef',muro:'#cdc5b7',tabique:'#e2dbcf',glass:'#9fc4cf',techo:'#737a80',lucernario:'#8fa6b0',cabio:'#a9743f',ep:'#d9b98a',piso:'#eceae4',col:'#7f4429',deck:'#c7a56f',agua:'#6fb6d6',chapon:'#17191b',arbusto:'#4f7438',pileta:'#1f9ad6',herraje:'#2f3337',perno:'#a3a8ad',baldosa:'#b9806a',adoquin:'#8f8d88',tierra:'#4a3b2e',arbol:'#5c8a4f',corteza:'#6b5a48',ladrillo:'#a0705a',roble:'#8a5a32',euc:'#b39478',heladera:'#b8322a',mesada:'#8fae94',follaje:'#5f8a46',obj:'#8a8f8c',madera:'#b58a5a',acero:'#3a3f44',chapa:'#2a2e31'};
const LIFT={techo:380,lucernario:380,cabio:380,glass:0,ep:170};
const root=document.getElementById('modo-3d');
/* hojas de M-43: corrimiento guardado en este navegador */
/* lucarnas: abren 20° más allá de la horizontal (Maxi); el faldón tiene ~23° */
const LU_ABRE=Math.round(Math.atan2(ROOF.ridge[1]-ROOF.front[1],ROOF.front[0]-ROOF.ridge[0])*180/Math.PI)+20;
const HINGE={},HPART={};window.__HINGE=HINGE;/* bisagras de hojas proyectantes y lucarnas, para arrastrarlas (se llena en build) */
const LUZ=(()=>{try{return JSON.parse(localStorage.getItem('carhue-lucarnas')||'{}');}catch(e){return {};}})();
const HOJAS=(()=>{try{return JSON.parse(localStorage.getItem('carhue-hojas')||'{}');}catch(e){return {};}})();
/* ventanales en dos rieles (Maxi 16/10): las hojas alternan de riel y nunca se interpenetran; al chocar, la que se arrastra empuja a la otra (hasta su tope) */
const W_PV=195,W_PT=198.75;
/* con PV-05 y PV-06 plegadizas (Maxi 18/10), las corredizas PV-01…04 corren hasta el marco de la plegadiza (x 21,33) */
let PLEG56=false;
function limHoja(id){if(/^PV-0[1-6]$/.test(id)){const x0=1353+(+id.slice(4)-1)*W_PV;return [1353-x0,(PLEG56?2133:2523)-W_PV-x0];}
  if(/^PV-(0[7-9]|10)$/.test(id)){const y0=115+(+id.slice(3)-7)*W_PT;return [-85-y0,910-W_PT-y0];}return [-Infinity,Infinity];}
const RIELES=[{ids:['PV-01','PV-03','PV-05'],w:W_PV,b:id=>1353+(+id.slice(4)-1)*W_PV},{ids:['PV-02','PV-04','PV-06'],w:W_PV,b:id=>1353+(+id.slice(4)-1)*W_PV},
  {ids:['PV-07','PV-09'],w:W_PT,b:id=>115+(+id.slice(3)-7)*W_PT},{ids:['PV-08','PV-10'],w:W_PT,b:id=>115+(+id.slice(3)-7)*W_PT}];
function acomodarHojas(O,fijo){/* O: corrimientos por hoja; los corrige para que las de un mismo riel no se pisen. fijo: la que se arrastra (manda) */
  for(const R0 of RIELES){const R={...R0,ids:PLEG56?R0.ids.filter(i=>i!=='PV-05'&&i!=='PV-06'):R0.ids};const L=R.ids.map(id=>{const [mn,mx]=limHoja(id);return {id,b:R.b(id),o:O[id]||0,mn,mx};}),w=R.w,n=L.length,k=L.findIndex(q=>q.id===fijo);
    const u=q=>q.b+q.o;
    if(k>=0){for(let j=k+1;j<n;j++){const need=u(L[j-1])+w-L[j].b;if(L[j].o<need)L[j].o=Math.min(L[j].mx,need);}
      for(let j=k-1;j>=0;j--){const need=u(L[j+1])-w-L[j].b;if(L[j].o>need)L[j].o=Math.max(L[j].mn,need);}
      for(let j=n-2;j>=k;j--)L[j].o=Math.min(L[j].o,u(L[j+1])-w-L[j].b);/* si la empujada llegó a su tope, la que se arrastra se frena */
      for(let j=1;j<=k;j++)L[j].o=Math.max(L[j].o,u(L[j-1])+w-L[j].b);}
    else{for(let j=1;j<n;j++){const need=u(L[j-1])+w-L[j].b;if(L[j].o<need)L[j].o=Math.min(L[j].mx,need);}for(let j=n-2;j>=0;j--){const need=u(L[j+1])-w-L[j].b;if(L[j].o>need)L[j].o=Math.max(L[j].mn,need);}}
    for(const q of L)O[q.id]=Math.round(q.o);}
  return O;}
const visor=createVisor({model:{params,build},colors:COL,lift:LIFT,root,radial:0,far:40000});
{const d=visor.params.dormers;if(d==='ja'||d==='ca')visor.setParams({dormers:d[0],dormAlt:'1'});}/* antes el altillo iba junto con los del jardín */
/* corte horizontal */
const clipSel=()=>{const v=+visor.params.corte;visor.setClip(v>0?v:null);};
root.addEventListener('change',e=>{if(e.target.id==='q-corte'||e.target.id==='v-corte')clipSel();});
/* calco GLB */
const calco=new THREE.Group();calco.name='calco';visor.scene.add(calco);
const T=new THREE.Matrix4().set(100,0,0,2896, 0,0,100,0, 0,-100,0,492, 0,0,0,1);
const calcoMsg=t=>{const n=document.getElementById('calcoState');if(n)n.textContent=t;};
try{const bin=Uint8Array.from(atob(GLB64),c=>c.charCodeAt(0)).buffer;
  new GLTFLoader().parse(bin,'',g=>{const mat=new THREE.MeshStandardMaterial({color:0x6b7a86,transparent:true,opacity:.28,depthWrite:false,roughness:.9,side:THREE.DoubleSide});
    g.scene.traverse(o=>{if(o.isMesh){o.material=mat;o.userData.calco=true;}});g.scene.applyMatrix4(T);calco.add(g.scene);applyCalco();calcoMsg('calco GLB listo');setTimeout(()=>calcoMsg(''),4000);},
    e=>{console.error(e);calcoMsg('no se pudo leer el GLB');});}
catch(e){console.error(e);calcoMsg('no se pudo leer el GLB');}
function applyCalco(){calco.visible=!!visor.params.calco;}
root.addEventListener('change',e=>{if(e.target.id==='q-calco'||e.target.id==='v-calco')applyCalco();});
/* ---------- cortes y vistas: del motor (motor/vistas.js), iguales en todas las casas ---------- */
const $=id=>document.getElementById(id);
/* ocultar / mostrar piezas */
root.addEventListener('click',e=>{const h=e.target.closest('[data-hide]');if(h){visor.toggleHidden(h.dataset.hide,true);visor.resetSel();renderVistas();return;}if(e.target.closest('[data-showall]')){visor.setHidden([]);renderVistas();}});
const VI=initVistas(visor,{M,root,pref:'carhue',rango:{x:[-100,4700],y:[-1000,2000],z:[-100,900]},ambDef:{'L-08':{xmin:1810,xmax:2390,ymin:-545,ymax:140,zmin:-25,zmax:235}}/* cocina: L-08 + L-12 + desayunador */,
  caja:L=>{const xs=L.poly.map(q=>q[0]),ys=L.poly.map(q=>q[1]),f=L.nivel==='EP'?(L.id==='L-24'?H_ALT:H_EP):0,m=25;return {xmin:Math.min(...xs)-m,xmax:Math.max(...xs)+m,ymin:Math.min(...ys)-m,ymax:Math.max(...ys)+m,zmin:f-25,zmax:f+235};},
  params:['techos','ep','calco','ext'],dirAmb:[-.45,.95],alAplicar:()=>applyCalco()});
const applyClips=()=>VI.applyClips(),renderVistas=()=>VI.renderVistas();
let vdb=null;N.getDb().then(d=>{vdb=d;});/* base del artifact para parámetros y aberturas (las vistas las maneja el motor) */
try{initMarcas(visor,document.querySelector('#modo-3d .stage'));}catch(e){console.error('marcas',e);}
/* teclado (WASD, flechas) y «caminar hasta acá» (W): motor/caminar.js, lo prende la barra de herramientas */
/* aberturas (hojas corredizas, proyectantes, lucarnas): quedan en la base del artifact, así se mantienen entre sesiones y dispositivos */
/* variables de diseño (todas menos las de «Ver») en la base: así los cambios valen en cualquier dispositivo (Maxi 14/10) */
const PDES=new Set(params.filter(q=>(q.group||'')!=='Ver'||/^esc(Tipo|Obra|N|Alto|Dy|Giro)$/.test(q.id)||/^(escAlt|escB3G|escB3n|escB3k|escB2k|p26|dormers|dmVent|dormAlt|luTipo|ventJ|pv56|ventV7|p03Est|m43Est)$/.test(q.id)/* Maxi 10/11 («otra vez me reseteaste las elecciones de diseño»): dormers, lucarnas, ventanas y hojas también se guardan en la casa; antes vivían sólo en el navegador y en housemaker arrancaban de cero */).map(q=>q.id));/* la escalera al entrepiso se guarda en la casa, no sólo en el navegador (Maxi 18/10); desde el 7/11 también la escalera al altillo y la puerta del baño piletero, que son las opciones que Cocinas copia */const pdes=P=>Object.fromEntries(Object.entries(P).filter(([k])=>PDES.has(k)));
visor.onParam=P=>{if(vdb)vdb.doc('estado/params').set({p:pdes(P),ts:new Date().toISOString()}).catch(()=>{});};
N.getDb().then(db=>{if(!db)return;db.collection('estado').onSnapshot(snap=>{const d=snap.docs.find(x=>x.id==='params'&&x.exists);if(!d)return;const b=(d.data()||{}).p||{};
  const cur=pdes(visor.params);if(JSON.stringify(b)===JSON.stringify(Object.fromEntries(Object.keys(b).map(k=>[k,cur[k]]))))return;visor.setParams(b);},()=>{});});
function guardarAberturas(){if(vdb)vdb.doc('estado/aberturas').set({luz:LUZ,hojas:HOJAS,ts:new Date().toISOString()}).catch(()=>{});}
N.getDb().then(db=>{if(!db)return;db.collection('estado').onSnapshot(snap=>{const d=snap.docs.find(x=>x.id==='aberturas'&&x.exists);if(!d)return;const b=d.data()||{};
  const same=JSON.stringify(b.luz||{})===JSON.stringify(LUZ)&&JSON.stringify(b.hojas||{})===JSON.stringify(HOJAS);if(same)return;
  for(const k of Object.keys(LUZ))delete LUZ[k];Object.assign(LUZ,b.luz||{});for(const k of Object.keys(HOJAS))delete HOJAS[k];Object.assign(HOJAS,b.hojas||{});
  try{localStorage.setItem('carhue-lucarnas',JSON.stringify(LUZ));localStorage.setItem('carhue-hojas',JSON.stringify(HOJAS));}catch(e){}visor.rebuild();applyClips();},()=>{});});
/* nombres propios: al cambiar, se reconstruye con los nombres nuevos */
N.bindEditor(root,()=>{});
N.onChange(()=>{visor.rebuild();applyClips();});
ED.onChange(()=>{visor.rebuild();applyClips();});
/* arrastrar las hojas H-1…H-3 a lo largo del riel (H-4 es fija) */
{const view=document.getElementById('view'),T=visor.THREE,ray=new T.Raycaster(),mv=new T.Vector2();let dr=null;const W=(Y43-27)/4,MIN={'H-1':-3*W,'H-2':-2*W,'H-3':-W,'H-4':0},MAX={};
  /* puerta-ventanas del ventanal (PV-01…06, corren en X sobre su riel) y del tímpano norte (PV-07…10, corren a lo ancho) */
  for(let i=1;i<=10;i++){const id=`PV-${String(i).padStart(2,'0')}`;[MIN[id],MAX[id]]=limHoja(id);}/* el tímpano corre hasta 2 m más allá de M-03 */MIN['PV-12']=-107.5;MAX['PV-12']=0;MIN['PV-13']=0;MAX['PV-13']=107.5;/* retorno sur (Maxi 30/11) */
  const EJE=id=>/^PV-0[1-6]$/.test(id)?'x':'z';const base=id=>id.replace(/[vkm]$/,'');
  const setRay=e=>{const r=visor.renderer.domElement.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mv,visor.camera);};
  const ocupado=()=>document.querySelector('#editarTg[aria-pressed=true],#senPanel:not([hidden]),#medPanel:not([hidden]),#marcasPanel:not([hidden])');
  view.addEventListener('pointerdown',e=>{if(e.button!==0||ocupado())return;setRay(e);const ms=[];for(const p of visor.parts)if(/^H-[123]v?$|^PV-(0[1-9]|1[0-3])[vkm]?$/.test(p.id)&&p.grp.visible!==false)p.grp.traverse(o=>{if(o.isMesh)ms.push(o);});
    const h=ray.intersectObjects(ms,false)[0];if(!h)return;const id0=base(h.object.userData.id),pl=PLEG56&&/^PV-0[56]$/.test(id0),id=pl?'PV-56':id0,ax=EJE(id0),cid=/^H-[123]$/.test(id)?'M-43':id;
    /* bloqueada: no se mueve; la cámara orbita y el toque la elige (Maxi 15/10) */if(visor.candado&&visor.candado.bloqueada(cid)){visor.candado.mostrar(cid,h.point);return;}
    e.stopPropagation();view.setPointerCapture(e.pointerId);visor.controls.enabled=false;
    if(pl){/* plegadiza PV-05/06: arrastrar hacia el marco norte la abre; se rearma mientras se arrastra */e.stopPropagation();view.setPointerCapture(e.pointerId);visor.controls.enabled=false;
      dr={pleg:true,id,cid,pid:h.object.userData.id,sx:e.clientX,sy:e.clientY,moved:false,ax:'x',p0:h.point.clone(),o0:HOJAS['PV-56']||0,o:HOJAS['PV-56']||0,plane:new T.Plane(new T.Vector3(0,0,1),-h.point.z),t:0};return;}
    dr={id,cid,pid:h.object.userData.id,sx:e.clientX,sy:e.clientY,moved:false,ax,p0:h.point.clone(),o0:HOJAS[id]||0,plane:ax==='x'?new T.Plane(new T.Vector3(0,0,1),-h.point.z):new T.Plane(new T.Vector3(1,0,0),-h.point.x),grps:visor.parts.filter(p=>p.id===id||p.id===id+'v'||p.id===id+'k'||p.id===id+'m').map(p=>p.grp),o:HOJAS[id]||0};
    {const R=RIELES.find(r=>r.ids.includes(id));if(R){/* las otras hojas de su riel: arrancan donde se ven (ya acomodadas) */const O=acomodarHojas({...HOJAS});dr.o0=O[id]||0;dr.o=dr.o0;dr.riel=R.ids.filter(q=>q!==id).map(q=>({id:q,o0:O[q]||0,o:O[q]||0,grps:visor.parts.filter(p=>p.id===q||p.id===q+'v'||p.id===q+'k'||p.id===q+'m').map(p=>p.grp)}));}}
    if(/^H-[123]$/.test(id)){/* corrediza telescópica: las tres hojas se mueven juntas, proporcional (1 : 2 : 3), por las poleas */dr.tele=['H-1','H-2','H-3'].map(h=>({h,o0:HOJAS[h]||0,o:HOJAS[h]||0,grps:visor.parts.filter(p=>p.id===h||p.id===h+'v').map(p=>p.grp)}));for(const q of visor.parts)if(q.id==='M-43p'||q.id==='M-43z')q.grp.visible=false;}},true);
  view.addEventListener('pointermove',e=>{if(!dr)return;e.stopPropagation();if(!dr.moved){if(Math.hypot(e.clientX-dr.sx,e.clientY-dr.sy)<4)return;dr.moved=true;visor.candado&&visor.candado.mostrar(dr.cid,dr.p0);}setRay(e);const q=ray.ray.intersectPlane(dr.plane,new T.Vector3());if(!q)return;
    if(dr.pleg){const mx=2*195*(1-Math.cos(85*Math.PI/180));dr.o=Math.round(Math.max(0,Math.min(mx,dr.o0+(q.x-dr.p0.x))));const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>PV-05/06</b> plegadiza abierta ${Math.round(dr.o/mx*100)}%`;
      const now=performance.now();if(now-dr.t>220){dr.t=now;HOJAS['PV-56']=dr.o;visor.rebuild();applyClips();}return;}
    let o=dr.o0+(q[dr.ax]-dr.p0[dr.ax]);o=Math.max(MIN[dr.id],Math.min(MAX[dr.id]||0,o));dr.o=Math.round(o);if(dr.tele){const k=Math.max(0,Math.min(1,dr.o/MIN[dr.id]));for(const t of dr.tele){t.o=Math.round(k*MIN[t.h]);for(const g of t.grps)g.position.z=t.o-t.o0;}const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>M-43</b> abierta ${Math.round(k*100)}%`;return;}if(dr.riel){const O={[dr.id]:dr.o};for(const t of dr.riel)O[t.id]=t.o0;acomodarHojas(O,dr.id);dr.o=O[dr.id];for(const t of dr.riel){t.o=O[t.id];for(const g of t.grps)g.position[dr.ax]=t.o-t.o0;}}
    for(const g of dr.grps)g.position[dr.ax]=dr.o-dr.o0;},true);
  const end=e=>{if(!dr)return;e.stopPropagation();visor.controls.enabled=true;
    if(!dr.moved){/* toque sin arrastre: la elige y muestra su candado */const d=dr;dr=null;if(d.tele){visor.rebuild();applyClips();}visor.showPart(d.pid);visor.candado&&visor.candado.mostrar(d.cid,d.p0);return;}
    visor.candado&&visor.candado.mostrar(dr.cid);    if(dr.tele)for(const t of dr.tele)HOJAS[t.h]=t.o;else{HOJAS[dr.id]=dr.o;for(const t of dr.riel||[])HOJAS[t.id]=t.o;}try{localStorage.setItem('carhue-hojas',JSON.stringify(HOJAS));}catch(x){}guardarAberturas();dr=null;visor.rebuild();applyClips();};
  view.addEventListener('pointerup',end,true);view.addEventListener('pointercancel',end,true);}
/* hojas proyectantes y lucarnas: se abren arrastrando (arriba abre, abajo cierra), como las corredizas; al soltar queda guardado */
{const view=document.getElementById('view'),T=visor.THREE,ray=new T.Raycaster(),mv=new T.Vector2();let dr=null;
  const busy=()=>document.querySelector('#edPanel:not([hidden]),#senPanel:not([hidden]),#medPanel:not([hidden]),#marcasPanel:not([hidden])');
  view.addEventListener('pointerdown',e=>{if(e.button!==0||busy())return;
    const r=visor.renderer.domElement.getBoundingClientRect();mv.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mv,visor.camera);
    const ms=[];for(const q of visor.parts)if((/^LU-\d+(m|m2|w|w2|v2|k|k2)?$/.test(q.id)||/^(P-05|P-06|V-07|VE-\d|VG-\d)(h|d|h2|v2|k|k2)?$/.test(q.id)||/^P-03[hvk]$/.test(q.id)||/^DM-C2?p\d+(h|d|k)?$/.test(q.id)||/^VJ\d-(HTA|HTB|HMI|HMD|CV|MQm?|H[EI]-(TA|TB|MI|MD)|H[EI]v)$/.test(q.id)||/^V07-[AB]-(TA|TB|MI|MD)$/.test(q.id)||/^VJ\d-[AB](TA|TB|MI|MD|V)$/.test(q.id)/* plegables del entrepiso (Maxi 7/12: «las tipo garage no se pueden mover») */||/^P0[56]-H[EI](-(TA|TB|MI|MD)|v)$/.test(q.id)||/^P0[56]-BA(-(TA|TB|MI|MD)|[vkbr])$/.test(q.id))&&q.grp.visible!==false)q.grp.traverse(o=>{if(o.isMesh)ms.push(o);});
    const h=ray.intersectObjects(ms,false)[0];if(!h)return;const id=HPART[h.object.userData.id]||h.object.userData.id.replace(/[a-z]\d?$/,'');const H=HINGE[id];if(!H)return;
    if(visor.candado&&visor.candado.bloqueada(id)){visor.candado.mostrar(id,h.point);return;}
    e.stopPropagation();view.setPointerCapture(e.pointerId);visor.controls.enabled=false;
    const grps=visor.parts.filter(p=>H.parts.includes(p.id)).map(p=>p.grp);const ext=(H.extra||[]).map(x=>({mat:x.mat,grps:visor.parts.filter(p=>x.parts.includes(p.id)).map(p=>p.grp)}));ext.forEach(x=>x.grps.forEach(g=>{g.userData.m0=g.matrix.clone();g.matrixAutoUpdate=false;}));const grps2=H.fold?visor.parts.filter(p=>H.fold.parts.includes(p.id)).map(p=>p.grp):[];grps2.forEach(g=>{g.userData.m0=g.matrix.clone();g.matrixAutoUpdate=false;});const dm=visor.parts.filter(p=>p.id===H.dm).map(p=>p.grp);dm.forEach(g=>g.visible=false);
    grps.forEach(g=>{g.userData.m0=g.matrix.clone();g.matrixAutoUpdate=false;});
    /* Maxi 3/12 «no me deja moverlas»: en las corredizas el sentido del arrastre sale de la pantalla (adentro o afuera, da igual): se arrastra hacia donde corre la hoja */
    let hd=H.horizDrag;if(H.vec&&H.horizDrag){const a1=h.point.clone().project(visor.camera),b1=h.point.clone().add(H.vec(100).sub(H.vec(0))).project(visor.camera);const sx=Math.sign(b1.x-a1.x);if(sx)hd=sx;}
    dr={id,H,hd,ext,y0:e.clientY,x0:e.clientX,a0:H.ang,a:H.ang,grps,grps2,pid:h.object.userData.id,p0:h.point.clone(),moved:false};},true);
  view.addEventListener('pointermove',e=>{if(!dr)return;e.stopPropagation();if(!dr.moved){if(Math.hypot(e.clientX-dr.x0,e.clientY-dr.y0)<4)return;dr.moved=true;visor.candado&&visor.candado.mostrar(dr.id,dr.p0);}const a=Math.max(dr.H.min??0,Math.min(dr.H.max,dr.a0+(dr.H.axisY?(e.clientX-dr.x0)*0.5:dr.H.horizDrag?(e.clientX-dr.x0)*0.4*(dr.hd||dr.H.horizDrag):(dr.y0-e.clientY)*0.6)));dr.a=Math.round(a);
    if(dr.H.vec){const d=dr.H.vec(dr.a).sub(dr.H.vec(dr.H.ang)),M=new T.Matrix4().makeTranslation(d.x,d.y,d.z);for(const g of dr.grps){g.matrix.copy(M).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>${dr.id}</b> abierta ${dr.a}%`;return;}
    if(dr.H.axisY){const d=(dr.a-dr.H.ang)*Math.PI/180,M=new T.Matrix4().makeTranslation(dr.H.x,0,dr.H.y).multiply(new T.Matrix4().makeRotationY(d)).multiply(new T.Matrix4().makeTranslation(-dr.H.x,0,-dr.H.y));for(const g of dr.grps){g.matrix.copy(M).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>${dr.id}</b> girada ${dr.a}°`;return;}
    if(dr.H.mat){const M=dr.H.mat(dr.a).multiply(dr.H.mat(dr.H.ang).invert());for(const g of dr.grps){g.matrix.copy(M).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}for(const x of dr.ext||[]){const M2=x.mat(dr.a).multiply(x.mat(dr.H.ang).invert());for(const g of x.grps){g.matrix.copy(M2).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}}const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>${dr.id}</b> abierta ${dr.a}°`;return;}
    const d=(dr.a-dr.H.ang)*Math.PI/180*dr.H.s,M=new T.Matrix4().makeTranslation(0,dr.H.z,dr.H.y).multiply(new T.Matrix4().makeRotationX(d)).multiply(new T.Matrix4().makeTranslation(0,-dr.H.z,-dr.H.y));
    for(const g of dr.grps){g.matrix.copy(M).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}
    if(dr.H.fold&&dr.grps2.length){/* hoja de abajo: L(a)·L(a0)⁻¹, con L(a)=T(U(a)·Pm−Pm)·Rx(+a) alrededor de la bisagra del medio */
      const F=dr.H.fold,RXm=(a,y,z)=>new T.Matrix4().makeTranslation(0,z,y).multiply(new T.Matrix4().makeRotationX(a)).multiply(new T.Matrix4().makeTranslation(0,-z,-y));
      const sg=-(dr.H.s??-1),Lm=a=>{const r=a*Math.PI/180*sg,pm=new T.Vector3(0,F.z,F.y).applyMatrix4(RXm(-r,dr.H.y,dr.H.z));return new T.Matrix4().makeTranslation(0,pm.y-F.z,pm.z-F.y).multiply(RXm(r,F.y,F.z));};
      const M2=Lm(dr.a).multiply(Lm(dr.H.ang).invert());for(const g of dr.grps2){g.matrix.copy(M2).multiply(g.userData.m0);g.matrixWorldNeedsUpdate=true;}}
    const st=document.getElementById('stTool');if(st)st.innerHTML=`<b>${dr.id}</b> abierta ${dr.a}°`;},true);
  const end=e=>{if(!dr)return;e.stopPropagation();visor.controls.enabled=true;if(!dr.moved){const d=dr;dr=null;setTimeout(()=>{visor.rebuild();applyClips();visor.showPart(d.pid);visor.candado&&visor.candado.mostrar(d.id,d.p0);},0);return;}visor.candado&&visor.candado.mostrar(dr.id);const {id,a}=dr;dr=null;LUZ[id]=a;try{localStorage.setItem('carhue-lucarnas',JSON.stringify(LUZ));}catch(x){}guardarAberturas();setTimeout(()=>{visor.rebuild();applyClips();},0);};
  view.addEventListener('pointerup',end,true);view.addEventListener('pointercancel',end,true);}
try{initCandado(visor);}catch(e){console.error('candado',e);}
try{initRealismo(visor,{piedra:['M-05','M-27','M-06','M-07','M-22','M-46']/* Maxi 3/12: M-46 de ladrillo revestido en piedra */,piedraX:['M-46'],ladrillo:['M-01','M-21','HOG-1','CH-1','CH-2']}/* Maxi 9/11: M-02 es revocada (foto desde el living); de ladrillo visto sólo el hogar */);}catch(e){console.error('realismo',e);}
try{initLuz(visor);}catch(e){console.error('luz',e);}
try{initCalidad(visor);}catch(e){console.error('calidad',e);}
try{initPersonas(visor);}catch(e){console.error('personas',e);}
try{initEquipamiento(visor,document.querySelector('#modo-3d .stage'),{datos:equipCarhue,piso:1.5});}catch(e){console.error('equipamiento',e);}
/* Maxi 31/10: el baño del entrepiso tiene una versión por techo; el escenario sigue a «Dormers» (A: dos aguas, D: dormer corrido) */
{const banoAuto=P=>{const e=visor.equip;if(!e||!P)return;const want=['c','ca','cg'].includes(P.dormers)?'D':'A';try{const es=e.escenarios('mue').banoEP;if(es&&es.esc[want]&&es.activo!==want)e.setActivo('mue','banoEP',want);}catch(x){}};
  /* sólo cuando cambia el techo (o al abrir): así un escenario elegido a mano queda mientras no se toque «Dormers» */let dPrev=null,okPrev=false;setInterval(()=>{const P=visor.params;if(!P||!visor.equip)return;const d=['c','ca','cg'].includes(P.dormers);if(d===dPrev&&okPrev)return;const es=visor.equip.escenarios('mue').banoEP;if(!es)return;dPrev=d;okPrev=true;banoAuto(P);},1500);}
try{initArboles(visor,M);}catch(e){console.error('arboles',e);}
try{initNoche(visor);}catch(e){console.error('noche',e);}
try{initTours(visor,{tours:TOURS_CARHUE,escaleras:ESCALERAS_CARHUE});}catch(e){console.error('tours',e);}
try{initTermica(visor,M,{zonas:(l,P)=>l.id!=='L-23'&&(l.nivel==='PB'||l.nivel==='EP')&&(l.nivel!=='EP'||P.ep!==false),piso:l=>l.nivel==='EP'?(l.id==='L-24'?H_ALT:H_EP):1.5,liviano:l=>l.nivel==='EP',capMuro:l=>l.nivel==='EP'?160:null});}catch(e){console.error('termica',e);}
/* cámara: se recuerda en este navegador y vuelve al abrir la página */
{try{const v=JSON.parse(localStorage.getItem('carhue-cam')||'null');if(v&&v.p&&v.t){visor.camera.position.set(...v.p);visor.controls.target.set(...v.t);visor.controls.update();}}catch(e){}
  let last='';setInterval(()=>{const v=visor.getView();const k=JSON.stringify(v);if(k!==last){last=k;try{localStorage.setItem('carhue-cam',k);}catch(e){}}},1000);}
{const q=document.getElementById('quick');if(q){const s1=document.createElement('span');s1.id='escInfo1';s1.className='escInfoX';s1.textContent=window.__escInfo1||'';q.appendChild(s1);}}
{const q=document.getElementById('quick');if(q){const s=document.createElement('span');s.id='escInfo';s.textContent=window.__escInfo||'';{const a=document.getElementById('q-escB3n');const l=a&&a.closest('label');if(l)l.after(s);else q.appendChild(s);}const upd=()=>{s.style.display=visor.params.escAlt==='B3'?'':'none';};upd();document.addEventListener('change',upd);}}
try{initEditor(visor,document.querySelector('#modo-3d .stage'),WALL_TOP,H_EP);}catch(e){console.error('editor',e);}
try{initSenalar(visor,document.querySelector('#modo-3d .stage'));}catch(e){console.error('senalar',e);}
try{initMedir(visor,document.querySelector('#modo-3d .stage'));}catch(e){console.error('medir',e);}
/* explicación animada del armado de la escalera al entrepiso (Maxi 18/11: «una animación explicativa para el armado de la escalera, punto por punto»).
   La corre motor/explica.js; cámara y mira en [x (norte), alto, y (este)]. Las piezas ESC1-* las arma casas/carhue/escalera-obra.js */
const ESC_CTX=/^(ESC1-\w+|C-01|M-07|L-27|TIR-1|L-07)$/,ESC_FALTA=/^ESC1-(T2|T1|Td|Zd|V\w|H\w|Kb|Kc)$/;
/* despiece de las ventanas al jardín (Maxi 2/12: «decime a dónde voy a encontrar el 3D de las piezas»): se arma la VJ4 pieza por pieza; las piezas VJk-* las arma casa.js con secciones reales */
const VJ4=/^(VJ4-\w+|DM-Cp4[kd]?)$/,VJ_CTX=/^(VJ\d-\w+|DM-Cp\d[kdt]?|DM-Cv|DM-Ce|DM-Ccm|DM-Cw|DM-C)$/;
const EXPLICA_VJ={ventJ:{titulo:'Ventanas al jardín: despiece y armado',
  pasos:[
    {titulo:'Las 7 ventanas',solo:VJ_CTX,resaltar:/^VJ\d-(CAB|UMB|PI|PD|TM)$/,cam:[646,430,1080],mira:[646,340,690],dur:8,
      texto:'Siete ventanas iguales de 1,30 en el frente del dormer (Maxi 3/12), VJ1 (junto a la piedra) a VJ7 (la galería). Todas con marco de 2″ × 5″ (38 × 114); VJ1, VJ3, VJ4 y VJ6 con paño fijo abajo y hoja proyectante de 2″ × 4″ (38 × 89) arriba, las otras con un vidrio fijo entero. Cada pieza tiene su código (por ejemplo VJ4-CAB): tocándola en el 3D se ve su largo y su trabajo, igual que en el despiece del documento.'},
    {titulo:'1 · Marco: umbral y parantes',solo:VJ4,ocultar:/^(VJ4-(CAB|TM|H\w+|CV|LT|LF\w|MQm?)|DM-Cp4[kd]?)$/,armar:[/^VJ4-UMB$/,/^VJ4-PD$/,/^VJ4-PI$/],cam:[814,370,330],mira:[814,325,690],dur:9,
      texto:'VJ4-UMB, umbral de 1.300, pasante, con un rebaje de 19 × 38 en cada punta por la cara de arriba. VJ4-PD y VJ4-PI, parantes de 1.666 con corte recto: apoyan en el fondo del rebaje y traban contra el hombro. 3 tornillos 5 × 70 por esquina desde abajo del umbral.'},
    {titulo:'2 · Cabezal y travesaño del medio',solo:VJ4,ocultar:/^(VJ4-(H\w+|CV|LT|LF\w|MQm?)|DM-Cp4[kd]?)$/,armar:[/^VJ4-CAB$/,/^VJ4-TM$/],cam:[814,370,330],mira:[814,325,690],dur:9,
      texto:'VJ4-CAB, cabezal de 1.300 con los rebajes por la cara de abajo y 3 tornillos por esquina desde arriba. VJ4-TM, travesaño del medio de 1.224, a tope entre parantes con su eje a 760 del piso del vano.'},
    {titulo:'3 · Paño fijo',solo:VJ4,ocultar:/^(VJ4-(H\w+|CV|LT|MQm?)|DM-Cp4[kd]?)$/,armar:[/^VJ4-LFE$/,/^VJ4-LFI$/],cam:[814,370,330],mira:[814,325,690],dur:8,
      texto:'VJ4-LFE: listones de 20 × 20 del lado de afuera, encolados y clavados (2 de 1.224 y 2 de 663). El vidrio 3+3 apoya en silicona. VJ4-LFI: contravidrios de adentro, iguales, clavados sin cola.'},
    {titulo:'4 · Hoja',solo:VJ4,ocultar:/^(VJ4-(CV|LT|MQm?)|DM-Cp4[kd]?)$/,armar:[/^VJ4-HTB$/,/^VJ4-HMD$/,/^VJ4-HMI$/,/^VJ4-HTA$/],cam:[814,370,330],mira:[814,325,690],dur:10,
      texto:'Hoja de 1.218 × 881. VJ4-HTA y VJ4-HTB: travesaños de 1.218, pasantes, con rebaje de 19 × 38 en cada punta; el de abajo con goterón. VJ4-HMI y VJ4-HMD: montantes de 843, corte recto. 3 tornillos 5 × 70 por esquina desde la cara de afuera de los travesaños.'},
    {titulo:'5 · Tope, vidrio y herrajes',solo:VJ4,ocultar:/^VJ4-MQm?$/,armar:[/^VJ4-LT$/,/^VJ4-CV$/,/^DM-Cp4k$/,/^DM-Cp4d$/],cam:[814,370,330],mira:[814,325,690],dur:10,
      texto:'VJ4-LT: listones de tope de 20 × 20 detrás de la hoja (los dos costados y abajo; arriba va la bisagra), con burlete. Vidrio 3+3 de la hoja con sus contravidrios VJ4-CV. Bisagra piano en la cara de afuera, 2 pistones a gas y la cremona.'},
    {titulo:'6 · Mosquitero',solo:VJ4,armar:[/^VJ4-MQ$/,/^VJ4-MQm$/],cam:[814,370,330],mira:[814,325,690],dur:9,
      texto:'VJ4-MQ: bastidor de 25 × 25 de eucalipto con tela de fibra de vidrio, del lado de adentro, colgado arriba del contramarco con 2 bisagras. Se abre hacia adentro y arriba: se levanta, se abre la hoja con la cremona y se vuelve a bajar. Va 2 cm por dentro del marco para no tocar los pistones.'},
    {titulo:'Terminada',solo:VJ_CTX,cam:[646,380,1000],mira:[646,350,690],dur:8,
      texto:'Las medidas salen del modelo. Antes de cortar, medí cada vano en la obra y recalculá con las fórmulas del despiece.'}]}};
/* Maxi 8/12: «un tutorial gráfico de cómo armar por lo menos una ventana y el marco general de todas las ventanas, en 3D en housemaker».
   Rehecho el 8/12 («no se entiende… la cámara está lejos y de frente; hay que focalizarse»), en el orden de Maxi: con los puntales puestos, las dos soleras corridas
   (que son umbral y cabezal de todas las ventanas), los postes dobles todos del mismo largo, arriba atornillados desde la solera y abajo en diagonal, las guías, y recién ahí las hojas.
   Cámaras cerca de lo que se hace en cada paso, mirando desde adentro y en diagonal. Coordenadas [x (norte), alto, y (este)]. */
const VJC_CTX=/^(VJ\d-[\w-]+|FRE-\w+|DM-C(w|v)|C-1[23])$/,VJ_HOJAS=/^(VJ\d-(GU|TM|LF[EI]|H[EI][\w-]*)|DM-Cv)$/,VJ3C=/^(VJ3-[\w-]+|FRE-S[AB]|DM-Cw)$/;
const EXPLICA_VJC={ventJ4:{titulo:'Corredizas del entrepiso: cómo se arman',params:{vjN:'4'},
  pasos:[
    {titulo:'Cómo va a quedar',solo:VJC_CTX,ocultar:/^FRE-T[AB]$/,cam:[470,400,420],mira:[760,350,688],dur:9,
      texto:'El frente es el marco de las cuatro ventanas: una solera abajo y otra arriba, corridas de punta a punta, y postes de 2″ × 5″ entre ellas, todos del mismo largo. Entre poste y poste corren las hojas. Se arma en este orden: soleras, postes, guías y hojas. Medidas del modelo: verificarlas en la obra antes de cortar.'},
    {titulo:'1 · Solera baja',solo:VJC_CTX,ocultar:/^(VJ\d-[\w-]+|FRE-(SA|TA|TB)|DM-Cv)$/,armar:[/^FRE-SB$/],cam:[440,330,560],mira:[560,268,688],dur:10,
      texto:'Con los puntales sosteniendo el techo, la solera baja: 2″ × 5″ acostado (38 de alto, 114 de fondo), corrida de punta a punta en 3 tramos de 3.473, 4.977 y 2.958 mm. Los empalmes caen en el medio de un poste. Se atornilla al entrepiso cada 40 con tornillos 6 × 120. Es el umbral de las cuatro ventanas.'},
    {titulo:'2 · Solera alta',solo:VJC_CTX,ocultar:/^(VJ\d-[\w-]+|FRE-(TA|TB)|DM-Cv)$/,armar:[/^FRE-SA$/],resaltar:/^DM-Cw$/,cam:[440,370,540],mira:[560,446,688],dur:11,
      texto:'La solera alta, igual y con los mismos empalmes, va atornillada desde abajo al 2″ × 6″ de canto que ya está (resaltado), cada 30. La distancia entre las dos soleras tiene que ser la misma en todo el largo: 1.748 mm. Medirla en cada lugar donde va un poste, con los puntales puestos, antes de cortar los postes.'},
    {titulo:'3 · Postes, todos del mismo largo',solo:VJC_CTX,ocultar:/^(VJ\d-(GU|TM|LF[EI]|H[EI][\w-]*)|FRE-T[AB]|DM-Cv)$/,armar:[/^VJ1-P[DI]$/,/^VJ2-P[DI]$/,/^VJ3-P[DI]$/,/^VJ4-P[DI]$/],cam:[440,410,420],mira:[760,350,688],dur:13,
      texto:'8 postes simples de 2″ × 5″ de canto, uno a cada lado de cada ventana, todos de 1.748 mm, corte recto en las dos puntas. Cada poste entra a presión entre las soleras, a plomo, y se atornilla cada 40 a la pared o al relleno que queda entre ventana y ventana. Sus caras son los costados de las ventanas: no hace falta otro marco.'},
    {titulo:'4 · Arriba: tornillos desde la solera',solo:VJC_CTX,ocultar:/^(VJ\d-(GU|TM|LF[EI]|H[EI][\w-]*)|FRE-TB|DM-Cv)$/,armar:[/^FRE-TA$/],cam:[500,480,610],mira:[540,446,686],dur:11,
      texto:'La solera tiene 114 de fondo y el 2″ × 6″ de arriba sólo 50: quedan 64 libres por adentro. Por ahí, 2 tornillos estructurales de 6 × 120 por poste, verticales, desde arriba de la solera: atraviesan sus 38 y entran 80 en la testa del poste. Pre-agujerear la solera con mecha de 5.'},
    {titulo:'5 · Abajo: tornillos en diagonal',solo:VJC_CTX,ocultar:/^(VJ\d-(GU|TM|LF[EI]|H[EI][\w-]*)|DM-Cv)$/,armar:[/^FRE-TB$/],cam:[505,300,615],mira:[540,272,688],dur:11,
      texto:'Abajo no hay lugar para atornillar desde la solera, así que van en diagonal: 2 tornillos de 5 × 90 por cada costado libre del poste. Entran por el costado a 4 cm de la solera, a 30° de la vertical, bajando hacia el poste, y se clavan en la solera. Pre-agujerear el primer centímetro para que no raje.'},
    {titulo:'6 · Guías y topes',solo:VJC_CTX,ocultar:/^(VJ\d-(TM|LF[EI]|H[EI][\w-]*)|DM-Cv)$/,armar:[/^VJ\d-GU$/],cam:[810,330,600],mira:[883,272,688],dur:12,
      texto:'En cada vano, sobre la solera baja y bajo la alta, entre poste y poste: tope 10 | canal 40 | guía 14 | canal 40 | tope 10. La guía del medio y los topes de afuera, encolados y clavados. Los topes de adentro, atornillados cada 300, porque se sacan para poner y sacar las hojas. Las de abajo, con una ranura de desagüe cada 300 hacia afuera y un riel de aluminio en T en el centro de cada canal.'},
    {titulo:'7 · Baño: paño fijo de abajo',solo:VJC_CTX,ocultar:/^(VJ\d-H[EI][\w-]*|FRE-T[AB])$/,armar:[/^VJ2-TM$/,/^VJ2-LFE$/,/^DM-Cv$/,/^VJ2-LFI$/],cam:[641,365,440],mira:[641,305,688],dur:11,
      texto:'Sólo en la VJ2: un travesaño de 2″ × 5″ entre los dos postes, a la altura del borde de la bañera, que hace de umbral de la corrediza. Debajo, el paño fijo: listones de 20 × 20 afuera (encolados y clavados), el vidrio laminado 3+3 y los contravidrios de adentro, clavados sin cola.'},
    {titulo:'8 · VJ3: hoja de afuera',solo:VJ3C,ocultar:/^VJ3-HI[\w-]*$/,armar:[/^VJ3-HE-TB$/,/^VJ3-HE-M[DI]$/,/^VJ3-HEv$/,/^VJ3-HE-TA$/],cam:[800,375,330],mira:[883,355,688],dur:13,
      texto:'Las hojas se arman en el banco. La de afuera de la VJ3: 1.312 × 1.738, de 2″ × 4″ acostado (89 a la vista, 38 de fondo). Travesaños de 1.312, pasantes; el de abajo con 2 ruedas regulables embutidas, a 100 de cada punta. Montantes de 1.560 entre los travesaños, con 2 tornillos 6 × 140 por punta desde el canto del travesaño y cola PU. Vidrio laminado 3+3 de 1.154 × 1.580 con contravidrio adentro. Va en el canal de afuera.'},
    {titulo:'9 · VJ3: hoja de adentro',solo:VJ3C,armar:[/^VJ3-HI-TB$/,/^VJ3-HI-M[DI]$/,/^VJ3-HIv$/,/^VJ3-HI-TA$/],cam:[800,375,330],mira:[883,355,688],dur:11,
      texto:'Igual a la de afuera, en el canal de adentro. Para ponerlas: con los topes de adentro sacados, cada hoja entra primero arriba (10 en el canal de 15), se baja sobre el riel y se vuelven a atornillar los topes. Las ruedas se regulan para que corra pareja, con 5 mm de luz abajo. Las otras tres ventanas se arman igual, con sus medidas.'},
    {titulo:'Terminadas',solo:VJC_CTX,ocultar:/^FRE-T[AB]$/,cam:[470,400,420],mira:[760,350,688],dur:9,
      texto:'Las láminas de cada pieza, con cantidades y cortes, están en el documento de carpintería, punto 1 bis.'}]}};
const EXPLICA={...EXPLICA_VJ,...EXPLICA_VJC,escEP:{titulo:'Armado de la escalera al entrepiso',params:{escTipo:'obra'},
  pasos:[
    {titulo:'Cómo va a quedar',solo:ESC_CTX,cam:[1760,230,900],mira:[1420,100,600],dur:8,
      texto:'Dos módulos de limones de 2″ con huellas de 2″×10″: el de arriba baja hacia el este hasta un descanso compensado de dos triángulos, y el de abajo gira 90° y baja hacia la pileta. Subiendo desde el piso terminado: 15 · 33 · 51 · 68 · 85, y de ahí 9 alzadas de 18 hasta el entrepiso.'},
    {titulo:'Lo que ya está',solo:ESC_CTX,ocultar:ESC_FALTA,resaltar:/^ESC1-(Zu|Tu|P|Ka)$/,cam:[1700,190,820],mira:[1400,130,560],dur:8,
      texto:'El tramo de arriba está fijo: 8 huellas a 18. En la esquina de adentro del giro, el postecito de 3″×3″ ya está abulonado al limón de arriba (2 bulones de 3/8″).'},
    {titulo:'1 · Poste de afuera',solo:ESC_CTX,ocultar:/^ESC1-(T2|T1|Td|Zd|Va|Vd|Vb|H\w|Kb|Kc)$/,armar:[/^ESC1-Vp$/],cam:[1600,150,900],mira:[1360,40,690],dur:6,
      texto:'En la esquina de afuera del descanso (junto a la columna C-01) va un poste de 3″×3″, del contrapiso al triángulo alto. Es propuesta: hoy no está.'},
    {titulo:'2 · Vigas del triángulo alto',solo:ESC_CTX,ocultar:/^ESC1-(T2|T1|Td|Zd|Vd|Vb|Ha|Kb|Kc)$/,armar:[/^ESC1-Va$/],resaltar:/^C-01$/,cam:[1620,200,840],mira:[1390,70,640],dur:8,
      texto:'Dos vigas de 2″×8″ llevan el triángulo alto: el cabezal bajo la última huella de arriba, entre los dos limones, y la viga del borde de afuera, que se corta en la columna C-01 y se abulona a ella. Sus cantos quedan a +85 menos el espesor de la tabla.'},
    {titulo:'3 · Diagonal y viga del triángulo bajo',solo:ESC_CTX,ocultar:/^ESC1-(T2|T1|Td|Zd|Ha|Kb)$/,armar:[/^ESC1-Vd$/,/^ESC1-Vb$/,/^ESC1-Kc$/],cam:[1650,210,900],mira:[1400,50,660],dur:9,
      texto:'Una diagonal de 2″ va del postecito al poste de afuera: su cara es la contrahuella de 17 entre los dos triángulos y lleva el borde de los dos. Después, la viga de 2″×8″ del borde del triángulo bajo, del lado de la pileta. La diagonal se abulona al poste de afuera.'},
    {titulo:'4 · Módulo de abajo',solo:ESC_CTX,ocultar:/^ESC1-(T2|T1)$/,armar:[/^ESC1-Zd$/,/^ESC1-Td$/,/^ESC1-Kb$/],cam:[1760,150,820],mira:[1470,30,650],dur:9,
      texto:'El módulo de abajo (3 huellas a 18) se presenta apoyado en el contrapiso. Su limón del lado del postecito pasa por debajo de la punta del limón de arriba y se abulona al postecito (2 bulones de 3/8″).'},
    {titulo:'5 · Triángulo bajo, a +68',solo:ESC_CTX,ocultar:/^ESC1-T2$/,armar:[/^ESC1-T1$/],cam:[1700,260,800],mira:[1400,60,660],dur:7,
      texto:'Tablas de 2″ apoyadas en la diagonal y en la viga del borde, a 17 sobre la huella de arriba del módulo de abajo. Se recortan alrededor del postecito y de la columna.'},
    {titulo:'6 · Triángulo alto, a +85',solo:ESC_CTX,armar:[/^ESC1-T2$/],cam:[1650,300,760],mira:[1390,80,640],dur:7,
      texto:'Tablas de 2″ sobre el cabezal, la viga de afuera y la diagonal, a 17 sobre el triángulo bajo y al nivel del rebaje del limón de arriba.'},
    {titulo:'Terminada',solo:ESC_CTX,cam:[1700,170,860],mira:[1420,90,600],dur:9,
      texto:'Primer escalón a 15 del piso terminado (el alisado sube 3), y desde ahí 18 · 18 · 17 · 17 y 9 alzadas de 18. Con 8 huellas arriba llega a +2,47, y Maxi midió el entrepiso a +2,67 sobre el piso de PB actual (25/11): falta una alzada de ~19 en algún lado.'}]}};
/* zonas con variantes de diseño: la tarjeta aparece al elegir una de sus piezas */
const ZONAS=[{id:'vjDesp',nombre:'Ventanas al jardín del entrepiso',sub:'7 ventanas de 1,30 · VJ1 a VJ7',piezas:/^(VJ\d-[\w-]+|FRE-\w+|DM-Cp\d[kd]?|DM-Cv)$/,params:['vjN'],label:{'7':'7 ventanas de 1,30','4':'4 ventanas, corredizas','4p':'4 ventanas, plegables tipo garage','4t':'4 ventanas, corredizas arriba y fijo abajo'},explica:p=>p.vjN==='7'?'ventJ':p.vjN==='4p'?null:'ventJ4',explicaTxt:p=>p.vjN==='7'?'Ver el despiece y el armado, pieza por pieza':'Ver cómo se arman las corredizas, paso a paso',vista:{p:[684,420,1000],t:[684,350,690]}},
  {id:'esc-alt',nombre:'Escalera al altillo',piezas:/^(ESC-(A|D|E|S|B2|B3)[a-z]?|PAS-1|P-34)$/,params:['escAlt','escB3G','escB3n','escB2k'],info:'escInfo',
  label:Object.fromEntries((params.find(q=>q.id==='escAlt').options)),vista:{p:[1850,330,330],t:[2230,170,-230]}},
  {id:'esc-ep',nombre:'Escalera al entrepiso',piezas:/^(ESC1-[TZPBVLHK]\w*|ESC-(ZE\d|TE|Z\d|E\d|P\d|V\d|C\d|T\d|H\d|B\d|L\d))$/,params:['escTipo','escN','escAlto','escGiro','escDy'],info:'escInfo1',explica:'escEP',explicaTxt:'Ver cómo se arma',label:Object.fromEntries((params.find(q=>q.id==='escTipo').options)),vista:{p:[1950,520,1000],t:[1400,120,560]}},
  {id:'ventJ',nombre:'Ventanas al jardín (P-05, P-06)',piezas:/^((P-05|P-06)(h|d|h2|v2|k|k2|c|p|m)?|P0[56]-[\w-]+)$/,params:['ventJ'],label:Object.fromEntries((params.find(q=>q.id==='ventJ').options)),vista:{p:[700,240,1250],t:[650,120,690]}},
  {id:'p26',nombre:'Puerta del baño piletero',piezas:/^(P-26[a-z]*|M-24|M-26|L-11)$/,params:['p26'],label:Object.fromEntries(params.find(q=>q.id==='p26').options),vista:{p:[1700,600,-420],t:[2100,100,-420]}},
  {id:'pv56',nombre:'Paños PV-05 y PV-06',piezas:/^PV-0[56][vm]?$/,params:['pv56'],label:Object.fromEntries((params.find(q=>q.id==='pv56').options)),vista:{p:[2330,260,1500],t:[2330,120,920]}},
  {id:'ventV7',nombre:'Ventana V-07',piezas:/^(V-07(h|d|h2|v2|k|k2|c|p|m)?|V07-[AB]-\w+)$/,params:['ventV7'],label:Object.fromEntries((params.find(q=>q.id==='ventV7').options)),vista:{p:[1180,200,1000],t:[1100,110,620]}},
  {id:'p03',nombre:'Puerta al patio P-03',piezas:/^P-03[mhvk]?$/,params:['p03Est'],label:Object.fromEntries((params.find(q=>q.id==='p03Est').options)),vista:{p:[1265,170,420],t:[1265,100,27]}},
  {id:'m43',nombre:'Gran corrediza M-43',piezas:/^(H-[1-4]v?|M-43[rpz]?)$/,params:['m43Est'],label:Object.fromEntries((params.find(q=>q.id==='m43Est').options)),vista:{p:[1300,420,700],t:[1000,360,300]}},
  /* Maxi 14/10: los dormers son opciones del faldón donde van: tocando las lucarnas, sus dormers o el techo mismo; el del altillo, tocando el altillo o su techo */
  {id:'faldon',nombre:'Faldón al jardín: dormers y lucarnas',piezas:/^(T-01|CAB-3|LU-\d+(z|m|m2|w|w2|v2|d|b|c|k|k2)?|DM-(1|2|C)[a-z0-9]*|VE-\d[a-z]*)$/,params:['dormers','luTipo'],solo:{luTipo:/^LU-/}/* Maxi 10/11: el tipo de hoja es de las lucarnas, no de las ventanas del dormer */,label:{...Object.fromEntries(params.find(q=>q.id==='dormers').options),...Object.fromEntries(params.find(q=>q.id==='luTipo').options)},vista:{p:[560,1050,1450],t:[560,430,560]}},
  {id:'altillo',nombre:'Altillo: dormer a la pileta',piezas:/^(T-06|CAB-6|CU-2|L-24|DM-3[a-z]*)$/,params:['dormAlt'],label:Object.fromEntries(params.find(q=>q.id==='dormAlt').options),vista:{p:[2550,900,-1500],t:[2150,380,-560]}}];
{let vu=null;try{vu=initVistasUI();}catch(e){console.error('vistas',e);}
try{initExplicaciones(visor,{explicaciones:EXPLICA,stage:document.querySelector('#modo-3d .stage')});}catch(e){console.error('explica',e);}
try{initToolbar(document.querySelector('#modo-3d .stage'),visor,{vistas:vu,zonas:ZONAS});}catch(e){console.error('toolbar',e);}}
try { initAristas(visor); } catch (e) { console.error('aristas', e); }
try{initInspector(visor);}catch(e){console.error('inspector',e);}
try{initViewCube(visor);}catch(e){console.error('viewcube',e);}
try{initSidebar(visor);}catch(e){console.error('sidebar',e);}
/* estructura (prototipo): datos de las barras de esta casa; lo no confirmado queda marcado como supuesto en el panel */
try{initEstructura(visor,M,{barras:{'W-1':{sec:'IPE240',acero:'F-24',trib:2.9,D:.35,nota:'Ancho tributario supuesto: mitad del faldón hasta la cumbrera (1,4 m) + mitad del techo de vidrio hasta el riel RA-1 (1,5 m). D supuesto: chapa o vidrio + cabios + machimbre ≈ 0,35 kN/m². La sección real del perfil W no la tengo: elegí la más parecida o pasame sus medidas.'}}});}catch(e){console.error('estructura',e);}
window.__ok3d=true;
