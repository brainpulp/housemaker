const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:800,height:600}});
await p.addInitScript(()=>{try{localStorage.clear();localStorage.setItem('carhue-calidad','minimo');}catch(e){}});
await p.goto('http://localhost:8765/carhue/_prueba.html#3d',{waitUntil:'networkidle',timeout:300000});
await p.waitForFunction(()=>window.__visor&&window.__visor.parts&&window.__visor.parts.length>100,null,{timeout:300000});await p.waitForTimeout(3000);
await p.evaluate(()=>window.__visor.setParams({dormers:'cg',vjN:'4'}));await p.waitForTimeout(5000);
const r=await p.evaluate(()=>{const v=window.__visor,T=v.THREE,o={};for(const q of v.parts){if(!/^(VJ\d|FRE)/.test(q.id)||q.grp.visible===false)continue;q.grp.updateMatrixWorld(true);const bs=[];q.grp.traverse(m=>{if(m.isMesh){const bb=new T.Box3().setFromObject(m);bs.push([bb.min.x,bb.min.y,bb.min.z,bb.max.x,bb.max.y,bb.max.z].map(x=>+x.toFixed(2)));}});o[q.id]=bs;}return o;});
require('fs').writeFileSync('/tmp/geo4.json',JSON.stringify(r));console.log(Object.keys(r).length);await b.close();})();
