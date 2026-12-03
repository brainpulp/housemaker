/* Ventana proyectante de madera para fabricar (Maxi 13/11: «como para un ingeniero, con todas las especificaciones»).
   Hoja que cuelga de una bisagra piano continua en la cara de afuera y se abre hacia afuera por abajo, sostenida por dos
   pistones a gas. Lo común a cualquier casa: la casa pone el vano, el plano de la cara de afuera y el eje de la bisagra.

   Ejes de la escena (los de geo.box): x a lo ancho del vano, altura z, y perpendicular al vano.
   o = {
     x0,x1        cantos de la hoja (el vano libre del marco menos 3 mm de luz por lado)
     zb           canto de abajo de la hoja
     hz, hy       eje de la bisagra: canto de arriba de la hoja, en la cara de afuera
     out          +1 si afuera es +y, −1 si afuera es −y
     ang          apertura en grados (0 cerrada; la limita la carrera del pistón)
     f, D         cara y profundidad de los perfiles de la hoja (cm); por defecto 5,5 × 4,5
     wg           cara de afuera del vidrio respecto de la cara de afuera de la hoja (negativo: hacia adentro); por defecto −D+1,8
     cMarco       cuánto hacia adentro del eje está la cara de adentro del marco (donde se atornilla el soporte fijo)
     tope         {z0,ancho,fondo}: si viene, se dibuja el tope del marco con su burlete (z0: canto de abajo del vano;
                  ancho y fondo: sección del listón de tope; sin ellos, de 1,2 y hasta la cara de adentro del marco)
     madera       {nom,dens,perfil}: especie, densidad (kg/m³) y de qué escuadría salen los perfiles; por defecto roble 750
     marcoTxt     texto del marco para la ficha (si no, el del roble)
     cierre       'cremona': una manija al centro que traba las dos puntas; si no, dos fallebas de leva
     cPist        cuánto hacia adentro del eje van los pistones (si viene, el soporte fijo es una placa atornillada al canto de adentro del marco)
     xPist        a qué distancia de cada canto de la hoja van los pistones
     compas       {Ls,c,tope,luz,a,r}: si viene, la hoja no cuelga de bisagra piano sino de 2 compases de fricción (uno por costado)
                  más 2 pistones que alivian el peso (Maxi 01/12, Carhué). Ls: largo del compás; c: dónde toma el brazo de unión
                  sobre el brazo de la hoja; tope: apertura máxima del compás (°); luz: luz lateral hoja–marco donde va el compás;
                  a, r: punto fijo y punto de la hoja del pistón, debajo del canto de arriba. El canto de arriba baja al abrir.
   }
   Devuelve {hoja,vidrio,herraje,herrajeF,piston,tope,info,max,spec}: geometrías ya en su lugar (la hoja y sus herrajes, rotados). */

/* pistón a gas estándar 10/22 (vástago Ø10, cuerpo Ø22): cerrado 350, extendido 550, carrera 200; terminales con rótula M8 */
const PIST={L0:35,L1:55,cuerpo:30.5,dv:1.0,dc:2.2};
const FUERZAS=[100,150,200,250,300,350,400,450,500];/* N, de a 50 como se venden */
const FUERZAS_C=[50,60,80,100,120,150,200,250,300];/* N: con compás alcanzan pistones chicos */

/* compás de fricción como biela-corredera: el patín (eje de la hoja) baja s(t) por el riel mientras la hoja gira t */
export const compasBaja=(t,Ls,c)=>Ls-c*Math.cos(t)-Math.sqrt((Ls-c)**2-(c*Math.sin(t))**2);
/* matriz de la hoja abierta t (rad) con compás: baja s y gira alrededor del patín, en el plano yz de la escena */
export function compasMatriz(THREE,t,o){const s=compasBaja(t,o.Ls,o.c);
  return new THREE.Matrix4().makeTranslation(0,o.hz-s,o.py).multiply(new THREE.Matrix4().makeRotationX(-o.out*t)).multiply(new THREE.Matrix4().makeTranslation(0,-o.hz,-o.py));}

