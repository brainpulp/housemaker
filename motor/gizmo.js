/* Gizmo de mover y girar, el mismo para muebles y piezas de la casa (Maxi 29/11/2026: eligió la «tríada», como Onshape o Fusion).
   Un solo objeto chico en el centro de la base de lo elegido, que mide siempre lo mismo en pantalla: flecha roja x, flecha azul y (de planta),
   flecha verde alto (sólo piezas de la casa), un cuarto de aro naranja entre x e y para girar (sólo muebles) y un cuadradito amarillo para mover libre en planta.
   Las flechas siguen los ejes de la casa. Mientras se arrastra se muestra el delta en cm o en grados (Maxi 29/11/2026).
   Las medidas de la geometría están en píxeles de pantalla; escalar() la lleva a cm según la cámara. Cada malla lleva userData[tag] con
   'x', 'y', 'z' (alto), 'f' (libre) o 'r' (girar). */
const ROJO=0xd23b2a,AZUL=0x1f6fd1,VERDE=0x2f9e44,NARANJA=0xe08a1e,AMARILLO=0xd9a300;

export function triada(THREE,{tag='gz',orden=2002,alto=false,giro=true,planos=false}={}){
  const G=new THREE.Group();G.visible=false;const up=new THREE.Vector3(0,1,0);
  const mat=(c,op=.95)=>new THREE.MeshBasicMaterial({color:c,depthTest:false,depthWrite:false,transparent:true,opacity:op,side:THREE.DoubleSide});
  const invis=new THREE.MeshBasicMaterial({visible:false});
  const piezas={};
  const poner=(k,vis,hit)=>{const g=new THREE.Group();for(const o of vis){o.renderOrder=orden;o.userData[tag]=k;g.add(o);}for(const o of hit){o.material=invis;o.userData[tag]=k;g.add(o);}G.add(g);piezas[k]=g;return g;};
  const flecha=(k,c,dir)=>{const m=mat(c),L=88,hl=20;
    const sh=new THREE.Mesh(new THREE.CylinderGeometry(1.8,1.8,L-hl,8),m);sh.position.y=(L-hl)/2;
    const hd=new THREE.Mesh(new THREE.ConeGeometry(6.5,hl,14),m);hd.position.y=L-hl/2;
    const hit=new THREE.Mesh(new THREE.CylinderGeometry(9,9,L,6));hit.position.y=L/2;
    poner(k,[sh,hd],[hit]).quaternion.setFromUnitVectors(up,dir);};
  flecha('x',ROJO,new THREE.Vector3(1,0,0));flecha('y',AZUL,new THREE.Vector3(0,0,1));
  if(alto)flecha('z',VERDE,up.clone());
  {const sq=new THREE.Mesh(new THREE.PlaneGeometry(16,16).rotateX(-Math.PI/2),mat(AMARILLO,.85));sq.position.set(30,0,30);
    const hit=new THREE.Mesh(new THREE.PlaneGeometry(24,24).rotateX(-Math.PI/2));hit.position.copy(sq.position);poner('f',[sq],[hit]);}
  /* planos verticales (Taller, Maxi 13/12/2026: mover en dos ejes a la vez): 'fxz' = x y alto, 'fyz' = y de planta y alto */
  if(planos){const sq1=new THREE.Mesh(new THREE.PlaneGeometry(16,16),mat(AMARILLO,.85));sq1.position.set(30,30,0);const h1=new THREE.Mesh(new THREE.PlaneGeometry(24,24));h1.position.copy(sq1.position);poner('fxz',[sq1],[h1]);
    const sq2=new THREE.Mesh(new THREE.PlaneGeometry(16,16).rotateY(Math.PI/2),mat(AMARILLO,.85));sq2.position.set(0,30,30);const h2=new THREE.Mesh(new THREE.PlaneGeometry(24,24).rotateY(Math.PI/2));h2.position.copy(sq2.position);poner('fyz',[sq2],[h2]);}
  if(giro){const m=mat(NARANJA),R=60;const arc=new THREE.Mesh(new THREE.TorusGeometry(R,2.4,8,40,Math.PI/2).rotateX(Math.PI/2),m);
    const knob=new THREE.Mesh(new THREE.SphereGeometry(6,16,10),m);knob.position.set(R*Math.SQRT1_2,0,R*Math.SQRT1_2);
    const hit=new THREE.Mesh(new THREE.TorusGeometry(R,10,6,24,Math.PI/2).rotateX(Math.PI/2));poner('r',[arc,knob],[hit]);}
  /* lo lleva a pos con el tamaño de pantalla de siempre; tam: 1 = 100 % */
  const escalar=(camera,pos,altoPx,tam=1)=>{G.position.copy(pos);G.scale.setScalar(cmPorPx(camera,pos,altoPx)*tam);};
  return {G,piezas,escalar};
}

/* cuántos cm mide un píxel de pantalla a la altura de pos (perspectiva u ortogonal) */
export function cmPorPx(camera,pos,altoPx){const H=Math.max(1,altoPx);
  if(camera.isOrthographicCamera)return (camera.top-camera.bottom)/(camera.zoom||1)/H;
  return 2*camera.position.distanceTo(pos)*Math.tan(camera.fov*Math.PI/360)/H;}

/* textos del delta: «+35 cm», «−120 cm», «+30°» */
const signo=v=>v>0?'+':v<0?'−':'';
export const dcm=v=>`${signo(Math.round(v))}${Math.abs(Math.round(v))} cm`;
export const dgrados=d=>{let a=((d%360)+540)%360-180;if(a===-180)a=180;return `${signo(Math.round(a))}${Math.abs(Math.round(a))}°`;};
