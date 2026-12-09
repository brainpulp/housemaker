const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:800,height:600}});
await p.addInitScript(()=>{try{localStorage.clear();localStorage.setItem('carhue-calidad','minimo');}catch(e){}});
await p.goto('http://localhost:8765/carhue/_prueba.html#3d',{waitUntil:'networkidle',timeout:300000});await p.waitForFunction(()=>window.__visor&&window.__visor.parts&&window.__visor.parts.length>100,null,{timeout:300000});await p.waitForTimeout(3000);
await p.evaluate(()=>window.__visor.setParams({dormers:'cg',vjN:'4'}));await p.waitForTimeout(5000);
const r=await p.evaluate(()=>window.__visor.parts.filter(q=>/^(VJ\d|FRE)/.test(q.id)&&q.grp.visible!==false).map(q=>({id:q.id,nm:q.nombre||q.nm||q.name,info:q.info})));
require('fs').writeFileSync('/tmp/desp4.json',JSON.stringify(r,null,1));console.log(r.length);await b.close();})();
