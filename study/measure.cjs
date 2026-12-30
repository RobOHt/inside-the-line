// Draw every outline of the sample with the mouse in the real FreehandRoi tool of build A
// (their master), then let the other builds read the same points:
// U is their master with upstream's 2020 commit, B adds the vertex fix, C also reads pixel centres. usage: measure.cjs <site> <out.json> [limit] [seed] [view]
const {webkit}=require(process.env.PLAYWRIGHT||'playwright-core');
const http=require('http'),fs=require('fs'),path=require('path');
const [,,site,out,limit,seed=0,view='fit']=process.argv,WORKERS=+process.env.WORKERS||6;
const srv=http.createServer((q,r)=>{const f=path.join(site,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('html')?'text/html':f.endsWith('js')?'text/javascript':'application/octet-stream'});r.end(b)})});
(async()=>{await new Promise(k=>srv.listen(0,k));const base='http://localhost:'+srv.address().port;
const meta=JSON.parse(fs.readFileSync(site+'/raw/meta.json')).slice(0,+limit||1e9);let next=0;const rows=[];const t0=Date.now();
await Promise.all([...Array(WORKERS)].map(async()=>{const b=await webkit.launch();
  const open=async v=>{const p=await b.newPage({viewport:{width:768,height:768}});p.on('pageerror',e=>console.log(v,'pageerror',e.message.slice(0,200)));await p.goto(base+'/draw.html?v='+v+'&seed='+seed+'&view='+view);return p};
  const B=await open('B'),U=await open('U'),C=await open('C'),A=await open('A');
  while(next<meta.length){const m=meta[next++];
    const path=await A.evaluate(m=>show(m,scaleOf(m)),m);
    await A.mouse.move(...path[0]);await A.mouse.down();const t1=Date.now();
    // a hand lets go close to where it began, not on the very pixel: stop 3 canvas px short
    const o=path[0],ring=path.slice(1);while(ring.length&&Math.hypot(ring.at(-1)[0]-o[0],ring.at(-1)[1]-o[1])<3)ring.pop();
    const l=ring.at(-1),D=Math.hypot(l[0]-o[0],l[1]-o[1]),end=[Math.round(o[0]+(l[0]-o[0])*3/D),Math.round(o[1]+(l[1]-o[1])*3/D)];
    for(const q of [...ring,end])await A.mouse.move(...q);
    // the library calls a press shorter than 200 ms a click, and no hand draws that fast
    await A.waitForTimeout(Math.max(0,230-(Date.now()-t1)));
    await A.mouse.up();
    const a=await A.evaluate(()=>read());
    const row={i:m.i,scale:await A.evaluate(m=>scaleOf(m),m),pid:m.pid,flipped:m.iop[0]<0,vertices:m.pts.length,spacing:m.spacing,A:a};
    if(!a.error){row.B=await B.evaluate(([m,p])=>given(m,p,scaleOf(m)),[m,a.points]);row.U=await U.evaluate(([m,p])=>given(m,p,scaleOf(m)),[m,a.points]);row.C=await C.evaluate(([m,p])=>given(m,p,scaleOf(m)),[m,a.points]);
      row.A2=await A.evaluate(([m,p])=>given(m,p,scaleOf(m)),[m,a.points])}
    else await A.reload();
    rows.push(row)}
  await b.close()}));
rows.sort((a,b)=>a.i-b.i);fs.writeFileSync(out,JSON.stringify(rows));console.log(rows.length,'rows',rows.filter(r=>r.A.error).length,'not completed',((Date.now()-t0)/1e3).toFixed(0)+'s');srv.close()})();
