/* Preferencias de luz persistentes (Maxi 4/12: «los settings de luz deben ser persistentes»).
   Los módulos siguen guardando en localStorage como siempre (sol, hora y fecha, luz realista, gráficos, tonos);
   además, acá se copian a la base del artifact, en la parte privada de cada persona (data/users/<id>/prefs),
   así sobreviven aunque el navegador o la app borren el localStorage, y valen en todos los dispositivos.
   Al cargar, lo guardado en la base gana: se escribe en localStorage y se avisa con el evento «hm-prefs»,
   que noche, luz, calidad, realismo y el panel de Luz escuchan para aplicarlo en vivo (con los valores en detail.v:
   un módulo puede volver a escribir su clave mientras otro aplica la suya).
   Sin base (vista previa local, visitante sin sesión) no cambia nada. */
const ES=k=>k==='carhue-sol'||k==='carhue-luz'||k==='carhue-calidad'||k.startsWith('hm-tintes2:');
let ref=null,listo=false,tm=0;
const leer=()=>{const v={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(ES(k))v[k]=localStorage.getItem(k);}}catch(e){}return v;};
const subir=()=>{if(!ref||!listo)return;clearTimeout(tm);tm=setTimeout(()=>{ref.set({v:leer(),ts:new Date().toISOString()}).catch(e=>console.warn('prefs',e));},1500);};
try{const S=Storage.prototype.setItem;if(!S.__hm){const W=function(k,val){S.call(this,k,val);if(this===window.localStorage&&ES(String(k)))subir();};W.__hm=true;Storage.prototype.setItem=W;}}catch(e){}
(async()=>{
  try{
    if(!(window.claude&&window.claude.use))return;
    const [db,u]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);if(!db||!u||!u.id)return;
    const id=await u.id();if(!id)return;
    ref=db.collection('data/users/'+id).doc('prefs');
    const snap=await ref.get();const rem=snap&&snap.exists?(snap.data()||{}).v||{}:null;
    if(rem){const loc=leer(),cambios=[];
      for(const [k,val] of Object.entries(rem))if(ES(k)&&typeof val==='string'&&loc[k]!==val){try{localStorage.setItem(k,val);}catch(e){}cambios.push(k);}
      listo=true;if(cambios.length)window.dispatchEvent(new CustomEvent('hm-prefs',{detail:{keys:cambios,v:rem}}));}
    else{listo=true;subir();}
  }catch(e){console.warn('prefs',e);listo=false;}
})();
export const prefsListas=()=>listo;