export function proyectante(geo,THREE,o){if(o.compas)return proyectanteCompas(geo,THREE,o);const {box,rod}=geo;
  const f=o.f??5.5,D=o.D??4.5,out=o.out??1,x0=o.x0,x1=o.x1,zb=o.zb,hz=o.hz,hy=o.hy,B=x1-x0,L=hz-zb;
  const MAD={nom:'roble',dens:750,perfil:'de tirante de 2½″ × 2″',...(o.madera||{})};
  /* peso: laminado 3+3 (15 kg/m²) + madera (roble 750 kg/m³ si no se dice otra) */
  const vidA=(B-2*f+2)*(L-2*f+2)/1e4,kgV=vidA*15,kgM=(2*(B+L)-4*f)*f*D/1e6*MAD.dens,kg=kgV+kgM;
  /* ubicación de los pistones: cerrado mide L0; busca el punto fijo (a bajo el eje) y el de la hoja (r) para abrir ~70° */
  const cM=o.cMarco??D+0.5,c=o.cPist??cM+1.5;/* el eje del pistón queda 1,5 por dentro de la cara de adentro del marco (o donde diga cPist) */
  const P=(r,t)=>[r*Math.sin(t)-c*Math.cos(t),-r*Math.cos(t)-c*Math.sin(t)];/* (afuera, arriba) respecto del eje */
  let best=null;
  for(let a=20;a<=L-8;a+=.5)for(let r=8;r<a-5;r+=.5){const F0=[-c,-a],l0=Math.hypot(P(r,0)[0]-F0[0],P(r,0)[1]-F0[1]);if(Math.abs(l0-PIST.L0)>.3)continue;
    let t=0;while(t<2.1&&Math.hypot(P(r,t)[0]-F0[0],P(r,t)[1]-F0[1])<PIST.L1)t+=.005;const e=Math.abs(t*180/Math.PI-70);if(!best||e<best.e)best={e,a,r,max:Math.floor(t*180/Math.PI)};}
  const {a,r,max}=best||{a:.69*L,r:.3*L,max:70};
  /* fuerza: la menor que sostiene la hoja abierta al máximo (con 10 % de margen) y que cerrada la sigue tirando para adentro */
  const torque=(Fn,deg)=>{const t=deg*Math.PI/180,p=P(r,t),F0=[-c,-a],d=Math.hypot(p[0]-F0[0],p[1]-F0[1]),u=[(p[0]-F0[0])/d,(p[1]-F0[1])/d],Fs=2*Fn*(1+.3*(PIST.L1-d)/(PIST.L1-PIST.L0));
    return (p[0]*u[1]-p[1]*u[0])*Fs/100-kg*9.81*L/200*Math.sin(t);};
  const Fn=FUERZAS.find(F=>torque(F,max-1)>=kg*9.81*L/200*Math.sin((max-1)*Math.PI/180)*.1)||FUERZAS[FUERZAS.length-1];
  let suelta=0;for(let d=0;d<=max;d++)if(torque(Fn,d)<0)suelta=d+1;else break;/* hasta acá la hoja vuelve sola a cerrarse */
  /* transformación de la hoja */
  const ang=Math.min(o.ang||0,max)*Math.PI/180,M4=new THREE.Matrix4().makeTranslation(0,hz,hy).multiply(new THREE.Matrix4().makeRotationX(-out*ang)).multiply(new THREE.Matrix4().makeTranslation(0,-hz,-hy));
  const Y=w=>hy+out*w;/* w: hacia afuera desde el plano de la bisagra (negativo, hacia adentro) */
  const bw=(xa,xb,za,zz,wa,wb)=>{const ya=Y(wa),yb=Y(wb);return box(xa,xb,za,zz,Math.min(ya,yb),Math.max(ya,yb));};
  const H=(g)=>g.applyMatrix4(M4);
  const hoja=[],vidrio=[],herraje=[],herrajeF=[],piston=[],tope=[];/* herraje: se mueve con la hoja; herrajeF: fijo al marco */
  /* hoja: esquinas a rebajo simple (Maxi 2/12) */
  /* Maxi 2/12: esquinas a rebajo simple: travesaños pasantes con un rebaje de f/2 de alto por f de largo en cada punta, en todo el fondo; montantes con corte recto, entre los rebajes *//* Maxi 2/12: cada pieza por separado (para el despiece en 3D): piezas.ta (travesaño de arriba), tb (de abajo), mi y md (montantes), cv (contravidrios) */
  const piezas={ta:[H(bw(x0,x1,hz-f/2,hz,-D,0)),H(bw(x0+f,x1-f,hz-f,hz-f/2,-D,0))],tb:[H(bw(x0,x1,zb,zb+f/2,-D,0)),H(bw(x0+f,x1-f,zb+f/2,zb+f,-D,0))],mi:[H(bw(x0,x0+f,zb+f/2,hz-f/2,-D,0))],md:[H(bw(x1-f,x1,zb+f/2,hz-f/2,-D,0))],cv:[]};
  hoja.push(...piezas.ta,...piezas.tb,...piezas.mi,...piezas.md);
  /* vidrio laminado 3+3 en galce de 1,0 × 1,8 desde adentro; contravidrio de 1,2 × 1,8 */
  const wg=o.wg??-D+1.8;/* cara de afuera del vidrio, medida desde la cara de afuera de la hoja */vidrio.push(H(bw(x0+f-1,x1-f+1,zb+f-1,hz-f+1,wg-.64,wg)));
  const cv=[[x0+f,x0+f+1.2,zb+f,hz-f],[x1-f-1.2,x1-f,zb+f,hz-f],[x0+f+1.2,x1-f-1.2,hz-f-1.2,hz-f],[x0+f+1.2,x1-f-1.2,zb+f,zb+f+1.2]];
  for(const [xa,xb,za,zz] of cv){const g=H(bw(xa,xb,za,zz,-D,wg-.64));hoja.push(g);piezas.cv.push(g);}
  /* bisagra piano inox: ala fija sobre el marco (arriba del eje), ala móvil sobre la hoja, y el nudo */
  herrajeF.push(bw(x0+1,x1-1,hz,hz+3.2,0,.15),rod([x0+1,hz,Y(.3)],[x1-1,hz,Y(.3)],.35,8));herraje.push(H(bw(x0+1,x1-1,hz-3.2,hz,0,.15)));
  /* cierres: dos fallebas de leva en el travesaño de abajo, a un cuarto de cada punta; contracierre en el marco */
  const cre=o.cierre==='cremona',xt=[x0+12,x1-12],xmid=(x0+x1)/2,tw0=(o.tope&&o.tope.ancho)??1.2,zc0=zb+tw0+.3,wt=o.tope&&o.tope.fondo?-D-o.tope.fondo:-D-1.2;
  if(cre){/* cremona: manija al centro del travesaño de abajo, varilla por la cara de adentro, una traba en cada punta contra el listón de tope de abajo */
    herraje.push(H(bw(xmid-2,xmid+2,zc0,zc0+7,-D-1.5,-D)),H(bw(xmid-.7,xmid+.7,zc0+1,zc0+11,-D-3,-D-1.5)),H(bw(xt[0],xt[1],zc0+2.6,zc0+3.4,-D-.9,-D-.1)));
    for(const g of [xt[0]+(xmid-xt[0])/2,xmid+(xt[1]-xmid)/2])herraje.push(H(bw(g-1,g+1,zc0+2,zc0+4,-D-1.1,-D)));
    for(const x of xt){herraje.push(H(bw(x-1.5,x+1.5,zc0,zc0+4,wt-.9,-D)));if(o.tope)herrajeF.push(bw(x+(x<xmid?1.6:-4.6),x+(x<xmid?4.6:-1.6),zb,zc0+1.5,wt-.6,wt));}}
  else for(const xc of [x0+B/4,x1-B/4]){herraje.push(H(bw(xc-1.5,xc+1.5,zb+1,zb+4.5,-D-1,-D)),H(bw(xc-.5,xc+.5,zb+2,zb+3,-D-4,-D-1)));if(o.tope)herrajeF.push(bw(xc-2,xc+2,zb-1.5,zb-.3,-D-1,-D-.2));}
  /* pistones: el cuerpo va del lado de la hoja y el vástago hacia abajo, al punto fijo */
  const xs=o.xPist!=null?[x0+o.xPist,x1-o.xPist]:[x0+f/2+.5,x1-f/2-.5];
  for(const xp of xs){const pf=new THREE.Vector3(xp,hz-a,Y(-c)),ph=new THREE.Vector3(xp,hz-r,Y(-c)).applyMatrix4(M4),dir=pf.clone().sub(ph),len=dir.length();dir.normalize();
    const pc=ph.clone().add(dir.clone().multiplyScalar(Math.min(PIST.cuerpo,len-2)));
    piston.push(rod(ph.toArray(),pc.toArray(),PIST.dc/2,10),rod(pc.toArray(),pf.toArray(),PIST.dv/2,8));
    /* soportes: ángulo de 2 mm con perno de bola M8 — en la hoja, en la cara de adentro del montante; el fijo, en la cara de adentro del marco */
    herraje.push(H(bw(xp-1.5,xp+1.5,hz-r-2.5,hz-r+2.5,-c-.8,-D)));
    if(o.cPist!=null){const izq=xp<(x0+x1)/2;/* placa de 2 mm atornillada al canto de adentro del marco (y del tope), con el perno de bola en su punta */
      herrajeF.push(bw(izq?x0-4.3:xp-1.5,izq?xp+1.5:x1+4.3,hz-a-3,hz-a+3,-cM-.25,-cM),bw(xp-1.5,xp+1.5,hz-a-2.5,hz-a+2.5,-c-.8,-cM-.25));}
    else herrajeF.push(bw(xp-1.5,xp+1.5,hz-a-2.5,hz-a+2.5,-c-.8,-cM));}
  /* tope del marco con burlete EPDM tipo D de 9 × 7 */
  if(o.tope){const t0=o.tope.z0,tw=o.tope.ancho??1.2,wa=o.tope.fondo?-D-o.tope.fondo:-(o.cMarco??D+.5),wb=-D;
    for(const g of [bw(x0-.3,x0-.3+tw+.3,t0,hz,wa,wb),bw(x1+.3-tw-.3,x1+.3,t0,hz,wa,wb),bw(x0-.3,x1+.3,t0,t0+tw+.3,wa,wb)])tope.push(g);
    herrajeF.push(bw(x0-.3+tw,x0-.3+tw+.9,t0+tw,hz,wb,wb+.7),bw(x1+.3-tw-.9,x1+.3-tw,t0+tw,hz,wb,wb+.7),bw(x0-.3+tw,x1+.3-tw,t0+tw,t0+tw+.9,wb,wb+.7));}
  const k1=v=>(Math.round(v*10)/10).toLocaleString('es-AR');
  const spec={
    hoja:`Hoja de ${k1(B)} × ${k1(L)} cm. Perfiles de ${MAD.nom} macizo cepillado de ${k1(f*10)} × ${k1(D*10)} mm (${MAD.perfil}), sin nudos, secado a 12 %. Esquinas a rebajo simple: los travesaños de arriba y de abajo pasan enteros y llevan en cada punta un rebaje de ${k1(f*10/2)} mm de profundidad × ${k1(f*10)} mm de largo (19 × 38 en un 2″ cepillado) en todo el fondo de la pieza; los montantes, con corte recto y sin rebaje, apoyan en el fondo del rebaje y traban contra el hombro. 3 tornillos 5 × 70 por esquina desde la cara de afuera del travesaño hacia la testa del montante: a 20 mm de cada canto y uno al centro, alineados a 19 mm de la punta, cabeza fresada al ras; con cola PU D4. Galce para el vidrio de 10 × 18 mm por adentro. Abajo, ranura goterón de 8 × 8 mm a 15 mm de la cara de afuera. Peso: ${k1(kg)} kg (vidrio ${k1(kgV)} + madera ${k1(kgM)}).`,
    vidrio:`Laminado 3+3 incoloro (6,4 mm, 15 kg/m²; obligatorio porque la hoja abierta queda sobre gente), ${k1(B-2*f+2)} × ${k1(L-2*f+2)} cm. Calzos de EPDM de 3 mm en los cuartos de abajo; silicona neutra en las dos caras; contravidrio de ${MAD.nom} de 12 × 18 mm por adentro con tornillos inox 3 × 25 cada 20 cm (se cambia el vidrio sin desmontar la hoja).`,
    bisagra:`Bisagra piano continua de acero inoxidable 304, 1,5 mm, alas de 32 + 32 mm, de ${k1(B-2)} cm de largo, en la cara de afuera: un ala en el marco y otra en la hoja, nudo hacia afuera, tornillos inox cabeza fresada 4 × 25 cada 10 cm (alternados). Queda bajo el alero; el canto de arriba del marco lleva tapajunta de chapa negra plegada sobre el nudo.`,
    piston:`2 pistones a gas 10/22 (vástago Ø10, cuerpo Ø22), 550 mm extendido, 350 cerrado, carrera 200, de ${Fn} N cada uno, con rótulas M8 y pernos de bola de Ø10. Se colocan con el vástago hacia abajo. Por adentro, uno en cada montante a ${k1(xs[0]-x0)} cm del canto, en un plano ${k1(c)} cm por dentro del eje de la bisagra. Punto de la hoja: ${k1(r)} cm debajo del eje, en un ángulo de chapa de 2 mm en la cara de adentro del montante. Punto fijo: ${k1(a)} cm debajo del eje, ${o.cPist!=null?'en una placa de chapa de 2 mm de 6 × '+k1(xs[0]-x0+5.8)+' cm atornillada con 3 tornillos 5 × 50 al canto de adentro del marco (y del listón de tope), con el perno de bola en la punta':'en un ángulo de chapa de 2 mm en la cara de adentro del marco'}. Con esta geometría la hoja abre hasta ${max}°; hasta los ${suelta}° vuelve sola a cerrarse y desde ahí se abre sola y queda abierta.`,
    cierre:cre?`Cremona de aplicar: una manija al centro del travesaño de abajo, por adentro, a ${k1(B/2)} cm de cada punta; mueve una varilla que corre por la cara de adentro del travesaño (guías cada ~${k1((xt[1]-xt[0])/4)} cm) y traba las dos puntas a la vez, a 12 cm de cada canto, en contracierres atornillados al listón de tope de abajo. Largo de la varilla: ${k1(xt[1]-xt[0])} cm. Al trabar, aprieta la hoja contra el burlete.`:`2 fallebas de leva (cierre de presión) en la cara de adentro del travesaño de abajo, a ${k1(B/4)} cm de cada punta, con contracierre en el marco. Cierran contra el burlete.`,
    marco:o.marcoTxt||`Marco de roble con tope de 12 mm por adentro y burlete EPDM tipo D de 9 × 7 mm en todo el perímetro; luz de 3 mm entre hoja y marco. Travesaño de abajo del vano con pendiente de 10° hacia afuera y goterón.`};
  const info=Object.values(spec).join(' ');
  return {hoja,piezas,vidrio,herraje,herrajeF,piston,tope,info,spec,max,kg,Fn,a,r};}

