// Every flow of the page, with real mouse, touch and keys. usage: uat.cjs <url> [screenshot dir]
const {webkit,devices}=require(process.env.PLAYWRIGHT||'playwright-core');
const url=process.argv[2],shots=process.argv[3];let bad=0;const ok=(n,c,x='')=>{console.log(c?'ok  ':'FAIL',n,x);if(!c)bad++};
const num=t=>+t.replace('−','-').replace(/,/g,'');
async function run(name,opt){const b=await webkit.launch(),x=await b.newContext(opt),p=await x.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));p.on('response',r=>r.status()>=400&&errs.push(r.status()+' '+r.url()));
 await p.goto(url);await p.waitForSelector('body[data-ready]');const phone=!!opt.hasTouch;
 const stats=()=>p.$$eval('#stats tbody td',t=>Object.fromEntries(t.map(e=>[e.dataset.k+e.dataset.key,e.textContent]))),mapDone=()=>p.waitForSelector('#map[data-ready="1"]',{timeout:20000});
 const tap=async s=>phone?p.tap(s):p.click(s);
 const n=await p.$$eval('#case option',o=>o.length);
 for(let i=0;i<n;i++){await p.selectOption('#case',String(i));await p.waitForTimeout(350);const s=await stats();const m=await p.evaluate(()=>['A','B','C'].map(k=>masks[k].size));
  ok(name+' case '+i+' shown pixels equal the reported count',['A','B','C'].every((k,j)=>m[j]===num(s[k+'count'])),m+' mean '+s.Amean+' / '+s.Bmean)}
 for(let k=0;k<6;k++){await p.evaluate(()=>{for(const v of ['1','4','2','5']){const c=$('case');c.value=v;c.dispatchEvent(new Event('change'))}});await p.waitForTimeout(260)}ok(name+' quick switching ends on the chosen scan',await p.evaluate(()=>image.imageId)==='case:5');
 await p.selectOption('#case','0');await p.waitForTimeout(300);if(shots)await p.screenshot({path:`${shots}/${name}-outline.png`});
 await p.waitForSelector('#map[data-ready="1"]');ok(name+' the share of wrong pixels matches the study',await p.evaluate(async()=>{const d=(await (await fetch('study.json')).json()).dots.find(d=>d[0]===cases[0].pid);return $('mapread').textContent.includes(Math.round(100*(d[6]+d[7])/(d[5]+d[7]))+'%')}),await p.textContent('#mapread'));
 await tap('.pick[data-b=C]');ok(name+' pixel centre column shows no wrong pixels',await p.evaluate(()=>{const c=$('marks'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return !d.some(v=>v)}));await tap('.pick[data-b=A]');
 await p.locator('#map').scrollIntoViewIfNeeded();await mapDone();const before=await stats(),box=await p.locator('#map').boundingBox();const at=[box.x+box.width*.8,box.y+box.height*.3];phone?await p.touchscreen.tap(...at):await p.mouse.click(...at);await mapDone();const after=await stats();
 ok(name+' moving right keeps the size, changes the count',after.Aarea===before.Aarea&&after.Acount!==before.Acount,before.Acount+' to '+after.Acount+' fixed '+after.Bcount);
 if(!phone){const c0=await p.evaluate(()=>middle(points)[0]);await p.focus('#map');await p.keyboard.press('ArrowLeft');ok(name+' arrow keys move it',Math.abs(await p.evaluate(()=>middle(points)[0])-c0+12)<.01)}
 await tap('#reset');await p.waitForTimeout(400);ok(name+' reset brings the outline back',(await stats()).Amean===before.Amean);
 // draw a loop
 await p.locator('#view').scrollIntoViewIfNeeded();await tap('#draw');ok(name+' drawing clears the table',Object.keys(await stats()).length===0);const v=await p.locator('#view').boundingBox();const pt=(a,r=.2)=>[v.x+v.width*(.5+r*Math.cos(a)),v.y+v.height*(.45+r*Math.sin(a))];
 if(!phone){await p.mouse.move(...pt(0));await p.mouse.down();for(let a=.12;a<6.24;a+=.12){await p.mouse.move(...pt(a));await p.waitForTimeout(5)}await p.mouse.up();await p.waitForTimeout(300)}
 else{for(let k=0;k<8;k++){await p.touchscreen.tap(...pt(k*Math.PI/4));await p.waitForTimeout(400)}await p.touchscreen.tap(...pt(0));await p.waitForTimeout(700)}
 const own=await stats();ok(name+' own contour is read',!!own.Amean,own.Amean+' / '+own.Bmean+' / '+own.Cmean+' px '+own.Acount+' '+own.Bcount);if(shots)await p.screenshot({path:`${shots}/${name}-own.png`});
 if(phone){await tap('#draw');const w=await p.evaluate(async()=>{const r=$('view').getBoundingClientRect(),c=el.querySelector('canvas');
   const fire=(k,x,y)=>{const t={identifier:1,target:c,clientX:x,clientY:y,pageX:x+scrollX,pageY:y+scrollY,screenX:x,screenY:y};const on=k==='touchend'?[]:[t];const e=new Event(k,{bubbles:true,cancelable:true});for(const [n,v] of [['touches',on],['targetTouches',on],['changedTouches',[t]]])Object.defineProperty(e,n,{value:v});c.dispatchEvent(e);
     const pk={touchstart:'pointerdown',touchmove:'pointermove',touchend:'pointerup'}[k];c.dispatchEvent(new PointerEvent(pk,{bubbles:true,pointerId:1,pointerType:'touch',clientX:x,clientY:y,buttons:k==='touchend'?0:1,isPrimary:true}))};
   const q=a=>[r.left+r.width*(.5+.2*Math.cos(a)),r.top+r.height*(.45+.2*Math.sin(a))];fire('touchstart',...q(0));for(let a=.1;a<6.1;a+=.1){await new Promise(k=>setTimeout(k,6));fire('touchmove',...q(a))}fire('touchend',...q(6.1));await new Promise(k=>setTimeout(k,500));return points&&points.length}).catch(e=>e.message);ok(name+' drawing with a finger',w>20,w)}
 for(let k=0;k<14;k++)await tap('#out');await tap('#draw');await p.waitForTimeout(100);if(!phone){await p.mouse.move(...pt(0));await p.mouse.down();for(let a=.1;a<6.2;a+=.1)await p.mouse.move(...pt(a));await p.waitForTimeout(240);await p.mouse.up();await p.waitForTimeout(400);const z=await p.evaluate(()=>[masks.B.size,masks.C.size,cornerstone.getViewport(el).scale]);ok(name+' zoomed out the fixed build finds what is inside',Math.abs(z[0]-z[1])/z[1]<.02,z);
  await p.click('#draw');await p.mouse.move(...pt(0));await p.mouse.down();await p.mouse.move(pt(0)[0]+1,pt(0)[1]);await p.waitForTimeout(240);await p.mouse.up();await p.waitForTimeout(150);ok(name+' a speck does not get stuck',await p.evaluate(()=>!tool._drawing))}
 else await tap('#reset');
 if(!phone){await p.click('#draw');await p.mouse.move(...pt(0));await p.mouse.down();for(let a=.1;a<14;a+=.2)await p.mouse.move(...pt(a,.1+.1*Math.abs(Math.sin(a*1.3))));await p.waitForTimeout(230);await p.mouse.up();await p.waitForTimeout(200);
  await p.click('#draw');await p.mouse.click(...pt(1));await p.waitForTimeout(250);await p.mouse.click(...pt(2));await p.waitForTimeout(250);await p.click('#reset');await p.waitForTimeout(400);ok(name+' giving up halfway is safe',(await stats()).Amean===before.Amean);
  await p.click('#draw');for(let k=0;k<6;k++){await p.mouse.click(...pt(k*Math.PI/3,.15));await p.waitForTimeout(260)}await p.mouse.click(...pt(0,.15));await p.waitForTimeout(400);ok(name+' click by click works',!!(await stats()).Amean);
  await p.click('#in');await p.click('#out')}
 await p.locator('#dots').scrollIntoViewIfNeeded();const q=await p.evaluate(()=>fetch('study.json').then(r=>r.json()).then(s=>s.dots[5]));await p.evaluate(()=>$('dots').scrollIntoView({block:'center'}));await p.waitForTimeout(200);const d=await p.locator('#dots').boundingBox();const dp=[d.x+q[1]/512*d.width,d.y+q[2]/512*d.height];phone?await p.touchscreen.tap(...dp):await p.mouse.move(...dp);ok(name+' a dot explains itself',await p.isVisible('#tip')&&(await p.innerText('#tip')).includes('Misses'));
 if(shots)await p.screenshot({path:`${shots}/${name}-results.png`});
 ok(name+' no sideways scroll',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));ok(name+' no errors',!errs.length,errs.join(' | ').slice(0,300));await b.close()}
Promise.all([run('desktop',{viewport:{width:1280,height:900}}),run('phone',{...devices['iPhone 13']})]).then(()=>{console.log(bad?bad+' failed':'all passed');process.exit(bad?1:0)});
