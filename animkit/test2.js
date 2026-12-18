const {chromium}=require('playwright');const path=require('path');let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:640}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'player-demo.html'));await p.waitForTimeout(400);
let s=await p.evaluate(()=>P.state);
ok(s.playing&&await p.$eval('.ak-pill .ak-btn:nth-child(2)',x=>x.textContent)==='❚❚','1.2 a opens playing, button shows pause sign');
ok(s.speed===1&&s.pause===2000,'1.2 d speed starts 1x; pause starts 2 s');
ok(await p.$eval('.ak-ttl',x=>x.textContent)==='Part 1 await in JavaScript','1.2 b4 part title in the top bar');
ok((await p.$$eval('.ak-top .ak-btn',a=>a.map(x=>x.textContent))).join(' ')==='← Map − + ↻','1.2 b/b2/c2 top bar: Map first, then − + and Reload, no Center');
ok(await p.$eval('.ak-bottom',x=>x.getClientRects().length>0&&getComputedStyle(x).display!=='none'),'1.2 b3 player at the bottom is shown');
const bb=await p.evaluate(()=>{const l=document.querySelector('.ak-line').getBoundingClientRect(),q=document.querySelector('.ak-pill').getBoundingClientRect();return l.bottom<=q.top});
ok(bb,'b3g progress line sits above the controls, not lowest');
await p.keyboard.press('Space');s=await p.evaluate(()=>P.state);ok(!s.playing&&await p.$eval('.ak-pill .ak-btn:nth-child(2)',x=>x.textContent)==='▶','1.2 e Space pauses, button shows play sign');
const t1=s.t;await p.waitForTimeout(500);ok((await p.evaluate(()=>P.state)).t===t1,'1.2 a paused = nothing moves');
await p.keyboard.press('ArrowRight');ok((await p.evaluate(()=>P.state)).i===1,'1.2 e right arrow = next slide');
const tr=await p.$eval('.ak-track',x=>{const r=x.getBoundingClientRect();return {x:r.left,w:r.width,y:r.top}});
await p.mouse.click(tr.x+tr.w*0.7,tr.y+1);s=await p.evaluate(()=>P.state);
ok(s.i===1&&Math.abs(s.t-3000)<150&&!s.playing,'b3h dragging moves by time (70% of 10 s = slide 2 at 3 s) and does not start playing');
ok(await p.$eval('.ak-left',x=>x.textContent)==='0:03 left','1.16 c time left from the same numbers');
await p.evaluate(()=>{P.go(1,6000);P.play()});await p.waitForTimeout(250);
ok((await p.evaluate(()=>P.state)).i===2,'1.16 c last slide of a part: no reading pause, next part starts at once');
ok(await p.$eval('.ak-ttl',x=>x.textContent)==='Part 2 await in Playwright: page.title()','title follows the part');
await p.evaluate(()=>{P.pause();P.go(0)});
await p.evaluate(()=>{P.play();});await p.waitForTimeout(4300);let mid=await p.evaluate(()=>P.state);
ok(mid.i===0,'1.4 e reading pause of 2.5 s before the next slide');await p.waitForTimeout(2700);ok((await p.evaluate(()=>P.state)).i===1,'then autoplay goes on');
await p.evaluate(()=>P.pause());
// speed roller tap
await p.click('[aria-label=Speed]');ok((await p.evaluate(()=>P.state)).speed===1.25,'b3f tap on speed = one step');
await p.reload();await p.waitForTimeout(300);ok((await p.evaluate(()=>P.state)).speed===1.25,'speed is remembered');
await p.evaluate(()=>localStorage.clear());
// focus
await p.evaluate(()=>{P.pause();AnimKit.focus('#stage','#promise')});
ok(await p.$eval('#code',x=>x.classList.contains('ak-dim'))&&!await p.$eval('#promise',x=>x.classList.contains('ak-dim')),'1.5 a only the focus is bright');
// bubble about a code line on the left: line touches LAST character, bubble covers no code / running line / box
await p.evaluate(()=>{AnimKit.focus('#stage',[]);document.querySelectorAll('.ak-dim').forEach(x=>x.classList.remove('ak-dim'));AnimKit.bubble.init({pauseMs:()=>0})});
await p.evaluate(()=>AnimKit.bubble.say({title:'Line 4',text:'await waits for the Promise box to be filled.',target:'#l4'}));
let br=await p.evaluate(()=>({end:AnimKit.bubble.lineEnd,txt:AnimKit.textRect(document.getElementById('l4')),bad:AnimKit.check()}));
ok(Math.abs(br.end.x-(br.txt.x+br.txt.w+2))<1,'1.13 e line touches the LAST written character of a code line on the left half');
ok(br.bad.length===0,'1.12 b / 1.14 i / 1.14 m bubble covers no code, running line or box '+JSON.stringify(br.bad));
await p.evaluate(()=>AnimKit.bubble.say({title:'Promise box',text:'Still pending.',target:'#promise'}));
br=await p.evaluate(()=>{const b=document.querySelector('.ak-bubble').getBoundingClientRect(),r=document.getElementById('promise').getBoundingClientRect();return {end:AnimKit.bubble.lineEnd,r:{x:r.left},bRight:b.right,bad:AnimKit.check()}});
ok(Math.abs(br.end.x-(br.r.x-2))<1&&br.bRight<=br.r.x,'1.14 g thing on the right half: bubble on its LEFT, line touches its LEFT edge');
ok(br.bad.length===0,'no rule breaks '+JSON.stringify(br.bad));
await p.screenshot({path:'/tmp/ak-player.png'});
await p.evaluate(()=>AnimKit.bubble.say({title:'',text:''}));ok(await p.$eval('.ak-bubble',x=>x.hidden),'1.12 d no empty bubble');
ok(await p.evaluate(()=>AnimKit.speakable('await r.json(); addEventListener getByRole'))==='await r dot json add Event Listener get By Role','1.8 d words split for the voice, no symbols');
// zoom around a point: the point stays under the fingers
const z=await p.evaluate(()=>{const Z=AnimKit.zoom('#stage');const before=document.getElementById('promise').getBoundingClientRect();Z.at(2,before.left,before.top);const after=document.getElementById('promise').getBoundingClientRect();Z.reset();return [before.left,before.top,after.left,after.top]});
ok(Math.abs(z[0]-z[2])<1&&Math.abs(z[1]-z[3])<1,'1.2 c2a zoom around the fingers: the thing stays under them');
console.log(errs.length?'page errors: '+errs:'no page errors');await b.close();process.exitCode=fails?1:0;console.log(fails?fails+' FAILED':'ALL PASSED')})();