/* Hoja proyectante con 2 compases de fricción y 2 pistones (Maxi 01/12: «Compás + pistón»).
   o.x0/x1: cantos de la hoja (vano libre menos o.compas.luz por lado); o.hz: canto de arriba de la hoja cerrada; o.hy: cara de afuera. */
function proyectanteCompas(geo,THREE,o){const {box,rod}=geo,K=o.compas;
  const f=o.f??5.5,D=o.D??4.5,out=o.out??1,x0=o.x0,x1=o.x1,zb=o.zb,hz=o.hz,hy=o.hy,B=x1-x0,L=hz-zb,luz=K.luz??1.3;
  const Ls=K.Ls??40,cc=K.c??0.4*Ls,max=K.tope??40,wp=-D/2;/* el compás se atornilla al canto de la hoja, en la mitad de su espesor */
  const wq=K.wq??-5.5;/* plano de los pistones respecto del eje del compás (negativo: hacia adentro) */
  const a=K.a??Math.round(.908*L),r=K.r??Math.round(.437*L);
  const MAD={nom:'roble',dens:750,perfil:'de tirante de 2½″ × 2″',...(o.madera||{})};
  const vidA=(B-2*f+2)*(L-2*f+2)/1e4,kgV=vidA*15,kgM=(2*(B+L)-4*f)*f*D/1e6*MAD.dens,kg=kgV+kgM;
  const Y=w=>hy+out*w,py=Y(wp);
  const bw=(xa,xb,za,zz,wa,wb)=>{const ya=Y(wa),yb=Y(wb);return box(xa,xb,za,zz,Math.min(ya,yb),Math.max(ya,yb));};
  /* pistón: largo y momento que da; gravedad: momento del centro de la hoja; todo por unidad de giro */
  const sB=t=>compasBaja(t,Ls,cc),Q=t=>[wq*Math.cos(t)+r*Math.sin(t),-sB(t)+wq*Math.sin(t)-r*Math.cos(t)],F0=[wq,-a];
  const len=t=>{const q=Q(t);return Math.hypot(q[0]-F0[0],q[1]-F0[1]);},zc=t=>-sB(t)-L/2*Math.cos(t);
  const mom=(Fn,deg)=>{const t=deg*Math.PI/180,dt=1e-4,dl=(len(t+dt)-len(t-dt))/(2*dt),dz=(zc(t+dt)-zc(t-dt))/(2*dt),l=len(t);
    const Fp=Fn?2*Fn*(1+.3*(PIST.L1-l)/(PIST.L1-PIST.L0)):0;return {g:kg*9.81*dz/100,p:Fp*dl/100};};
  const brazo=deg=>{const t=deg*Math.PI/180,dt=1e-4,yb=t=>L*Math.sin(t),zb2=t=>-sB(t)-L*Math.cos(t);return Math.hypot((yb(t+dt)-yb(t-dt))/(2*dt),(zb2(t+dt)-zb2(t-dt))/(2*dt))/100;};
  /* el pistón más fuerte que en ningún ángulo empuja la hoja más que su peso: el compás la sostiene donde se la deje */
  const ok=Fn=>{for(let d=0;d<=max;d++){const m=mom(Fn,d);if(m.p>m.g+1e-6)return false;}return true;};
  const Fn=[...FUERZAS_C].reverse().find(ok)||FUERZAS_C[0];
  const kgf=(Fn,deg)=>{const m=mom(Fn,deg);return (m.g-m.p)/brazo(deg)/9.81;};
  const sost={sin:kg*9.81*L/200*Math.sin(max*Math.PI/180)/(L/100)/9.81,solo:kgf(0,max),con:kgf(Fn,max)};
  const l0=len(0),lM=len(max*Math.PI/180),cierra=-mom(Fn,0).p/(L/100)/9.81;/* cerrada, el pistón la tira hacia adentro (kgf en el canto de abajo) */
  const ang=Math.min(o.ang||0,max)*Math.PI/180,M4=compasMatriz(THREE,ang,{Ls,c:cc,hz,py,out});
  const H=g=>g.applyMatrix4(M4);
  const hoja=[],vidrio=[],herraje=[],herrajeF=[],piston=[],tope=[];
  /* Maxi 2/12: esquinas a rebajo simple: travesaños pasantes con un rebaje de f/2 de alto por f de largo en cada punta, en todo el fondo; montantes con corte recto, entre los rebajes */hoja.push(H(bw(x0,x1,hz-f/2,hz,-D,0)),H(bw(x0+f,x1-f,hz-f,hz-f/2,-D,0)),H(bw(x0,x1,zb,zb+f/2,-D,0)),H(bw(x0+f,x1-f,zb+f/2,zb+f,-D,0)),H(bw(x0,x0+f,zb+f/2,hz-f/2,-D,0)),H(bw(x1-f,x1,zb+f/2,hz-f/2,-D,0)));
  const wg=o.wg??-D+1.8;vidrio.push(H(bw(x0+f-1,x1-f+1,zb+f-1,hz-f+1,wg-.64,wg)));
  const cv=[[x0+f,x0+f+1.2,zb+f,hz-f],[x1-f-1.2,x1-f,zb+f,hz-f],[x0+f+1.2,x1-f-1.2,hz-f-1.2,hz-f],[x0+f+1.2,x1-f-1.2,zb+f,zb+f+1.2]];
  for(const [xa,xb,za,zz] of cv)hoja.push(H(bw(xa,xb,za,zz,-D,wg-.64)));
  /* compases: riel fijo al marco en la luz lateral, brazo de la hoja atornillado al canto, brazo de unión (se ve en «pistones y compases») */
  const t=ang,sNow=sB(t);
  for(const [xa,xb] of [[x0-luz+.1,x0-.1],[x1+.1,x1+luz-.1]]){
    herrajeF.push(bw(xa,xb,hz-Ls,hz,wp-1,wp+1));/* riel de inox */
    herraje.push(H(bw(xa,xb,hz-Ls,hz,wp-.8,wp+.8)));/* brazo de la hoja */
    const xm=(xa+xb)/2,pf=[xm,hz-Ls,Y(wp)],pc=[xm,hz-sNow-cc*Math.cos(t),Y(wp+cc*Math.sin(t))];piston.push(rod(pf,pc,.6,8));}
  /* cierre: cremona (Maxi 01/12) — manija al centro del travesaño de abajo, varilla por la cara de adentro y una traba en cada punta
     que engancha en un contracierre atornillado al listón de tope de abajo; o (o.cierre!=='cremona') dos fallebas de leva */
  const cre=o.cierre==='cremona',xt=[x0+12,x1-12],xmid=(x0+x1)/2;
  /* todo por encima del listón de tope de abajo (que pisa la hoja hasta zb+tw): el marco tiene 15 de fondo y no deja colgar nada debajo */
  const tw0=(o.tope&&o.tope.ancho)??1.2,zc0=zb+tw0+.3,wt=o.tope&&o.tope.fondo?-D-o.tope.fondo:-D-1.2;
  if(cre){herraje.push(H(bw(xmid-2,xmid+2,zc0,zc0+7,-D-1.5,-D)),H(bw(xmid-.7,xmid+.7,zc0+1,zc0+11,-D-3,-D-1.5)),H(bw(xt[0],xt[1],zc0+2.6,zc0+3.4,-D-.9,-D-.1)));
    for(const g of [xt[0]+(xmid-xt[0])/2,xmid+(xt[1]-xmid)/2])herraje.push(H(bw(g-1,g+1,zc0+2,zc0+4,-D-1.1,-D)));
    for(const x of xt){herraje.push(H(bw(x-1.5,x+1.5,zc0,zc0+4,wt-.9,-D)));/* traba: gancho que pasa por delante del tope */
      if(o.tope)herrajeF.push(bw(x+(x<xmid?1.6:-4.6),x+(x<xmid?4.6:-1.6),zb,zc0+1.5,wt-.6,wt));}}/* contracierre sobre la cara de adentro del tope */
  else for(const xc of [x0+B/4,x1-B/4]){herraje.push(H(bw(xc-1.5,xc+1.5,zb+1,zb+4.5,-D-1,-D)),H(bw(xc-.5,xc+.5,zb+2,zb+3,-D-4,-D-1)));if(o.tope)herrajeF.push(bw(xc-2,xc+2,zb-1.5,zb-.3,-D-1,-D-.2));}
  /* pistones: en un plano |wq| por dentro del eje del compás, a 3,5 del canto (libra el listón de tope) */
  const xs=[x0+3.5,x1-3.5];
  for(const xp of xs){const pf=new THREE.Vector3(xp,hz-a,Y(wp+wq)),ph=new THREE.Vector3(xp,hz-r,Y(wp+wq)).applyMatrix4(M4),dir=pf.clone().sub(ph),ln=dir.length();dir.normalize();
    const pc=ph.clone().add(dir.clone().multiplyScalar(Math.min(PIST.cuerpo,ln-2)));
    piston.push(rod(ph.toArray(),pc.toArray(),PIST.dc/2,10),rod(pc.toArray(),pf.toArray(),PIST.dv/2,8));
    herraje.push(H(bw(xp-1.5,xp+1.5,hz-r-2.5,hz-r+2.5,wp+wq-.8,-D)));/* escuadra en la cara de adentro del montante */
    const izq=xp<(x0+x1)/2;herrajeF.push(bw(izq?x0-luz:xp-1.5,izq?xp+1.5:x1+luz,hz-a-2.5,hz-a+2.5,wp+wq-.8,wp+wq+.8));}/* escuadra fija al costado del marco */
  /* listón de tope en los 4 lados (sin bisagra, la hoja también cierra arriba) con burlete EPDM tipo D */
  if(o.tope){const t0=o.tope.z0,tw=o.tope.ancho??1.2,wa=o.tope.fondo?-D-o.tope.fondo:-(o.cMarco??D+.5),wb=-D,xl=x0-luz,xr=x1+luz,zt=hz+(o.tope.zArriba??.3);
    tope.push(bw(xl,x0+tw,t0,zt,wa,wb),bw(x1-tw,xr,t0,zt,wa,wb),bw(xl,xr,t0,t0+tw+.3,wa,wb),bw(xl,xr,zt-tw-.3,zt,wa,wb));
    herrajeF.push(bw(x0+tw-.9,x0+tw,zb+tw,hz-tw,wb,wb+.7),bw(x1-tw,x1-tw+.9,zb+tw,hz-tw,wb,wb+.7),bw(x0+tw,x1-tw,zb+tw-.9,zb+tw,wb,wb+.7),bw(x0+tw,x1-tw,hz-tw,hz-tw+.9,wb,wb+.7));}
  const k1=v=>(Math.round(v*10)/10).toLocaleString('es-AR');
  const spec={
    hoja:`Hoja de ${k1(B)} × ${k1(L)} cm. Perfiles de ${MAD.nom} macizo cepillado de ${k1(f*10)} × ${k1(D*10)} mm (${MAD.perfil}), sin nudos, secado a 12 %. Esquinas a rebajo simple: travesaños pasantes con un rebaje de ${k1(f*10/2)} × ${k1(f*10)} mm en cada punta, en todo el fondo; montantes con corte recto apoyados en el rebaje. 3 tornillos 5 × 70 por esquina desde la cara de afuera del travesaño (a 20 mm de cada canto y al centro, a 19 mm de la punta), cabeza fresada al ras; con cola PU D4. Galce para el vidrio de 10 × 18 mm por adentro. Abajo, ranura goterón de 8 × 8 mm a 15 mm de la cara de afuera. Luz de ${k1(luz*10)} mm a cada costado para los compases. Peso: ${k1(kg)} kg (vidrio ${k1(kgV)} + madera ${k1(kgM)}).`,
    vidrio:`Laminado 3+3 incoloro (6,4 mm, 15 kg/m²; obligatorio porque la hoja abierta queda sobre gente), ${k1(B-2*f+2)} × ${k1(L-2*f+2)} cm. Calzos de EPDM de 3 mm en los cuartos de abajo; silicona neutra en las dos caras; contravidrio de ${MAD.nom} de 12 × 18 mm por adentro con tornillos inox 3 × 25 cada 20 cm (se cambia el vidrio sin desmontar la hoja).`,
    compas:`2 compases de fricción de acero inoxidable para proyectante («brazo de proyección», hojas de ${Math.ceil(kg/5)*5} kg o más), uno por costado, de ~${k1(Ls)} cm, con tope de apertura a ${max}°. El riel va atornillado al costado del marco y el brazo al canto de la hoja, en la mitad de su espesor, en la luz de ${k1(luz*10)} mm. Al abrir, el canto de arriba de la hoja baja ${k1(sB(max*Math.PI/180))} cm. La fricción la deja quieta en cualquier ángulo; sola, sostenerla abierta a ${max}° pide ${k1(sost.solo)} kg en el canto de abajo. Las medidas finales (luz, largo, tornillos) se ajustan al dibujo del compás que se compre.`,
    piston:`2 pistones a gas 10/22 (vástago Ø10, cuerpo Ø22), 550 mm extendido, 350 cerrado, de ${Fn} N cada uno, con rótulas M8 y pernos de bola. Alivian el peso; el compás la sostiene. Por adentro, a ${k1(xs[0]-x0)} cm de cada canto, en un plano ${k1(-(wp+wq))} cm por dentro de la cara de afuera. Punto de la hoja: escuadra de chapa de 2 mm en la cara de adentro del montante, a ${k1(r)} cm debajo del canto de arriba. Punto fijo: escuadra de chapa de 2 mm atornillada al costado del marco, a ${k1(a)} cm debajo del canto de arriba de la hoja cerrada. Largo del pistón: ${k1(l0)} cm cerrada, ${k1(lM)} cm a ${max}°. Sostenerla abierta a ${max}°: ${k1(Math.max(0,sost.con))} kg (con bisagra sin ayuda serían ${k1(sost.sin)} kg). Cerrada, el pistón la tira hacia adentro (${k1(Math.max(0,cierra))} kg).`,
    cierre:cre?`Cremona de aplicar (Maxi 01/12): una manija al centro del travesaño de abajo, por adentro, a ${k1(B/2)} cm de cada punta; mueve una varilla que corre por la cara de adentro del travesaño (guías cada ~${k1((xt[1]-xt[0])/4)} cm) y traba las dos puntas a la vez, a 12 cm de cada canto, en contracierres atornillados al listón de tope de abajo. Largo de la varilla: ${k1(xt[1]-xt[0])} cm. Al trabar, aprieta la hoja contra el burlete.`:`2 fallebas de leva (cierre de presión) en la cara de adentro del travesaño de abajo, a ${k1(B/4)} cm de cada punta, con contracierre en el marco. Cierran contra el burlete.`,
    marco:o.marcoTxt||`Marco con tope por adentro en los 4 lados y burlete EPDM tipo D de 9 × 7 mm.`};
  const info=Object.values(spec).join(' ');
  return {hoja,vidrio,herraje,herrajeF,piston,tope,info,spec,max,kg,Fn,a,r,compas:{Ls,c:cc,hz,py,out},sost,cierra};}
