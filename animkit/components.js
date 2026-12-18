/* Animation components (React + htm). One shared file: every animation copies it in.
   The rules for each piece live INSIDE its component (see the comment above each one). */
window.AnimKit=(function(){
const {useState,useEffect,useRef,useLayoutEffect,createContext,useContext,useCallback}=React;
const html=htm.bind(React.createElement);

/* ======================= RULES AS CODE (merged 18 Dec 2026) =======================
   Numbers and checks from "Combined Animation Rules", so every animation gets them by itself.
   This is now the ONE animation library (the separate plain-JavaScript AnimKit of 18 Dec was merged in here). */
const DEFAULTS={
 perfect:{bow:0.15,stretch:0.4,stretchMin:40,stretchMax:420,padStart:4,padEnd:0,flip:false,straights:true}, // perfect-arrows settings
 slotInset:10,            // an arrow to a value slot (e.g. 'empty · waiting') ends 10px inside it
 blinkTimes:3,            // method call: each dashed box blinks 3 times
 blinkCycleMs:550,       // one blink (on + off) lasts 0.55 s
 holdMs:2500,            // 1.4 a  the eyes stay at least 2.5 s on a spot
 zoomMs:1700,            // 1.4 c  every zoom about 1.7 s
 stillStepMs:1500,       // 1.4 d  a step where nothing moves still lasts 1.5 s
 autoplayGapMs:2500,     // 1.4 e  reading pause between slides
 pauseMs:2000,           // pause between steps, default 2 s (17 Dec 2026)
 pauseSteps:[0,250,500,750,1000,1500,2000,2500,3000,4000,5000,6000,7000,8000,9000,10000,12000,15000,20000,25000,30000,35000,40000,45000,50000,55000,60000],
 speeds:[0.5,0.75,1,1.25,1.5,1.75,2],   // speed roller; starts at 1x
 maxFocus:3,             // 1.5 b  at most 2-3 places in focus
 arrowGap:10,            // 1.15 a tip a few px outside a box's border (5 px for a small target)
 arrowGapSmall:5,
 tipSpread:22,           // two arrows to the same box never end in the same spot
 colours:{runner:'#7F8CFF',worker:'#C0DD97',fixture:'#4FC3F7',failed:'#E24B4A',gold:'#FAC775'}  // 3.10 a
};
/* 1.15 b: which edge an arrow ends on. Left or right edge, whichever side it comes from; when it starts above or
   below the box, it goes round to the NEARER side (top or bottom only when left and right are impossible). */
function edgeTip(A,B,G){const ax=A.x+A.w/2;if(B.x>A.x+A.w)return {side:'left',x:B.x-G};if(B.x+B.w<A.x)return {side:'right',x:B.x+B.w+G};
 return ax-B.x<=B.x+B.w-ax?{side:'left',x:B.x-G}:{side:'right',x:B.x+B.w+G};}
/* 1.16: the progress line is a TIME line: each piece is as long as it plays, the line ends exactly at 0:00 */
class Timeline{constructor(parts){this.parts=parts;}
 part(p){const s=this.parts[p].slides,tot=s.reduce((a,b)=>a+b,0);return {n:s.length,tot,start:k=>s.slice(0,k).reduce((a,b)=>a+b,0)};}
 at(p,k,ms){const P=this.part(p),done=Math.min(P.tot,P.start(k)+Math.min(ms,this.parts[p].slides[k]||0));return {fill:P.tot?done/P.tot:1,leftMs:P.tot-done,left:Timeline.mmss(P.tot-done)};}
 seek(p,f){const s=this.parts[p].slides,P=this.part(p);let t=Math.max(0,Math.min(1,f))*P.tot;for(let k=0;k<s.length;k++){if(t<=s[k]||k===s.length-1)return {slide:k,ms:Math.min(t,s[k])};t-=s[k];}return {slide:0,ms:0};}
 static mmss(ms){const x=Math.ceil(Math.max(0,ms)/1000);return Math.floor(x/60)+':'+String(x%60).padStart(2,'0');}}
/* 1.8 d: code names split into words for the voice; no symbols read aloud */
function speakable(t){return String(t).replace(/\b([A-Za-z]\w*)\.([A-Za-z]\w*)/g,'$1 dot $2').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/\(\)/g,'').replace(/[(){}\[\];"'`=<>]/g,' ').replace(/\s+/g,' ').trim();}
/* check(): rule breaks on the screen, for a Playwright test; an empty list means all good.
   Object boxes = Promise, variable and result boxes. */
function check(){const bad=[],add=(rule,what)=>bad.push({rule,what}),R=e=>e.getBoundingClientRect(),ov=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
 const obj=[...document.querySelectorAll('.box.prom,.box.var,.box.res')].filter(b=>!b.classList.contains('hide')&&R(b).width);
 document.querySelectorAll('svg.arw path[data-k]').forEach(p=>{const L=p.getTotalLength();if(!L)return;const e=p.getPointAtLength(L),m=p.getScreenCTM();if(!m)return;
  const x=e.x*m.a+e.y*m.c+m.e,y=e.x*m.b+e.y*m.d+m.f,tg=p.__tgt;
  const ins=r=>x>r.left+1&&x<r.right-1&&y>r.top+1&&y<r.bottom-1;
  if(tg&&tg.getClientRects().length&&ins(R(tg)))add('1.15 a','arrow '+p.getAttribute('data-k')+' ends inside its target');
  obj.forEach(b=>{if(tg&&b.contains(tg))return;if(ins(R(b)))add('1.15 a','arrow '+p.getAttribute('data-k')+' ends inside a box');});});
 const all=[...document.querySelectorAll('.box')].filter(b=>!b.classList.contains('hide')&&!b.classList.contains('outer')&&!b.classList.contains('sep')&&R(b).width&&!b.parentElement.closest('.box:not(.outer)'));
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)if(ov(R(all[i]),R(all[j])))add('1.11 b','two boxes overlap');
 document.querySelectorAll('.box').forEach(b=>{const c=getComputedStyle(b);if(R(b).width&&/hidden|clip/.test(c.overflowX+c.overflowY)&&(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1))add('1.11 a','text cut off in a box');});
 return bad;}

/* ======================= RULES LIVE IN THE COMPONENTS =======================
   Stage    : infinite canvas (drag to pan, pinch / Ctrl+wheel / buttons to zoom) on a dark grid.
   Box      : every box registers itself by name, so arrows and flights can find it.
              Fluid rule: a box never covers another box; if it would, it slides to free space.
   Arrow    : tied to two names, never to fixed spots. Drawn again every frame, so it follows
              a box that moves. Smooth curve, dotted, grows in. Tip ends a few px OUTSIDE the
              left or right edge of the target, whichever side it comes from; from above or below
              it goes round to the nearer side (edgeTip, rule 1.15 b).
   Scrub    : the progress line is a time line (Timeline, rule 1.16), with the time left on its right.
   check()  : finds arrows inside boxes, overlapping boxes and cut-off text (for a Playwright test).
   Player   : useVideoPlayer works like a video: steps are recorded once on a clock, the slider sets the exact moment.
   Arrow    : a value arrow goes from the exact value box to the exact value box (not the big box around it).
   Arrow    : click it for TWO curve handles (start side and end side), like a drawing program, and two small
              squares at its ends: drag an end onto any box and it snaps there.
   Flight   : a thing moving between boxes flies as an exact copy of itself (fly('@copy:name', …)), never a summary.
   assign() : every "=" assignment flies the exact value from where it comes from, along the arrow, then puts it in.
   Pipe     : TWO pipes (out and back) going into holes in the box and the server; packets take pipePath().
   Code     : colours JavaScript tokens (keywords, strings, functions, variables, comments).
   Flight   : a thing that really travels (packet, object) flies between named boxes.
   ============================================================================ */
const Reg=createContext(null);
function useRegistry(){const map=useRef(new Map());const [,tick]=useState(0);
 return {map:map.current,set:(n,el)=>{if(el)map.current.set(n,el);else map.current.delete(n);}};}
const ScaleCtx=createContext({get:()=>1,world:{current:null}});
function rectOf(el,world,sc){if(!el||!world)return null;const r=el.getBoundingClientRect(),w=world.getBoundingClientRect();if(!r.width)return null;return {x:(r.left-w.left)/sc,y:(r.top-w.top)/sc,w:r.width/sc,h:r.height/sc};}
function useRect(){const reg=useContext(Reg),s=useContext(ScaleCtx);return n=>rectOf(reg.map.get(n),s.world.current,s.get());}

/* Box: absolute position + fluid slide */
const CFG={fixed:new Set(),layoutKey:'animLayout'};const FIXED={has:n=>CFG.fixed.has(n)};
/* Drag rule: every box (and pipe) can be dragged to a new place; the place is remembered in this browser */
const loadL=()=>{try{return JSON.parse(localStorage.getItem(CFG.layoutKey)||'{}');}catch(e){return {};}};
const Lay=createContext(null);
/* Arrow-first rule: a box with arrowFrom never just appears. First an arrow grows from where it comes from, then the box fades in at the arrow's tip. */
const BoxArrows=createContext(null);
function Box({name,x,y,w,h,cls='',show:show0=true,arrowFrom,arrowColor='L',children,style}){const reg=useContext(Reg),lay=useContext(Lay),sc=useContext(ScaleCtx),ba=useContext(BoxArrows),ref=useRef(null),rect=useRect();const [off,setOff]=useState([0,0]);
 const [arrived,setArrived]=useState(!arrowFrom);
 useEffect(()=>{if(!arrowFrom)return;const key=name+'<-'+arrowFrom;
  if(show0){const anim=ba.animating();ba.add({key,from:arrowFrom,to:name,color:arrowColor,grow:anim?1200:0});if(anim){setArrived(false);const t=setTimeout(()=>setArrived(true),1250/sc.speed());return ()=>clearTimeout(t);}else setArrived(true);}
  else{ba.remove(key);setArrived(false);}},[show0]);
 const show=show0&&arrived;
 const dg=lay.pos[name]||[0,0];
 /* drag this box (the innermost box under the finger moves, not its parent) */
 const onDown=e=>{if(lay.locked||e.button>0||e.target.closest('button,input'))return;if(e.target.closest('.box')!==ref.current)return;e.stopPropagation();const el=ref.current;el.setPointerCapture(e.pointerId);
  const sx=e.clientX,sy=e.clientY,b=[...dg];el.classList.add('moving');
  const mv=ev=>{const k=sc.get();lay.set(name,[b[0]+(ev.clientX-sx)/k,b[1]+(ev.clientY-sy)/k]);};
  const up=()=>{el.classList.remove('moving');el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);lay.save();};
  el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);};
 useLayoutEffect(()=>{reg.set(name,ref.current);return ()=>reg.set(name,null);},[]);
 /* fluid: check against other shown boxes in the same parent, slide to the nearest free spot */
 useEffect(()=>{if(FIXED.has(name))return;const id=setInterval(()=>{const me=ref.current;if(!me||!show)return;const sib=[...me.parentElement.children].filter(e=>e!==me&&e.classList.contains('box')&&!e.classList.contains('hide'));
   const base={x:me.offsetLeft+dg[0],y:me.offsetTop+dg[1],w:me.offsetWidth,h:me.offsetHeight};const others=sib.filter(e=>!e.classList.contains('pipe')).map(e=>({x:e.offsetLeft+(+e.dataset.ox||0),y:e.offsetTop+(+e.dataset.oy||0),w:e.offsetWidth,h:e.offsetHeight}));
   const hit=(dx,dy)=>others.some(q=>base.x+dx<q.x+q.w+8&&base.x+dx+base.w+8>q.x&&base.y+dy<q.y+q.h+8&&base.y+dy+base.h+8>q.y);
   let best=[0,0];if(hit(0,0)){outer:for(let d=10;d<=400;d+=10)for(const [a,b] of [[0,d],[d,0],[0,-d],[-d,0]])if(!hit(a,b)&&base.y+b>=0&&base.x+a>=0){best=[a,b];break outer;}}
   if(best[0]!==off[0]||best[1]!==off[1])setOff(best);},300);return ()=>clearInterval(id);},[show,off,dg[0],dg[1]]);
 return html`<div ref=${ref} onPointerDown=${onDown} data-ox=${off[0]+dg[0]} data-oy=${off[1]+dg[1]} className=${'box '+cls+(show?'':' hide')} style=${{left:x,top:y,width:w,height:h,translate:(off[0]+dg[0])+'px '+(off[1]+dg[1])+'px',...style}}>${children}</div>`;}

/* Anchor: a word inside a box that an arrow can start from */
function Anchor({name,children,style}){const reg=useContext(Reg),ref=useRef(null);useLayoutEffect(()=>{reg.set(name,ref.current);return ()=>reg.set(name,null);},[]);return html`<span ref=${ref} style=${style}>${children}</span>`;}

/* helpers for the never-cross-a-box rule */
/* the boxes and texts to go around are read from the page ONCE per frame and shared by all arrows (reading them for every
   arrow every frame was a big part of the slowness) */
/* only ONE arrow does its full search per frame, so the page never freezes; the others wait a frame or two */
let FULLF=-1;let OBSF={t:-1,boxes:[],lines:[],heads:[]};
function obstacles(fromEl,toEl,rectEl){const t=document.timeline?document.timeline.currentTime:performance.now();
 if(OBSF.t!==t){const rd=sel=>[...document.querySelectorAll(sel)].map(el=>({el,r:rectEl(el)})).filter(o=>o.r&&o.r.w>0);
  OBSF={t,boxes:rd('.world .box:not(.hide):not(.outer):not(.pipe):not(.sep)'),lines:rd('.world .box:not(.hide) .code .ln > span'),heads:rd('.world .box:not(.hide) > .hd > *')};}
 const out=[];if(!fromEl||!toEl)return out;
 for(const {el:b,r} of OBSF.boxes){if(b.contains(fromEl)||b.contains(toEl)||fromEl.contains(b)||toEl.contains(b))continue;out.push({x:r.x-10,y:r.y-10,w:r.w+20,h:r.h+20});}
 /* NEVER CUT THROUGH WORDS: the code lines (all but the line the arrow starts from) and the title lines of the big boxes */
 for(const {el,r} of OBSF.lines){if(el.contains(fromEl))continue;out.push({x:r.x-3,y:r.y+5,w:r.w+6,h:Math.max(2,r.h-10)});}
 for(const {r} of OBSF.heads)out.push({x:r.x-6,y:r.y-6,w:r.w+12,h:r.h+12});return out;}
function hits(pts,obs){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const [x,y] of pts){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}let n=0;for(const r of obs){if(r.x>x1||r.x+r.w<x0||r.y>y1||r.y+r.h<y0)continue;if(pts.some(([x,y])=>x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h))n++;}return n;}
function cubic(a,b,c,e){const pts=[];for(let i=0;i<=40;i++){const t=i/40,u=1-t;pts.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*e[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*e[1]]);}return {d:`M${a[0]} ${a[1]} C${b[0]} ${b[1]} ${c[0]} ${c[1]} ${e[0]} ${e[1]}`,pts};}
/* ROUTER: finds a free way around boxes and text on a small grid (12px squares), turning as little as possible, then
   smooths it into ONE soft curve (no corners). Used when no simple arc gets through, e.g. two narrow gaps one after the other. */
function route(S,E1,eo,obs,avoid,pad=6){const C=12,x0=Math.min(S[0],E1[0])-260,y0=Math.min(S[1],E1[1])-260,x1=Math.max(S[0],E1[0])+260,y1=Math.max(S[1],E1[1])+260;
 const W=Math.ceil((x1-x0)/C),H=Math.ceil((y1-y0)/C);const blk=new Uint8Array(W*H),pen=new Float32Array(W*H);
 for(const r of obs){const a=Math.max(0,Math.floor((r.x-pad-x0)/C)),b=Math.min(W-1,Math.floor((r.x+r.w+pad-x0)/C)),c=Math.max(0,Math.floor((r.y-pad-y0)/C)),d=Math.min(H-1,Math.floor((r.y+r.h+pad-y0)/C));for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)blk[j*W+i]=1;}
 for(const q of avoid||[])for(const [x,y] of q){const i=Math.floor((x-x0)/C),j=Math.floor((y-y0)/C);if(i>=0&&j>=0&&i<W&&j<H)pen[j*W+i]=8;}
 const cell=P=>[Math.max(0,Math.min(W-1,Math.floor((P[0]-x0)/C))),Math.max(0,Math.min(H-1,Math.floor((P[1]-y0)/C)))];
 const [si,sj]=cell(S),[ei,ej]=cell(E1);blk[sj*W+si]=0;blk[ej*W+ei]=0;
 const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];const N=W*H*8,g=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1);
 const heap=[];const push=(k,f)=>{heap.push([f,k]);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
 const pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){const a=2*i+1,b=a+1;let m=i;if(a<heap.length&&heap[a][0]<heap[m][0])m=a;if(b<heap.length&&heap[b][0]<heap[m][0])m=b;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return t;};
 const h=(i,j)=>Math.hypot(i-ei,j-ej);for(let d=0;d<8;d++){const k=(sj*W+si)*8+d;g[k]=0;push(k,h(si,sj));}
 const endDir=D.findIndex(v=>v[0]===-eo[0]&&v[1]===-eo[1]);let best=-1,n=0;
 while(heap.length&&n++<200000){const [f,k]=pop();const c=k>>3,d=k&7,i=c%W,j=(c/W)|0;if(f-h(i,j)>g[k]+1e-6)continue;
  if(i===ei&&j===ej&&d===endDir){best=k;break;}
  for(let nd=0;nd<8;nd++){const ni=i+D[nd][0],nj=j+D[nd][1];if(ni<0||nj<0||ni>=W||nj>=H)continue;const nc=nj*W+ni;if(blk[nc])continue;
   const dot=D[d][0]*D[nd][0]+D[d][1]*D[nd][1];const turn=dot<0?9:(nd===d?0:(dot>0?1.2:4));const cost=g[k]+Math.hypot(...D[nd])+turn+pen[nc];const nk=nc*8+nd;if(cost<g[nk]){g[nk]=cost;from[nk]=k;push(nk,cost+h(ni,nj));}}}
 if(best<0)return null;const path=[];for(let k=best;k>=0;k=from[k]){const c=k>>3;path.push([x0+(c%W)*C+C/2,y0+((c/W)|0)*C+C/2]);}path.reverse();path[0]=S;path[path.length-1]=E1;
 const rdp=(P,e)=>{if(P.length<3)return P;const [a,b]=[P[0],P[P.length-1]];let m=0,mi=0;const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;for(let i=1;i<P.length-1;i++){const dd=Math.abs((b[0]-a[0])*(a[1]-P[i][1])-(a[0]-P[i][0])*(b[1]-a[1]))/L;if(dd>m){m=dd;mi=i;}}return m>e?[...rdp(P.slice(0,mi+1),e).slice(0,-1),...rdp(P.slice(mi),e)]:[a,b];};
 return rdp(path,10);}
/* turns a list of points into ONE smooth curve through them (no corners), ending flat into the box */
function smooth(P,eo,e,k=1){let d=`M${P[0][0]} ${P[0][1]}`;const pts=[P[0]];const T=i=>{if(i===P.length-1){const L=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return [-eo[0]*L,-eo[1]*L];}if(i===0)return [P[1][0]-P[0][0],P[1][1]-P[0][1]];return [(P[i+1][0]-P[i-1][0])/2*k,(P[i+1][1]-P[i-1][1])/2*k];};
 for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],ta=T(i),tb=T(i+1);const cu=cubic(a,[a[0]+ta[0]/3,a[1]+ta[1]/3],[b[0]-tb[0]/3,b[1]-tb[1]/3],b);d+=' '+cu.d.replace(/^M[^C]*/,'');pts.push(...cu.pts.slice(1));}
 d+=` L${e[0]} ${e[1]}`;pts.push(e);return {d,pts};}
/* NO SHARP TURNS: finds the tightest bend of a line; a bend tighter than a 45px circle costs up to 50 points */
function sharp(p){let r=1e9;for(let i=2;i<p.length-2;i++){const v1=[p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]],v2=[p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]],l1=Math.hypot(...v1),l2=Math.hypot(...v2);if(l1<.5||l2<.5)continue;
 const a=Math.acos(Math.max(-1,Math.min(1,(v1[0]*v2[0]+v1[1]*v2[1])/(l1*l2))));if(a<1e-3)continue;r=Math.min(r,(l1+l2)/2/a);}return r>=45?0:Math.min(50,(45/r-1)*25);}
function sample(pts){const o=[];for(let i=1;i<pts.length;i++){const [a,b]=[pts[i-1],pts[i]];for(let k=0;k<=8;k++)o.push([a[0]+(b[0]-a[0])*k/8,a[1]+(b[1]-a[1])*k/8]);}return o;}
function rounded(pts,r){let d=`M${pts[0][0]} ${pts[0][1]}`;for(let i=1;i<pts.length-1;i++){const [p,q,n]=[pts[i-1],pts[i],pts[i+1]];const l1=Math.hypot(q[0]-p[0],q[1]-p[1])||1,l2=Math.hypot(n[0]-q[0],n[1]-q[1])||1,k1=Math.min(r,l1/2),k2=Math.min(r,l2/2);
 d+=` L${q[0]+(p[0]-q[0])*k1/l1} ${q[1]+(p[1]-q[1])*k1/l1} Q${q[0]} ${q[1]} ${q[0]+(n[0]-q[0])*k2/l2} ${q[1]+(n[1]-q[1])*k2/l2}`;}const L=pts[pts.length-1];return d+` L${L[0]} ${L[1]}`;}
/* EXACT ENDS (rule): an arrow joins the exact things that hold the data, the innermost value box at both ends
   (for example Promise 1's APIResponse value to const response's value, body to the gold box), never the outer box.
   When it ends at such an inner part, the arrowhead touches it. */
/* ARROWHEADS NEVER OVERLAP (rule): arrows that end at the same box get their own spot on its edge, spread apart */
const TIPS=new Map(),ARWPTS=new Map();let ARWID=0;
/* how many other lines line a crosses. Only a crossing right at a line's own start or end point (within 12px) is ignored,
   so a crossing close to the target box still counts (before, the ends were cut off, and crossings near a shared box were missed) */
function crossings(a,others){let n=0;const near=(q,P)=>Math.hypot(q[0]-P[0],q[1]-P[1])<12;
 const X=(p1,p2,p3,p4)=>{const d=(p2[0]-p1[0])*(p4[1]-p3[1])-(p2[1]-p1[1])*(p4[0]-p3[0]);if(!d)return null;const t=((p3[0]-p1[0])*(p4[1]-p3[1])-(p3[1]-p1[1])*(p4[0]-p3[0]))/d,u=((p3[0]-p1[0])*(p2[1]-p1[1])-(p3[1]-p1[1])*(p2[0]-p1[0]))/d;return t>0&&t<1&&u>0&&u<1?[p1[0]+t*(p2[0]-p1[0]),p1[1]+t*(p2[1]-p1[1])]:null;};
 const ends=q=>[q[0],q[q.length-1]];
 for(const o of others){let hit=false;const E=[...ends(a),...ends(o)];for(let i=1;i<a.length&&!hit;i++)for(let j=1;j<o.length;j++){const c=X(a[i-1],a[i],o[j-1],o[j]);if(c&&!E.some(P=>near(c,P))){hit=true;break;}}if(hit)n++;}return n;}
/* ARROW PLANNER (rule: arrows don't cross each other, soft): every arrow lists its possible ways (cands). The planner looks at ALL
   arrows together and picks one way for each, so that together they cross as few boxes and as few other arrows as possible,
   then the shortest. An older arrow may take a new way when a new arrow comes in, if that is the only way to avoid a crossing.
   The plan is only made again when arrows come or go, or a box moves, so arrows never jump around for no reason. */
const ARW=new Map(),PICK=new Map(),FROZ=new Map();let PLAN_SIG='';window.__K={ARW:null};
function bbox(c){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const [x,y] of c.pts){if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y;}c.bb=[x0,y0,x1,y1];}
function crossPair(a,b){const A=a.bb,B=b.bb;if(A&&B&&(A[2]<B[0]||B[2]<A[0]||A[3]<B[1]||B[3]<A[1]))return 0;return crossings(a.pts,[b.pts]);}
function solveArrows(){const ids=[...ARW.keys()].sort((x,y)=>x-y);const sig=ids.map(i=>i+':'+ARW.get(i).sig).join('|');if(sig===PLAN_SIG)return;PLAN_SIG=sig;
 const cur=new Map();for(const i of ids){const cs=ARW.get(i).cands;cs.forEach(c=>{if(!c.bb)bbox(c);});cur.set(i,cs.find(c=>c.key===PICK.get(i))||cs.reduce((m,c)=>c.base<m.base?c:m));}
 const cost=(i,c)=>{let n=0;for(const j of ids)if(j!==i)n+=crossPair(c,cur.get(j));return c.base+n*60;};
 for(let round=0;round<4;round++){let changed=false;for(const i of ids){const now=cur.get(i),nowC=cost(i,now);let best=now,bc=nowC;
   for(const c of ARW.get(i).cands){if(c.base-1>=bc)continue;const k=cost(i,c);if(k<bc-20){best=c;bc=k;}}
   if(best!==now){cur.set(i,best);changed=true;}}if(!changed)break;}
 for(const i of ids)PICK.set(i,cur.get(i).key);}
/* Arrow */
const COL={B:'#D2A8FF',G:'#7EE787',Y:'#FAC775',C:'#39C5CF',L:'#79C0FF'};
/* TWO CURVE HANDLES (18 Dec 2026): click an arrow and two dots appear, like in a drawing program: the first one shapes the
   curve near its start, the second one near its end, each joined to its end by a thin line. Drag them to get any curve;
   double-click a dot to go back to the automatic way. Click anywhere else to hide the dots. The shape is kept per slide. */
const ASEL={k:null};
if(!window.__aselHook){window.__aselHook=1;addEventListener('pointerdown',e=>{if(!(e.target.closest&&e.target.closest('[data-ah]')))ASEL.k=null;},true);}
function Arrow({from,to,color='G',grow=0,side,low,fromSide,at,atStep}){const layC=useContext(Lay),layR=useRef(layC);layR.current=layC;const OV=()=>{const o=layR.current&&layR.current.bends&&layR.current.bends[from+'>'+to];return o&&!Array.isArray(o)?o:null;},EF=()=>(OV()&&OV().from)||from,ET=()=>(OV()&&OV().to)||to;const s1=useRef(null),s2=useRef(null),regM=useContext(Reg);const hit=useRef(null),h1=useRef(null),h2=useRef(null),l1=useRef(null),l2=useRef(null),endsR=useRef(null),cR=useRef(null),hd=useRef(null),midR=useRef(null),lastR=useRef(null),frz=useRef(null);const regC=useContext(Reg),scC=useContext(ScaleCtx),reg0=n=>regC.map.get(n),rectEl=el=>rectOf(el,scC.world.current,scC.get()),rect=useRect(),s=useContext(ScaleCtx),p=useRef(null),t0=useRef(performance.now()),choice=useRef(null);
 useEffect(()=>{const id=++ARWID;let myKey=null;let raf;const effR={k:EF()+'>'+ET()};const loop=()=>{{const ek=EF()+'>'+ET();if(ek!==effR.k){effR.k=ek;frz.current=null;FROZ.delete(from+'>'+to);lastR.current=null;t0.current=performance.now();}}/* an end moved to another box: find a fresh way *//* VALUE TO VALUE (18 Dec 2026, replaces 1.15 e): an arrow that carries a value goes from the exact box of that value to
      the exact box where it lands (e.g. the user id object in memory -> the object slot in Promise 2), never from or to the
      big box around it. A name that wraps a value box is narrowed to that value box. */
   const tight=n=>{const e0=reg0(n);if(e0&&e0.querySelector){const v=e0.matches('.slot,.obj')?e0:e0.querySelector('.slot,.obj');if(v&&v!==e0&&v.getClientRects().length){const r=rectEl(v);if(r&&r.w)return r;}}return rect(n);};
   const A=tight(EF()),el=p.current;let B=tight(ET());if(el){const te=reg0(ET());el.__tgt=te&&te.querySelector&&(te.matches('.slot,.obj')?te:te.querySelector('.slot,.obj'))||te;}/* TWO ARROWS NEVER END IN THE SAME SPOT: arrows are counted per REAL target box (the value box they end at), not per name */
   const tk=(el&&el.__tgt)||ET();if(tk!==myKey){const ol=TIPS.get(myKey);if(ol){const i=ol.indexOf(id);if(i>=0)ol.splice(i,1);}myKey=tk;if(!TIPS.has(tk))TIPS.set(tk,[]);TIPS.get(tk).push(id);}
   if(el&&A&&B){const tl=TIPS.get(myKey)||[id],slot=Math.max(0,tl.indexOf(id)),nT=tl.length;const tEl=reg0(ET()),G=tEl&&tEl.classList&&tEl.classList.contains('box')?DEFAULTS.arrowGap:(el&&el.__tgt&&el.__tgt.matches&&el.__tgt.matches('.slot')?-DEFAULTS.slotInset:DEFAULTS.arrowGapSmall);/* INTO THE VALUE BOX: an arrow to a value slot ends a little INSIDE it, so it clearly points into that box */
   /* the tip always sits just outside the edge of B that it enters, and the last curve piece always heads INTO B,
      so the arrowhead (which follows the line's last direction) always points at the box */
   let sx,sy=A.y+A.h/2,ex,ey=Math.max(B.y+10,Math.min(B.y+B.h-10,(nT>1?B.y+6+(B.h-12)*slot/(nT-1):B.y+Math.min(B.h/2,24)))),c1x,c1y,c2x,c2y;
   /* never cut through words: an arrow that starts at a word leaves from its bottom, drops below the text, then curves to its box */
   if(fromSide==='bottom'){const own=reg0(EF()),bx=own&&own.closest('.box'),br=bx?rectEl(bx):null;sx=A.x+A.w/2;sy=A.y+A.h+3;const below=br?br.y+br.h+24:sy+60;
     if(B.x>A.x){ex=B.x-G;c1x=sx;c1y=below+20;c2x=ex-90;c2y=ey;}else{ex=B.x+B.w+G;c1x=sx;c1y=below+20;c2x=ex+90;c2y=ey;}}
   else if(B.x>A.x+A.w){sx=A.x+A.w+4;ex=B.x-G;const d=Math.max(60,(ex-sx)*.5);c1x=sx+d;c1y=sy;c2x=ex-d;c2y=ey;}
   else if(B.x+B.w<A.x){sx=A.x-4;ex=B.x+B.w+G;const d=Math.max(60,(sx-ex)*.5);c1x=sx-d;c1y=sy;c2x=ex+d;c2y=ey;}
   else{const tp=edgeTip(A,B,G),d=Math.max(80,Math.abs(sy-ey)*.4);ex=tp.x;if(tp.side==='right'){sx=A.x+A.w+4;c1x=Math.max(sx,ex)+d;c2x=c1x;}else{sx=A.x-4;c1x=Math.min(sx,ex)-d;c2x=c1x;}c1y=sy;c2y=ey;}
   /* NEVER CROSS A BOX (rule): if the direct curve would cross any other box, try going over the top or underneath
      and take the shorter route that crosses nothing. Boxes that hold the start or the end (like Your test) don't count. */
   /* NO CROSSING ARROWS (soft rule): try a few routes (direct, over the top, underneath) and a few tip spots on the
      target edge; never cross a box, and if possible don't cross another arrow; then pick the shortest of what is left */
   const bezPts=(y2)=>{const o=[];for(let i=0;i<=40;i++){const t=i/40,u=1-t;o.push([u*u*u*sx+3*u*u*t*c1x+3*u*t*t*c2x+t*t*t*ex,u*u*u*sy+3*u*u*t*c1y+3*u*t*t*y2+t*t*t*y2]);}return o;};
   let d,pts;
   if(fromSide==='bottom'){d=`M${sx} ${sy} C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`;pts=bezPts(ey);ARW.set(id,{cands:[{key:'f',d,pts,base:0}],sig:'f'+Math.round(sx)+Math.round(sy)+Math.round(ex)+Math.round(ey)});}
   /* BENT BY HAND: if you bent this arrow (round handle), it goes through your point as one smooth curve; the rules don't touch it */
   const bk=from+'>'+to,bd=layR.current&&layR.current.bends&&layR.current.bends[bk];let hAt=null;
   {const oE=ex>=B.x+B.w/2?1:-1,y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey)),e1=[ex+oE*16,y2];endsR.current={S:[sx,sy],e1,e:[ex,y2]};if(fromSide!=='bottom')midR.current=[(sx+e1[0])/2,(sy+e1[1])/2];}
   const two=bd&&!Array.isArray(bd)&&bd.c1&&bd.c2;
   if(two){const E=endsR.current,C1=[E.S[0]+bd.c1[0],E.S[1]+bd.c1[1]],C2=[E.e1[0]+bd.c2[0],E.e1[1]+bd.c2[1]];
     d=`M${E.S[0]} ${E.S[1]} C${C1[0]} ${C1[1]} ${C2[0]} ${C2[1]} ${E.e1[0]} ${E.e1[1]} L${E.e[0]} ${E.e[1]}`;
     pts=cubic(E.S,C1,C2,E.e1).pts.slice();pts.push(E.e);const c={key:'h',d,pts,base:0};bbox(c);ARW.set(id,{cands:[c],sig:'h'+C1.map(Math.round)+','+C2.map(Math.round)});PICK.set(id,'h');}
   else if(fromSide==='bottom'){}
   else if(Array.isArray(bd)){const oE=ex>=B.x+B.w/2?1:-1,y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey)),e=[ex,y2],e1=[ex+oE*16,y2],H=[midR.current[0]+bd[0],midR.current[1]+bd[1]];
     const sm=smooth([[sx,sy],H,e1],[oE,0],e,1);d=sm.d;pts=sm.pts;const c={key:'m',d,pts,base:0};bbox(c);ARW.set(id,{cands:[c],sig:'m'+Math.round(H[0])+','+Math.round(H[1])});PICK.set(id,'m');hAt=H;}
   /* FIND ONCE, THEN STAY: an arrow looks for its way only when it first appears (about 1.5 s, while things settle).
      After that it keeps that shape and never jumps around. If one of ITS OWN boxes moves (you drag it, or a slide
      moves it), it just stretches along with the same bend, smooth. Newer arrows go around the settled ones. */
   else if(frz.current||FROZ.has(bk)||(lastR.current&&(performance.now()-t0.current>1500+(grow||0)/s.speed()||(layR.current&&!layR.current.locked)))){
     /* NEVER CHANGES AGAIN: the settled shape is kept for good (also when the arrow comes back on another step). Its two
        ends stay glued to the same spots on their boxes; if a box moves, the whole shape just slides/stretches along. */
     if(!frz.current){const F0=FROZ.get(bk);if(F0)frz.current=F0;else{const L=lastR.current.pts;frz.current={pts:L,rs:[L[0][0]-A.x,L[0][1]-A.y],re:[L[L.length-1][0]-B.x,L[L.length-1][1]-B.y]};FROZ.set(bk,frz.current);}}
     const F=frz.current,P=F.pts,n=P.length-1,S0=P[0],E0=P[n],dS=[A.x+F.rs[0]-S0[0],A.y+F.rs[1]-S0[1]],dE=[B.x+F.re[0]-E0[0],B.y+F.re[1]-E0[1]];
     pts=P.map((q,i)=>{const u=i/n;return [q[0]+(1-u)*dS[0]+u*dE[0],q[1]+(1-u)*dS[1]+u*dE[1]];});
     d='M'+pts.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' L');
     {const c={key:'z',d,pts,base:0};bbox(c);ARW.set(id,{cands:[c],sig:'z'+Math.round(dS[0])+','+Math.round(dS[1])+','+Math.round(dE[0])+','+Math.round(dE[1])});PICK.set(id,'z');}}
   else{const obs=obstacles(reg0(EF()),reg0(ET()),rectEl);
     const outS=sx>=A.x+A.w?1:-1,outE=ex>=B.x+B.w/2?1:-1,lo=Math.min(sx,ex)-40,hi=Math.max(sx,ex)+40;
     const inX=obs.filter(r=>r.x<hi&&r.x+r.w>lo&&r.h<600);const top=Math.min(sy,ey,...inX.map(r=>r.y))-28,bot=Math.max(sy,ey,...inX.map(r=>r.y+r.h))+28;
     /* Candidates are only worked out again when a box moves, so a still picture costs nothing. */
     const ckey=[A.x,A.y,A.w,A.h,B.x,B.y,B.w,B.h,slot,nT].map(v=>Math.round(v)).join(',')+'|'+obs.map(r=>Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.w)).join(';');
     let cands;const nowT=performance.now(),cc=choice.current;
     /* SPEED: while a box is being dragged, only a few quick ways are tried; the full search runs once the box has been
        still for a quarter second (the full search for every arrow on every mouse move made dragging very slow) */
     const moving=cc&&cc.ckey!==ckey&&cc.full;if(cc&&cc.ckey!==ckey)cc.lastMove=nowT;const quiet=!cc||nowT-(cc.lastMove||0)>250;
     if(cc&&cc.ckey===ckey&&(cc.full||!quiet))cands=cc.cands;
     else if(cc&&(!quiet||FULLF===(document.timeline?document.timeline.currentTime:0))){const q=[];for(const off of [0])for(const Yb of [sy,top,bot])for(const kb of [80])for(const kc of [40]){const y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey+off)),e1=[ex+outE*16,y2],cu=cubic([sx,sy],[sx+outS*kb,Yb],[e1[0]+outE*kc,y2],e1);q.push({key:'q'+Yb,d:cu.d+` L${ex} ${y2}`,pts:[...cu.pts,[ex,y2]],off,base:0});}
       q.forEach(c=>{c.base=hits(c.pts,obs)*1000+sharp(c.pts);bbox(c);});q.sort((a,b)=>a.base-b.base);cands=q;choice.current={ckey,cands,full:false,lastMove:cc.lastMove};}
     else{FULLF=document.timeline?document.timeline.currentTime:0;
     /* MANY WAYS, ALL ONE CURVE: every way is one smooth curve (a cubic arc, like part of an ellipse). We try many arc heights
        between and around the boxes, several tip spots, and all edges of the target, so there is almost always a way that
        cuts no box and no text. Each way ends with a short STRAIGHT TAIL into the box, so the arrowhead clearly points in
        and the turn never happens right at the tip. */
     const TAIL=16,all=[];const DX=Math.abs(ex-sx),KB=[50,120,DX*.6,DX*.95].filter((v,i,a)=>a.indexOf(v)===i);const Ys=[sy];for(let y=top-200;y<=bot+200;y+=32)Ys.push(y);
     const mk=(key,e,eo,Yb,kb,kc,off)=>{const e1=[e[0]+eo[0]*TAIL,e[1]+eo[1]*TAIL],b=[sx+outS*kb,Yb],c=[e1[0]+eo[0]*kc,e1[1]+eo[1]*kc];
       const cu=cubic([sx,sy],b,c,e1);all.push({key,d:cu.d+` L${e[0]} ${e[1]}`,pts:[...cu.pts,e],off});};
     for(const off of [0,-16,16]){const y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey+off));
       for(const Yb of Ys)for(const kb of KB)for(const kc of [14,40,110])mk('s'+off+'_'+Math.round(Yb)+'_'+kb+'_'+kc,[ex,y2],[outE,0],Yb,kb,kc,off);}
     /* THROUGH A GAP: when one arc is not enough (a narrow gap between boxes), the curve may pass through one free point W.
        It is still ONE smooth line — two arc pieces that meet with the same direction, so there is no corner. */
     {const off=0,y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey)),e=[ex,y2],e1=[ex+outE*TAIL,y2];
       for(const f of [.06,.15,.3,.5,.7,.85,.92,.97])for(const wy of Ys){if(wy===sy)continue;const W=[sx+(e1[0]-sx)*f,wy];
        for(const tm of [0,1])for(const ts of [1.2,.35]){const T0=[W[0]-sx,W[1]-sy],LE=Math.hypot(e1[0]-W[0],e1[1]-W[1]);
         const T1=tm?[0,(e1[1]-W[1])>0?LE:-LE]:[(e1[0]-sx)*.6,(e1[1]-sy)*.6],T2=[-outE*LE*ts,0];
         const p1=cubic([sx,sy],[sx+T0[0]/3,sy+T0[1]/3],[W[0]-T1[0]/3,W[1]-T1[1]/3],W),p2=cubic(W,[W[0]+T1[0]/3,W[1]+T1[1]/3],[e1[0]-T2[0]/3,e1[1]],e1);
         all.push({key:'w'+f+'_'+Math.round(wy)+'_'+tm+ts,d:p1.d+' '+p2.d.replace(/^M[^C]*/,'')+` L${e[0]} ${e[1]}`,pts:[...p1.pts,...p2.pts.slice(1),e],off});}}}
     /* the router's way, smoothed, as two more candidates: one plain, one that also keeps away from the other arrows */
     {const y2=Math.max(B.y+6,Math.min(B.y+B.h-6,ey)),e=[ex,y2],e1=[ex+outE*TAIL,y2];const others=[...ARWPTS].filter(([k])=>k!==id).map(([,v])=>v);
      for(const [nm,av,pd] of [['r',null,6],['rw',null,16]]){const P=route([sx,sy],e1,[outE,0],obs,av,pd);if(P)for(const k of [1,.6])all.push({key:nm+k,...smooth(P,[outE,0],e,k),off:0});}}
     /* ANY EDGE (rule): an arrow to a whole box may also come in from the TOP or the BOTTOM of that box */
     if(G===10)for(const f of [.3,.5,.7]){const tx=B.x+B.w*f;
       for(const [nm,e,eo] of [['T',[tx,B.y-G],[0,-1]],['U',[tx,B.y+B.h+G],[0,1]]])
         for(const Yb of Ys)for(const kb of KB)for(const kc of [40,100])mk(nm+f+'_'+Math.round(Yb)+'_'+kb+'_'+kc,e,eo,Yb,kb,kc,0);}
     /* PRIORITY: 1. never cut a box or text (1000)  2. don't cross another arrow (60, in the planner)
        3. no sharp turns (up to 50)  4. shortest (second to last, only 0.02 per pixel) */
     for(const c of all){let L=0;for(let i=1;i<c.pts.length;i++)L+=Math.hypot(c.pts[i][0]-c.pts[i-1][0],c.pts[i][1]-c.pts[i-1][1]);
       c.base=hits(c.pts,obs)*1000+sharp(c.pts)+L*0.02+Math.abs(c.off)*0.4;}
     all.sort((x,y)=>x.base-y.base);cands=all.slice(0,40);cands.forEach(bbox);choice.current={ckey,cands,full:true,lastMove:cc&&cc.lastMove};}
     ARW.set(id,{cands,sig:[A.x,A.y,A.w,B.x,B.y,B.w,B.h].map(v=>Math.round(v/2)).join(',')});
     solveArrows();const pk=PICK.get(id),pick=cands.find(c=>c.key===pk)||cands.reduce((m,c)=>c.base<m.base?c:m);d=pick.d;pts=pick.pts;}
   if(CFG.arrowEngine==='perfect'&&!bd){/* PERFECT ARROWS: one smooth curve from box A to box B, drawn by perfect-arrows */
     const o=DEFAULTS.perfect,E=endsR.current,pa=CFG.arrowEngine==='perfect'&&CFG.perfectBoxes?PA.getBoxToBoxArrow(A.x,A.y,A.w,A.h,B.x,B.y,B.w,B.h,{...o,padEnd:G<0?G:o.padEnd+G}):PA.getArrow(E.S[0],E.S[1],E.e[0],E.e[1],{...o,padStart:0,padEnd:0});/* our rules choose the start and the tip; perfect-arrows draws the curve between them */const [px,py,qx,qy,rx,ry]=pa;
     d=`M${px} ${py} Q${qx} ${qy} ${rx} ${ry}`;pts=[];for(let i=0;i<=40;i++){const t=i/40,u=1-t;pts.push([u*u*px+2*u*t*qx+t*t*rx,u*u*py+2*u*t*qy+t*t*ry]);}}
   ARWPTS.set(id,pts);if(!frz.current)lastR.current={d,pts};
   const hc=hd.current;if(hc){const show=fromSide!=='bottom'&&layR.current&&!layR.current.locked;const q=hAt||pts[Math.floor(pts.length/2)];hc.style.display=show?'':'none';if(show){hc.setAttribute('cx',q[0]);hc.setAttribute('cy',q[1]);hc.setAttribute('fill',bd?COL[color]:'#0d1117');}}
   el.setAttribute('d',d);const zk=Math.max(.05,scC.get());/* dots and squares keep a finger-friendly size on screen at any zoom */if(hit.current){hit.current.setAttribute('d',d);hit.current.setAttribute('stroke-width',Math.max(18,30/zk));hit.current.style.pointerEvents=ASEL.k&&ASEL.k!==from+'>'+to?'none':'stroke';}/* while one arrow is picked, the others never cover its dots */
   {const E=endsR.current,sel=ASEL.k===from+'>'+to&&E&&pts&&pts.length>3;let C1,C2;
    if(two){C1=[E.S[0]+bd.c1[0],E.S[1]+bd.c1[1]];C2=[E.e1[0]+bd.c2[0],E.e1[1]+bd.c2[1]];}
    else if(pts&&pts.length>3){C1=pts[Math.floor(pts.length/3)];C2=pts[Math.floor(pts.length*2/3)];}
    cR.current=C1&&C2?{C1,C2}:null;
    [[h1,C1],[h2,C2]].forEach(([r,q])=>{const c=r.current;if(!c)return;c.style.display=sel&&q?'':'none';if(sel&&q){c.setAttribute('cx',q[0]);c.setAttribute('cy',q[1]);c.setAttribute('r',Math.max(9,13/zk));c.setAttribute('stroke-width',2.5/zk);}});
    [[l1,E&&E.S,C1],[l2,E&&E.e1,C2]].forEach(([r,a,b])=>{const c=r.current;if(!c)return;c.style.display=sel&&a&&b?'':'none';if(sel&&a&&b){c.setAttribute('x1',a[0]);c.setAttribute('y1',a[1]);c.setAttribute('x2',b[0]);c.setAttribute('y2',b[1]);}});
    [[s1,E&&E.S],[s2,E&&E.e]].forEach(([r,q])=>{const c=r.current;if(!c||c.__drag)return;c.style.display=sel&&q?'':'none';if(sel&&q){const z=Math.max(14,24/zk);c.setAttribute('width',z);c.setAttribute('height',z);c.setAttribute('rx',z/5);c.setAttribute('x',q[0]-z/2);c.setAttribute('y',q[1]-z/2);}});
    if(sel&&hd.current)hd.current.style.display='none';}
   const k=!grow?1:(VCLOCK.on&&atStep!=null?(atStep===VCLOCK.n?Math.max(0,Math.min(1,(VCLOCK.local-at)/grow)):1):Math.min(1,(performance.now()-t0.current)/(grow/s.speed()))),L=el.getTotalLength();
   if(k<1){const n=Math.floor(L*k/9),a=[];for(let i=0;i<n;i++)a.push(2,7);a.push(0,L+20);el.setAttribute('stroke-dasharray',a.join(' '));el.setAttribute('marker-end','');}
   else{el.setAttribute('stroke-dasharray','2 7');el.setAttribute('marker-end','url(#m'+color+')');}
   el.style.opacity=1;}else if(el)el.style.opacity=0;raf=requestAnimationFrame(loop);};loop();return ()=>{cancelAnimationFrame(raf);ARWPTS.delete(id);ARW.delete(id);PICK.delete(id);const l=TIPS.get(myKey);if(l){const i=l.indexOf(id);if(i>=0)l.splice(i,1);}};},[from,to]);
 /* two curve handles: click the arrow to show them, drag each one, double-click one to go back to the automatic way */
 useEffect(()=>{const bk=from+'>'+to,toW=ev=>{const r=scC.world.current.getBoundingClientRect(),k=scC.get();return [(ev.clientX-r.left)/k,(ev.clientY-r.top)/k];};
  const pick=ev=>{ev.stopPropagation();ev.preventDefault();ASEL.k=bk;};
  const drag=which=>ev=>{ev.stopPropagation();ev.preventDefault();ASEL.k=bk;const c=ev.currentTarget;c.setPointerCapture(ev.pointerId);
   const mv=e2=>{const w=toW(e2),E=endsR.current,cc=cR.current;if(!E||!cc)return;const C1=which===1?w:cc.C1,C2=which===2?w:cc.C2;
    layR.current.setBend(bk,{...(OV()||{}),c1:[C1[0]-E.S[0],C1[1]-E.S[1]],c2:[C2[0]-E.e1[0],C2[1]-E.e1[1]]});};
   const up=()=>{c.removeEventListener('pointermove',mv);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up);};c.addEventListener('pointermove',mv);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);};
  const reset=ev=>{ev.stopPropagation();const o=OV();layR.current.setBend(bk,o&&(o.from||o.to)?{from:o.from,to:o.to}:null);};
  const H=hit.current,A=h1.current,B2=h2.current,d1=drag(1),d2=drag(2);if(!H||!A||!B2)return;
  H.addEventListener('pointerdown',pick);A.addEventListener('pointerdown',d1);B2.addEventListener('pointerdown',d2);A.addEventListener('dblclick',reset);B2.addEventListener('dblclick',reset);
  return ()=>{H.removeEventListener('pointerdown',pick);A.removeEventListener('pointerdown',d1);B2.removeEventListener('pointerdown',d2);A.removeEventListener('dblclick',reset);B2.removeEventListener('dblclick',reset);};},[from,to]);
 /* MOVE AN END (18 Dec 2026): the two small squares sit at the start and at the end of a picked arrow. Drag one onto any
    box: the box under your finger lights up, and when you let go the arrow snaps to it (the tip still stops just outside
    the box, rule 1.15). Double-click a square to give that end back to its first box. */
 useEffect(()=>{const bk=from+'>'+to;let lit=null;const light=el=>{if(lit===el)return;if(lit)lit.style.outline='';lit=el;if(el){el.style.outline='2px dashed #FAC775';el.style.outlineOffset='3px';}};
  const toW=ev=>{const r=scC.world.current.getBoundingClientRect(),k=scC.get();return [(ev.clientX-r.left)/k,(ev.clientY-r.top)/k];};
  const target=ev=>{const names=new Map();for(const [n,el] of regM.map)if(el)names.set(el,n);let best=null;
   for(const el of document.elementsFromPoint(ev.clientX,ev.clientY)){let x=el;while(x&&!names.has(x))x=x.parentElement;if(x&&!x.classList.contains('outer')&&!x.classList.contains('pipe')&&!x.classList.contains('sep')){best={el:x,name:names.get(x)};break;}}return best;};
  const drag=end=>ev=>{ev.stopPropagation();ev.preventDefault();ASEL.k=bk;const c=ev.currentTarget;c.setPointerCapture(ev.pointerId);c.__drag=1;
   const mv=e2=>{const w=toW(e2),z=+c.getAttribute('width')||14;c.setAttribute('x',w[0]-z/2);c.setAttribute('y',w[1]-z/2);const t=target(e2);light(t&&t.el);};
   const up=e2=>{c.__drag=0;const t=target(e2);light(null);if(t){const o={...(OV()||{})};const other=end==='from'?ET():EF();if(t.name!==other){o[end]=t.name;delete o.c1;delete o.c2;layR.current.setBend(bk,o);}}
    c.removeEventListener('pointermove',mv);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up);};
   c.addEventListener('pointermove',mv);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);};
  const back=end=>ev=>{ev.stopPropagation();const o={...(OV()||{})};delete o[end];delete o.c1;delete o.c2;layR.current.setBend(bk,Object.keys(o).length?o:null);};
  const A1=s1.current,A2=s2.current;if(!A1||!A2)return;const d1=drag('from'),d2=drag('to'),b1=back('from'),b2=back('to');
  A1.addEventListener('pointerdown',d1);A2.addEventListener('pointerdown',d2);A1.addEventListener('dblclick',b1);A2.addEventListener('dblclick',b2);
  return ()=>{A1.removeEventListener('pointerdown',d1);A2.removeEventListener('pointerdown',d2);A1.removeEventListener('dblclick',b1);A2.removeEventListener('dblclick',b2);light(null);};},[from,to]);
 /* the round handle: drag to bend, double-click to go back to the automatic way */
 useEffect(()=>{const c=hd.current;if(!c)return;const toW=ev=>{const r=scC.world.current.getBoundingClientRect(),k=scC.get();return [(ev.clientX-r.left)/k,(ev.clientY-r.top)/k];};
  const dn=ev=>{ev.stopPropagation();ev.preventDefault();c.setPointerCapture(ev.pointerId);const mv=e2=>{const w=toW(e2),m=midR.current;if(m)layR.current.setBend(from+'>'+to,[w[0]-m[0],w[1]-m[1]]);};
   const up=()=>{c.removeEventListener('pointermove',mv);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up);};c.addEventListener('pointermove',mv);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);};
  const dbl=ev=>{ev.stopPropagation();layR.current.setBend(from+'>'+to,null);};
  c.addEventListener('pointerdown',dn);c.addEventListener('dblclick',dbl);return ()=>{c.removeEventListener('pointerdown',dn);c.removeEventListener('dblclick',dbl);};},[from,to]);
 return html`<g><path ref=${hit} data-ah="1" fill="none" stroke="transparent" strokeWidth="18" style=${{pointerEvents:'stroke',cursor:'pointer'}}/><path ref=${p} data-k=${from+">"+to} fill="none" stroke=${COL[color]} strokeWidth="2.4" strokeLinecap="round"/>
  <line ref=${l1} stroke=${COL[color]} strokeWidth="1" strokeDasharray="3 3" opacity=".7" style=${{display:'none',pointerEvents:'none'}}/><line ref=${l2} stroke=${COL[color]} strokeWidth="1" strokeDasharray="3 3" opacity=".7" style=${{display:'none',pointerEvents:'none'}}/>
  <circle ref=${h1} data-ah="1" r="9" fill="#0d1117" stroke=${COL[color]} strokeWidth="2.5" style=${{display:'none',pointerEvents:'all',cursor:'grab',touchAction:'none'}}/><circle ref=${h2} data-ah="1" r="9" fill=${COL[color]} stroke="#fff" strokeWidth="1.5" style=${{display:'none',pointerEvents:'all',cursor:'grab',touchAction:'none'}}/><rect ref=${s1} data-ah="1" width="14" height="14" rx="3" fill="#FAC775" stroke="#111" strokeWidth="1.5" style=${{display:'none',pointerEvents:'all',cursor:'move',touchAction:'none'}}/><rect ref=${s2} data-ah="1" width="14" height="14" rx="3" fill="#FAC775" stroke="#111" strokeWidth="1.5" style=${{display:'none',pointerEvents:'all',cursor:'move',touchAction:'none'}}/><circle ref=${hd} r="8" stroke=${COL[color]} strokeWidth="2.5" style=${{display:'none',pointerEvents:'all',cursor:'grab',touchAction:'none'}}/></g>`;}

/* perfect-arrows 0.3.7 by Steve Ruiz (MIT licence, github.com/steveruizok/perfect-arrows) — smooth box-to-box arrow curves.
   Used when CFG.arrowEngine==='perfect'. Our rules (ends, value boxes, tips into slots, hand bends) stay on top. */
const PA=(function(){const exports={};"use strict";Object.defineProperty(exports,"__esModule",{value:!0});var t=Math.PI;function r(t,r,n,a){void 0===a&&(a=!1);var i=r[0],o=n[0],u=n[1],e=o+(t-i)/(r[1]-i)*(u-o);if(!0===a)if(o<u){if(e<o)return o;if(e>u)return u}else{if(e>o)return o;if(e<u)return u}return e}function n(t,r,n,a,i){var o=Math.sin(i),u=Math.cos(i),e=t-n,h=r-a;return[e*u-h*o+n,e*o+h*u+a]}function a(t,r,n,a){return Math.hypot(a-r,n-t)}function i(t,r,n,a){return Math.atan2(a-r,n-t)}function o(t,r,n,a){return[Math.cos(n)*a+t,Math.sin(n)*a+r]}function u(t,r,n,a,i){return void 0===i&&(i=.5),[t+(n-t)*i,r+(a-r)*i]}function e(r,n){return void 0===n&&(n=8),Math.floor(n*(.5+r/(2*t)%n))}function h(r){return r-2*t*Math.floor(r/(2*t))}function f(t,r,n,a,i,o,u,e){var h,f,v;if(a*(u-i)!=n*(e-o)&&0!=(v=n*(e-o)-a*(u-i))&&(f=((r-o)*n-(t-i)*a)/v,(h=((r-o)*(u-i)-(t-i)*(e-o))/v)>=0&&f>=0&&f<=1))return[t+h*n,r+h*a]}function v(t){return[Math.cos(t),Math.sin(t)]}function M(t,r,n,a,o,u,e,v,M){var c=o+e,s=u+v,d=o+M-1,x=u+M-1,P=o+e-M+1,m=u+v-M+1,p=[[d,x,Math.PI,1.5*Math.PI],[P,x,1.5*Math.PI,2*Math.PI],[P,m,0,.5*Math.PI],[d,m,.5*Math.PI,Math.PI]],I=[];return[[o,m,o,x],[d,u,P,u],[c,x,c,m],[P,s,d,s]].forEach((function(o,u){var e=o[0],v=o[1],c=o[2],s=o[3],d=p[u],x=d[0],P=d[1],m=d[2],l=d[3],b=function(t,r,n,a,i,o,u){return function(t,r,n,a,i,o,u){var e,h,f,v,M,c,s,d,x=[o-a,u-i],P=[a-t,i-r];return e=x[0]*P[0]+x[1]*P[1],h=2*(x[0]*x[0]+x[1]*x[1]),e*=-2,f=Math.sqrt(e*e-2*h*(P[0]*P[0]+P[1]*P[1]-n*n)),isNaN(f)?[]:(M=(e+f)/h,s=[],d=[],c=[],(v=(e-f)/h)<=1&&v>=0&&(s[0]=a+x[0]*v,s[1]=i+x[1]*v,c[0]=s),M<=1&&M>=0&&(d[0]=a+x[0]*M,d[1]=i+x[1]*M,c[c.length]=d),c)}(t,r,n,a,i,999999*o,999999*u)}(x,P,M,t,r,n,a);b&&b.filter((function(t){var r=h(i(x,P,t[0],t[1]));return r>m&&r<l})).forEach((function(t){return I.push(t)}));var w=f(t,r,n,a,e,v,c,s);w&&I.push(w)})),I}function c(t,r,n,a,i,o,u,e){return function(t,r,n,a){return[[t,r,t+n,r],[t+n,r,t+n,r+a],[t+n,r+a,t,r+a],[t,r+a,t,r]]}(t,r,n,a).find((function(t){return f(i,o,u,e,t[0],t[1],t[2],t[3])}))}var s=Math.PI,d=2*s,x=s/24;exports.getArrow=function(t,h,f,v,M){void 0===M&&(M={});var c=M.bow,s=void 0===c?0:c,d=M.stretch,x=void 0===d?.5:d,P=M.stretchMin,m=void 0===P?0:P,p=M.stretchMax,I=void 0===p?420:p,l=M.padStart,b=void 0===l?0:l,w=M.padEnd,E=void 0===w?0:w,g=M.flip,y=void 0!==g&&g,A=M.straights,B=void 0===A||A,N=i(t,h,f,v),S=a(t,h,f,v),_=function(t,r,n,a){return Math.abs((n-t)/2/((a-r)/2))}(t,h,f,v);if(S<2*(b+E)||0===s&&0===x||B&&[0,1,Infinity].includes(_)){var j=Math.max(0,Math.min(S-b,b)),q=Math.max(0,Math.min(S-j,E)),O=o(t,h,N,j),T=O[0],k=O[1],z=o(f,v,N+Math.PI,q),C=z[0],D=z[1],F=u(T,k,C,D,.5);return[T,k,F[0],F[1],C,D,N,N,N]}var G=(e(N)%2==0?1:-1)*(y?-1:1),H=s+r(S,[m,I],[1,0],!0)*x,J=u(t,h,f,v,.5),K=J[0],L=J[1],Q=u(t,h,f,v,.5-H),R=Q[0],U=Q[1],V=n(R,U,K,L,Math.PI/2*G),W=o(t,h,i(t,h,R=V[0],U=V[1]),b),X=W[0],Y=W[1],Z=o(f,v,i(f,v,R,U),E),$=Z[0],tt=Z[1],rt=i(R,U,t,h),nt=i(R,U,f,v),at=u(X,Y,$,tt,.5),it=at[0],ot=at[1],ut=u(X,Y,$,tt,.5-H),et=ut[0],ht=ut[1],ft=n(et,ht,it,ot,Math.PI/2*G),vt=u(R,U,et=ft[0],ht=ft[1],.5);return[X,Y,vt[0],vt[1],$,tt,nt,rt,N]},exports.getBoxToBoxArrow=function(o,f,P,m,p,I,l,b,w){var E,g,y,A;void 0===w&&(w={});var B=w.bow,N=void 0===B?0:B,S=w.stretch,_=void 0===S?.25:S,j=w.stretchMin,q=void 0===j?50:j,O=w.stretchMax,T=void 0===O?420:O,k=w.padStart,z=void 0===k?0:k,C=w.padEnd,D=void 0===C?20:C,F=w.flip,G=void 0!==F&&F,H=w.straights,J=void 0===H||H,K=o-z,L=f-z,Q=P+2*z,R=m+2*z,U=p-D,V=I-D,W=l+2*D,X=b+2*D,Y=o+P/2,Z=f+m/2,$=p+l/2,tt=I+b/2,rt=h(i(Y,Z,$,tt)),nt=a(Y,Z,$,tt);if(0===nt){var at=Y,it=L,ot=$,ut=V,et=u(at,it,ot,ut,.5),ht=et[0],ft=et[1],vt=i(at,it,ot,ut);return[at,it,ht,ft,ot,ut,vt,vt,vt]}var Mt=(e(rt)%2==0?-1:1)*(G?-1:1),ct=function(r){return Math.abs(Math.abs(r%(t/2))-t/4)/(t/4)}(rt);ct<1&&ct>.85&&(ct=.99);var st=function(t,r,n,a,i,o,u,e){return!(t>=i+u||i>=t+n||r>=o+e||o>=r+a)}(K,L,Q,R,U,V,W,X),dt=function(t,r,n,a,i,o,u,e,h,f){var v=t+n/2,c=r+a/2,s=o+e/2,d=u+h/2,x=(M(v,c,s-v,d-c,t,r,n,a,i)||[[v,c]])[0],P=x[0],m=x[1],p=(M(s,d,v-s,c-d,o,u,e,h,f)||[[s,d]])[0];return[P,m,p[0],p[1]]}(K,L,Q,R,z,U,V,W,X,D),xt=dt[0],Pt=dt[1],mt=dt[2],pt=dt[3],It=a(xt,Pt,mt,pt);if(!st&&J&&ct%.5==0){var lt=u(xt,Pt,mt,pt,.5);return[xt,Pt,lt[0],lt[1],mt,pt,rt,rt-s,rt]}var bt=st?r(It,[0,nt],[0,1],!0):0,wt=1-It/nt,Et=N+r(It,[q,T],[1,0],!0)*_,gt=r(ct*ct,[0,1],[.125*s,0],!0),yt=st?.5*s*ct:r(wt,[.75,1],[0,.5*s],!0)*ct,At=v(+((bt>=.5?rt+s*Mt:rt+Math.max(x,yt+gt*(st?1-bt:1))*Mt)%d).toPrecision(3)),Bt=At[0],Nt=At[1],St=M(Y,Z,Bt,Nt,K,L,Q,R,z)[0],_t=St[0],jt=St[1],qt=c(K,L,Q,R,Y,Z,Bt,Nt);if(!qt)throw Error;var Ot=u(qt[0],qt[1],qt[2],qt[3],.5),Tt=Ot[0],kt=Ot[1],zt=u(_t,jt,Tt,kt,st?Math.max(bt,.15):.15);if(E=zt[0],g=zt[1],Et*=1+(Math.max(-2,Math.min(wt,2))*ct-bt)/2,st&&(Et=Et<0?Math.min(Et,-.5):Math.max(Et,.5)),bt>=.5){var Ct=v(i(Y,Z,Tt,kt)),Dt=M($,tt,Ct[0],Ct[1],U,V,W,X,D)[0];y=Dt[0],A=Dt[1]}else{var Ft=r(wt,[.75,1],[0,1],!0),Gt=st?r(bt,[0,1],[0,s/8],!0):0,Ht=r(ct*Ft,[0,1],[0,s/16],!0),Jt=v(+((bt>=.5?rt+s*Mt:rt+s-Math.max(wt*(s/12)+(Ht+Gt)+(yt+gt)/2,x)*Mt)%d).toPrecision(3)),Kt=Jt[0],Lt=Jt[1],Qt=M($,tt,Kt,Lt,U,V,W,X,D)[0],Rt=Qt[0],Ut=Qt[1],Vt=c(U,V,W,X,$,tt,Kt,Lt);if(!Vt)throw Error;var Wt=u(Vt[0],Vt[1],Vt[2],Vt[3],.5),Xt=u(Rt,Ut,Wt[0],Wt[1],.25+.25*bt);y=Xt[0],A=Xt[1]}var Yt=u(E,g,y,A,.5),Zt=Yt[0],$t=Yt[1],tr=u(E,g,y,A,Math.max(-1,Math.min(1,.5+Et))),rr=tr[0],nr=tr[1],ar=n(rr,nr,Zt,$t,s/2*Mt),ir=ar[0],or=ar[1],ur=n(rr,nr,Zt,$t,s/2*-Mt),er=ur[0],hr=ur[1],fr=st&&a(ir,or,$,tt)<a(er,hr,$,tt)?[er,hr]:[ir,or],vr=fr[0],Mr=fr[1],cr=i(vr,Mr,E,g);return[E,g,vr,Mr,y,A,i(vr,Mr,y,A),cr,i(E,g,y,A)]};

return exports;})();
/* Code with JavaScript colouring */
const KW=/^(const|let|var|async|await|function|return|new|=>)$/;
function tokens(line){const out=[];const re=/('[^']*'|\/\/.*$|\b\d+\b|=>|[A-Za-z_$][\w$]*|\s+|.)/g;let m,prev='';
 while((m=re.exec(line))){const t=m[0];let c='';if(t[0]==="'")c='s';else if(t.startsWith('//'))c='c';else if(/^\d/.test(t))c='n';else if(KW.test(t))c='k';else if(/^[A-Za-z_$]/.test(t)){const next=line.slice(re.lastIndex).trimStart()[0];c=next==='('?'f':'v';}
  out.push(c?html`<span className=${'t-'+c}>${t}</span>`:t);if(t.trim())prev=t;}return out;}
/* an anchor can hold smaller anchors (parts), e.g. 'response.json()' holds 'response' (the object) and '.json()' (the method) */
function partsIn(text,parts){const out=[];let pos=0;parts.map(p=>({...p,at:text.indexOf(p.text,0)})).filter(p=>p.at>=0).sort((a,b)=>a.at-b.at).forEach((p,k)=>{if(p.at<pos)return;out.push(...tokens(text.slice(pos,p.at)));out.push(html`<${Anchor} key=${'p'+k} name=${p.name}>${tokens(p.text)}</${Anchor}>`);pos=p.at+p.text.length;});out.push(...tokens(text.slice(pos)));return out;}
function Code({lines,cur,anchors={}}){return html`<div className="code">${lines.map((l,i)=>{const a=anchors[i+1];
 let body;if(a){/* DECLARATION RULE: an anchor on a variable name right after const / let / var takes in the keyword too,
   so an arrow to that variable's box starts at the left of the c in const, not at the name */
 const list=(Array.isArray(a)?a:[a]).map(q=>{let at=l.indexOf(q.text),text=q.text;const m=l.slice(0,at).match(/(const|let|var)\s+$/);if(m&&at>=0){at-=m[0].length;text=m[0]+text;}return {...q,at,text};}).sort((p,q)=>p.at-q.at);body=[];let pos=0;list.forEach((q,k)=>{body.push(...tokens(l.slice(pos,q.at)));body.push(html`<${Anchor} key=${'a'+k} name=${q.name}>${q.parts?partsIn(q.text,q.parts):tokens(q.text)}</${Anchor}>`);pos=q.at+q.text.length;});body.push(...tokens(l.slice(pos)));}else body=tokens(l);
 return html`<div key=${i} className=${'ln'+(cur===i+1?' cur':'')}><i>${i+1}</i><span>${body}</span></div>`;})}</div>`;}

/* Promise box and Variable box */
function PromiseBox({name,title,type,state,value,x,y,arrowFrom}){return html`<${Box} name=${name} x=${x} y=${y} w=${330} arrowFrom=${arrowFrom} arrowColor="B" cls=${'prom'+(state==='full'?' full':'')} show=${state!=='none'}>
 <div className="pt"><b>${title}</b><span>${type}</span></div>
 <div className="st"><i className=${state==='pend'?'on1':''}>pending</i><i className=${state==='full'?'on2':''}>fulfilled</i></div>
 <${Anchor} name=${name+'.v'} style=${{display:'block'}}><${Slot} value=${value} owner=${name} empty="empty · waiting"/></${Anchor}></${Box}>`;}
function VarBox({name,label,value,show,x,y,arrowFrom}){return html`<${Box} name=${name} x=${x} y=${y} w=${270} arrowFrom=${arrowFrom} arrowColor="L" cls=${'var'+(value?' full':'')} show=${show}>
 <div className="vh"><span className="t-k">const</span> <b>${label}</b></div><${Anchor} name=${name+'.v'} style=${{display:'block'}}><${Slot} value=${value} owner=${name} empty="not set yet"/></${Anchor}><div className="note">a variable in your test</div></${Box}>`;}

/* ONE VALUE, ONE LOOK: a value is an object {kind, code, mark?}. Its box colour and its text colours come from the value itself,
   so it looks the same where it is born, while it flies, and where it lands (Promise box, const box, memory).
   kind 'resp' = APIResponse (violet), kind 'obj' = plain object from json() (gold). Text uses the JavaScript colour code. */
function valTokens(str){const out=[];const re=/("[^"]*"|'[^']*'|\b\d+\b|\btrue\b|\bfalse\b|\b[A-Z]\w*|[A-Za-z_$][\w$]*(?=\s*:)|[A-Za-z_$][\w$]*|[{}]|\s+|.)/g;let m;
 while((m=re.exec(str))){const t=m[0];let c='';if(/^["']/.test(t))c='s';else if(/^\d|^true$|^false$/.test(t))c='n';else if(/^[A-Z]/.test(t))c='t';else if(/^[{}]$/.test(t))c='b';else if(/^[A-Za-z_$]/.test(t))c=/^\s*:/.test(str.slice(re.lastIndex))?'p':'w';out.push(c?html`<span className=${'t-'+c}>${t}</span>`:t);}return out;}
function Val({v,owner}){if(v==null)return null;if(typeof v!=='object'||!v.kind)return v;
 const mark=v.mark;return v.code.split('\n').map((ln,i)=>{let body;
  if(mark&&ln.includes(mark.word)){const k=ln.indexOf(mark.word),w=html`<span className="t-mark">${mark.word}</span>`;
   const rest=ln.slice(k+mark.word.length),tail=(rest.match(/\s*[}\]),]*\s*$/)||[''])[0],mid=rest.slice(0,rest.length-tail.length);/* the closing brace is not part of the marked words */
   const inner=html`${owner===mark.at?html`<${Anchor} name=${mark.anchor}>${w}</${Anchor}>`:w}<span className="t-mark">${mid}</span>`;
   body=html`${valTokens(ln.slice(0,k))}${owner?html`<${Anchor} name=${owner+'.'+mark.word}>${inner}</${Anchor}>`:inner}${valTokens(tail)}`;}
  else body=valTokens(ln);return html`<div key=${i} style=${{whiteSpace:'pre'}}>${body}</div>`;});}
function Slot({value,owner,empty}){const kind=value&&value.kind;return html`<div className=${'slot'+(kind?' kind-'+kind:'')}>${value?html`<${Val} v=${value} owner=${owner}/>`:empty}</div>`;}

/* Flight: flies through named points */
function useFlights(){const rect=useRect(),s=useContext(ScaleCtx),[fl,setFl]=useState([]);
 const fly=useCallback((label,cls,path,dur)=>new Promise(res=>{const id=Math.random();setFl(f=>[...f,{id,label,cls,path,dur,res}]);}),[]);
 const done=id=>setFl(f=>{const x=f.find(q=>q.id===id);if(x)x.res();return f.filter(q=>q.id!==id);});
 const clear=()=>setFl(f=>{f.forEach(q=>q.res('cancel'));return [];});
 return {fl,fly,done,clear};}
/* keyframes for a flight (shared by Flyer and the video player's VFlyer) */
/* the points of a drawn arrow (world units), from its start to its tip; null if that arrow is not on screen */
function arrowPts(from,to){const q=[...document.querySelectorAll('svg.arw path[data-k]')].find(x=>{const k=x.getAttribute('data-k'),[a,b]=k.split('>');return a===from&&(b===to||b.startsWith(to+'.')||to.startsWith(b+'.'));});
 if(!q)return null;const L=q.getTotalLength();if(!L)return null;const o=[];for(let i=0;i<=30;i++){const pt=q.getPointAtLength(L*i/30);o.push([pt.x,pt.y]);}return o;}
function flightKF(f,rect,reg,w,h){let even=false;const pts=[];f.path.forEach(p=>{if(Array.isArray(p)){pts.push(p);return;}
   if(p.startsWith('@via:')){const [a,b]=p.slice(5).split('|'),q=arrowPts(a,b),R=rect(b),A=rect(a);even=true;
    if(q){pts.push(...q);if(R)pts.push([R.x+R.w/2,R.y+R.h/2]);}else{if(A)pts.push([A.x+A.w/2,A.y+A.h/2]);if(R)pts.push([R.x+R.w/2,R.y+R.h/2]);}return;}
   if(p.startsWith('@pipe:')){const [,dir,a,b]=p.split(':'),q=pipePath(rect,reg,dir,a,b);if(q){even=true;pts.push(...q);}return;}
   const [n,dx=0,dy=0]=p.split(':');const r=rect(n);pts.push(r?[r.x+r.w/2+(+dx),r.y+r.h/2+(+dy)]:[0,0]);});
  const dist=[0];for(let i=1;i<pts.length;i++)dist.push(dist[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=dist[dist.length-1]||1;
  const kf=pts.map((q,i)=>({transform:`translate(${q[0]-w/2}px,${q[1]-h/2}px)`,opacity:i?1:0,...(even?{offset:dist[i]/L*0.96}:{})}));kf.push({...kf[kf.length-1],opacity:0,...(even?{offset:1}:{})});return kf;}
/* VIDEO CLOCK (18 Dec 2026): one clock for the whole page. n = the step on screen, local = ms into that step (at 1x).
   Flights and growing arrows read it every frame, so the picture at any moment is always the same, like a video. */
const VCLOCK={on:false,n:0,local:0};
/* VFlyer: a flight that sits exactly where the clock says. It never moves by itself: pause = it stands still,
   drag the slider = it goes forward or back with your finger. */
/* COPY FLIGHTS (18 Dec 2026): a thing that moves from one box to another flies as an EXACT COPY of what it is in the
   box it leaves (same text, same size, same look), never as a small summary. fly('@copy:memO', …) copies the box named memO. */
function copyInto(el,reg,f){if(typeof f.label!=='string'||!f.label.startsWith('@copy:'))return;const src=reg.map.get(f.label.slice(6));if(!src||el.firstChild)return;
 const c=src.cloneNode(true);c.removeAttribute('id');c.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));
 Object.assign(c.style,{width:src.offsetWidth+'px',margin:'0',position:'static',translate:'none',transform:'none',opacity:'1',visibility:'visible'});
 Object.assign(el.style,{padding:'0',border:'0',background:'none',boxShadow:'0 14px 34px rgba(0,0,0,.65)',borderRadius:'10px',whiteSpace:'normal'});el.appendChild(c);}
const isCopy=f=>typeof f.label==='string'&&f.label.startsWith('@copy:');
/* ASSIGN (18 Dec 2026, rule): whenever a value is given to something with "=" (const x = await …), the animation calls
   assign(fly,set,'from','to',patch). It ALWAYS flies an exact copy of the value as it looks where it comes from, then puts
   it in. A step only names the two places, so a short form or a made-up label cannot happen. */
/* …and it travels along the ARROW that joins the two places (start → tip, then into the box), also when you reshaped it. */
function assign(fly,set,from,to,patch,dur=1800){return fly('@copy:'+from,'obj',['@via:'+from+'|'+to],dur).then(r=>{if(r!=='cancel')set(patch);return r;});}
/* METHOD CALL RULE (18 Dec 2026): just before a method is called on an object (e.g. response.json()),
   1. a dashed box blinks around the object's name in the code AND around the box that holds that object;
   2. then a dashed box blinks around the method in the code AND around the part of the object it works on.
   Each blink pair blinks DEFAULTS.blinkTimes times. It runs on the video clock, so the slider shows it exactly.
   Use: await methodCall(fly,{object:['cRecv','vResp'],method:['cMeth','vResp.body']}); */
function blink(fly,names,times=DEFAULTS.blinkTimes){return fly({blink:names,times},'blink',[],times*DEFAULTS.blinkCycleMs);}
async function methodCall(fly,{object,method}){if(object){const r=await blink(fly,object);if(r==='cancel')return r;}if(method)return blink(fly,method);}
function VBlink({f}){const ref=useRef(null),rect=useRect();
 useLayoutEffect(()=>{let raf;const P=6,cyc=f.dur/(f.label.times||DEFAULTS.blinkTimes);
  const loop=()=>{const el=ref.current;if(el){const t=VCLOCK.local-f.t0,on=t>=0&&t<f.dur&&(t%cyc)<cyc*0.6;
    [...el.children].forEach((d,i)=>{const r=rect(f.label.blink[i]);if(!r){d.style.display='none';return;}d.style.display='block';
     d.style.left=(r.x-P)+'px';d.style.top=(r.y-P)+'px';d.style.width=(r.w+2*P)+'px';d.style.height=(r.h+2*P)+'px';d.style.opacity=on?1:0;});}
   raf=requestAnimationFrame(loop);};loop();return ()=>cancelAnimationFrame(raf);},[]);
 return html`<div ref=${ref}>${f.label.blink.map(n=>html`<div key=${n} style=${{position:'absolute',zIndex:9,pointerEvents:'none',border:'2.5px dashed #FAC775',borderRadius:'8px',boxShadow:'0 0 12px rgba(250,199,117,.55)',display:'none'}}></div>`)}</div>`;}
/* note: plain text has an old built-in .blink() method, so check for a real list of names */
function VFlyer({f}){return f.label&&typeof f.label==='object'&&Array.isArray(f.label.blink)?html`<${VBlink} f=${f}/>`:html`<${VFly} f=${f}/>`;}
function VFly({f}){const ref=useRef(null),rect=useRect(),reg=useContext(Reg);
 useLayoutEffect(()=>{const el=ref.current;copyInto(el,reg,f);const w=el.offsetWidth,h=el.offsetHeight;const an=el.animate(flightKF(f,rect,reg,w,h),{duration:f.dur,easing:'ease-in-out',fill:'both'});an.pause();let raf;
  const loop=()=>{an.currentTime=Math.max(0,Math.min(f.dur-1,VCLOCK.local-f.t0));raf=requestAnimationFrame(loop);};loop();return ()=>{cancelAnimationFrame(raf);an.cancel();};},[]);
 const asSlot=f.label&&f.label.slot;/* a flight can show a value exactly as a box shows it (same words, same colours) */
 return html`<div ref=${ref} className=${'fly '+(isCopy(f)||asSlot?'fly-copy':f.cls)+(f.label&&f.label.kind?' kind-'+f.label.kind:'')} style=${asSlot?{padding:0,border:0,background:'none',boxShadow:'0 14px 34px rgba(0,0,0,.65)',borderRadius:'10px',whiteSpace:'normal'}:null}>${isCopy(f)?null:asSlot?html`<${Slot} value=${f.label.slot}/>`:f.label&&f.label.html?html`<span dangerouslySetInnerHTML=${{__html:f.label.html}}></span>`:f.label&&f.label.kind?html`<${Val} v=${f.label.short||f.label}/>`:f.label}</div>`;}
function Flyer({f,onDone}){const ref=useRef(null),rect=useRect(),reg=useContext(Reg),s=useContext(ScaleCtx);
 useLayoutEffect(()=>{const el=ref.current,w=el.offsetWidth,h=el.offsetHeight;
  let even=false;const pts=[];f.path.forEach(p=>{if(Array.isArray(p)){pts.push(p);return;}
   if(p.startsWith('@pipe:')){const [,dir,a,b]=p.split(':'),q=pipePath(rect,reg,dir,a,b);if(q){even=true;pts.push(...q);}return;}
   const [n,dx=0,dy=0]=p.split(':');const r=rect(n);pts.push(r?[r.x+r.w/2+(+dx),r.y+r.h/2+(+dy)]:[0,0]);});
  /* along a pipe path the packet moves at one even speed (offsets by distance), so it never rushes through a short piece */
  const dist=[0];for(let i=1;i<pts.length;i++)dist.push(dist[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=dist[dist.length-1]||1;
  const kf=pts.map((q,i)=>({transform:`translate(${q[0]-w/2}px,${q[1]-h/2}px)`,opacity:i?1:0,...(even?{offset:dist[i]/L*0.96}:{})}));kf.push({...kf[kf.length-1],opacity:0,...(even?{offset:1}:{})});
  const an=el.animate(kf,{duration:f.dur/s.speed(),easing:'ease-in-out',fill:'forwards'});an.finished.then(()=>onDone(f.id)).catch(()=>{});return ()=>an.cancel();},[]);
 return html`<div ref=${ref} className=${'fly '+f.cls+(f.label&&f.label.kind?' kind-'+f.label.kind:'')}>${f.label&&f.label.kind?html`<${Val} v=${f.label.short||f.label}/>`:f.label}</div>`;}

/* Player rule: no dots. One smooth line with a knob; it moves smoothly while playing and can be dragged smoothly.
   While dragging, the picture follows step by step under the knob; on release it stays on that step. */
/* 18 Dec 2026, rule 1.16: the line is a TIME line. Step k (1..N) takes as long as it plays (EST[k]) plus the pause after it,
   so the line and the time left come from the same numbers and reach the end exactly at 0:00. Dragging moves by time. */
function Scrub({I,playing,t0,speed,onSeek:os0,steps,est,gap}){const STEPS=steps,EST=est;const ref=useRef(null),fi=useRef(null),kn=useRef(null),lf=useRef(null),drag=useRef(null),osR=useRef(os0),lastK=useRef(-1);osR.current=os0;const N=STEPS.length-1;const onSeek=k=>{if(k===lastK.current&&drag.current!=null)return;lastK.current=k;osR.current(k);};
 const tl=()=>{const g=gap&&gap.current!=null?gap.current*1000:DEFAULTS.pauseMs,seg=[];for(let k=1;k<=N;k++)seg.push(Math.max(1,EST[k]||DEFAULTS.stillStepMs)+(k<N?g:0));return {T:new Timeline([{slides:seg}]),seg};};
 const vOf=f=>{const {T,seg}=tl(),q=T.seek(0,f),len=seg[q.slide]-(q.slide<N-1?(gap&&gap.current!=null?gap.current*1000:DEFAULTS.pauseMs):0);return q.slide+Math.min(1,q.ms/Math.max(1,len));};
 useEffect(()=>{let raf;const loop=()=>{const {T}=tl(),P=T.part(0);let st;
   if(drag.current!=null){st={fill:drag.current,leftMs:P.tot*(1-drag.current)};}
   else if(playing&&I>0){st=T.at(0,I-1,(performance.now()-t0.current)*speed.current);}
   else st={fill:P.tot?P.start(I)/P.tot:0,leftMs:P.tot-P.start(I)};
   const pc=(st.fill*100)+'%';if(fi.current)fi.current.style.width=pc;if(kn.current)kn.current.style.left=pc;const t=Timeline.mmss(st.leftMs)+' left';if(lf.current&&lf.current.textContent!==t)lf.current.textContent=t;raf=requestAnimationFrame(loop);};loop();return ()=>cancelAnimationFrame(raf);},[I,playing]);
 const at=e=>{const r=ref.current.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));return vOf(f);};
 const fr=e=>{const r=ref.current.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));};
 const dn=e=>{ref.current.setPointerCapture(e.pointerId);drag.current=fr(e);onSeek(Math.round(at(e)));
  const mv=ev=>{drag.current=fr(ev);onSeek(Math.round(at(ev)));};
  const up=ev=>{const k=Math.round(at(ev));drag.current=null;lastK.current=-1;onSeek(k);ref.current.removeEventListener('pointermove',mv);ref.current.removeEventListener('pointerup',up);ref.current.removeEventListener('pointercancel',up);};
  ref.current.addEventListener('pointermove',mv);ref.current.addEventListener('pointerup',up);ref.current.addEventListener('pointercancel',up);};
 return html`<div className="scrub" ref=${ref} onPointerDown=${dn} role="slider" aria-label="Progress" aria-valuemin="1" aria-valuemax=${N+1} aria-valuenow=${I+1}><div className="tr"></div><div className="fi" ref=${fi}></div><div className="kn" ref=${kn}></div><span ref=${lf} style=${{position:'absolute',left:'100%',top:'50%',transform:'translateY(-50%)',marginLeft:'12px',whiteSpace:'nowrap',font:'500 13px -apple-system,system-ui,sans-serif',fontVariantNumeric:'tabular-nums',color:'rgba(255,255,255,.62)'}}></span></div>`;}

/* Pipe: always joins the big box to the server, however far away the server is, and follows both when they are dragged */
/* PIPES (18 Dec 2026, rules as code):
   • TWO pipes between your machine and the server: the upper one carries what goes OUT (the request),
     the lower one carries what comes BACK (header and body). Never one pipe for both directions.
   • Each pipe goes INTO a hole in the box's edge and into a hole in the server's edge, so box, pipe and server look
     like one connected system, never a separate piece lying in between.
   • The pipes follow both boxes when they move (drawn again every frame).
   • A packet never jumps: pipePath() works out its way from where the boxes are NOW: from the sender up above any
     box in its way, across, down to the hole, through the pipe, out of the other hole, and on to the receiver.
   Names registered: pipeOut, pipeBack (pipe = pipeOut, for old pages), and the holes pipeOut.a / .b, pipeBack.a / .b */
const PIPE={h:18,gap:14,port:12};
/* INNER PIPE (18 Dec 2026): the OUT pipe does not stop at the hole. Inside the big box it goes on: along the inside of the
   right edge up to the top, left along the top above the inner box (e.g. Your test), and then its mouth turns DOWN into
   that box, right above the code. That mouth is where the request enters the pipe. inner={into:'test',above:'codeBox'}. */
const PIPEGEO={inner:null};
function Pipe({from='proc',to='srv',inner=null}){const reg=useContext(Reg),rect=useRect(),inSvg=useRef(null),R={o:useRef(null),b:useRef(null),oa:useRef(null),ob:useRef(null),ba:useRef(null),bb:useRef(null)};
 useLayoutEffect(()=>{const N={o:'pipeOut',b:'pipeBack',oa:'pipeOut.a',ob:'pipeOut.b',ba:'pipeBack.a',bb:'pipeBack.b'};for(const k in N)reg.set(N[k],R[k].current);reg.set('pipe',R.o.current);
  return ()=>{for(const k in N)reg.set(N[k],null);reg.set('pipe',null);};},[]);
 useEffect(()=>{let raf;const put=(el,x,y,w,h)=>{if(!el)return;el.style.left=x+'px';el.style.top=y+'px';el.style.width=w+'px';el.style.height=h+'px';};
  const loop=()=>{const a=rect(from),b=rect(to);if(a&&b){const x0=a.x+a.w,x1=b.x,mid=b.y+b.h/2,yo=mid-PIPE.gap/2-PIPE.h,yb=mid+PIPE.gap/2,P=PIPE.port,ph=PIPE.h+8;
    put(R.o.current,x0,yo,Math.max(0,x1-x0),PIPE.h);put(R.b.current,x0,yb,Math.max(0,x1-x0),PIPE.h);
    put(R.oa.current,x0-P/2,yo-4,P,ph);put(R.ob.current,x1-P/2,yo-4,P,ph);put(R.ba.current,x0-P/2,yb-4,P,ph);put(R.bb.current,x1-P/2,yb-4,P,ph);
    const sv=inSvg.current,ib=inner&&rect(inner.into),ab=inner&&rect(inner.above||inner.into);
    if(sv&&ib&&ab){const hy=yo+PIPE.h/2,xr=x0-36,yT=Math.max(a.y+26,ib.y-34),mx=ab.x+ab.w/2,my=ib.y+2,r=22;
     const pts=[[x0,hy],[xr,hy],[xr,yT],[mx,yT],[mx,my]];PIPEGEO.inner={pts,mouth:[mx,my],hole:[x0,hy]};
     const d=`M${x0} ${hy} L${xr+r} ${hy} Q${xr} ${hy} ${xr} ${hy-r} L${xr} ${yT+r} Q${xr} ${yT} ${xr-r} ${yT} L${mx+r} ${yT} Q${mx} ${yT} ${mx} ${yT+r} L${mx} ${my}`;
     sv.querySelectorAll('path').forEach(q=>q.setAttribute('d',d));const m=sv.querySelector('ellipse');m.setAttribute('cx',mx);m.setAttribute('cy',my);
     /* iPad / Safari: never rely on drawing outside the svg box; the box is made exactly as big as the pipe (+ margin) */
     const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),pad=PIPE.h+12,X0=Math.min(...xs)-pad,Y0=Math.min(...ys)-pad,W=Math.max(...xs)-X0+pad,H=Math.max(...ys)-Y0+pad;
     Object.assign(sv.style,{left:X0+'px',top:Y0+'px',width:W+'px',height:H+'px'});sv.setAttribute('viewBox',X0+' '+Y0+' '+W+' '+H);}
    else PIPEGEO.inner=null;}
   raf=requestAnimationFrame(loop);};loop();return ()=>cancelAnimationFrame(raf);},[]);
 const tube=(c)=>({position:'absolute',zIndex:1,borderRadius:0,background:`linear-gradient(180deg,rgba(${c},.10),rgba(${c},.30) 45%,rgba(${c},.10))`,borderTop:`1px solid rgba(${c},.55)`,borderBottom:`1px solid rgba(${c},.55)`,pointerEvents:'none'});
 const hole={position:'absolute',zIndex:3,borderRadius:7,background:'radial-gradient(ellipse at center,#000 55%,#111 100%)',border:'1.5px solid rgba(255,255,255,.35)',boxShadow:'inset 0 0 6px #000',pointerEvents:'none'};
 return html`<div ref=${R.o} className="pipe pipe-out" style=${tube('57,197,207')}></div><div ref=${R.b} className="pipe pipe-back" style=${tube('250,199,117')}></div>
  ${inner?html`<svg ref=${inSvg} className="pipe pipe-in" style=${{position:'absolute',left:0,top:0,width:1,height:1,overflow:'visible',zIndex:2,pointerEvents:'none'}}>
   <path fill="none" stroke="rgba(57,197,207,.55)" strokeWidth=${PIPE.h+2} strokeLinejoin="round"/><path fill="none" stroke="#071214" strokeWidth=${PIPE.h-1} strokeLinejoin="round"/><path fill="none" stroke="rgba(57,197,207,.22)" strokeWidth=${PIPE.h-1} strokeLinejoin="round"/>
   <ellipse rx=${PIPE.h/2+3} ry="5" fill="#000" stroke="rgba(255,255,255,.45)" strokeWidth="1.5"/></svg>`:null}
  <div ref=${R.oa} className="pipe hole" style=${hole}></div><div ref=${R.ob} className="pipe hole" style=${hole}></div><div ref=${R.ba} className="pipe hole" style=${hole}></div><div ref=${R.bb} className="pipe hole" style=${hole}></div>`;}
/* pipePath: the way a packet takes. dir 'out' = sender → pipeOut → receiver; 'back' = sender → pipeBack → receiver.
   Inside a box it climbs above any box that stands in the way (30 px clear), so it never passes over a box. */
function pipePath(rect,reg,dir,a,b){const pn=dir==='out'?'pipeOut':'pipeBack',A=rect(a),B=rect(b),pa=rect(pn+'.a'),pb=rect(pn+'.b');if(!A||!B||!pa||!pb)return null;
 const c=r=>[r.x+r.w/2,r.y+r.h/2],[ax,ay]=c(A),[bx,by]=c(B),y=pa.y+pa.h/2,xa=pa.x+pa.w/2,xb=pb.x+pb.w/2;
 const ea=reg.map.get(a),eb=reg.map.get(b);
 const clearY=(x1,x2,y0,own)=>{let top=y0;for(const [n,el] of reg.map){if(!el||!el.classList||!el.classList.contains('box')||el.classList.contains('outer')||el.classList.contains('sep')||el.classList.contains('pipe'))continue;if(own&&(el.contains(own)))continue;
   const r=rect(n);if(!r||!r.w)continue;if(r.x<Math.max(x1,x2)&&r.x+r.w>Math.min(x1,x2)&&r.y<Math.max(y0,y)&&r.y+r.h>Math.min(y0,y)-40)top=Math.min(top,r.y-30);}
   /* it stays INSIDE the big box it belongs to (e.g. Your computer): never climbs out over its top edge */
   let o=own&&own.closest&&own.closest('.box.outer'),oo=o;while(oo){o=oo;oo=oo.parentElement&&oo.parentElement.closest('.box.outer');}
   if(o){for(const [n,el] of reg.map)if(el===o){const r=rect(n);if(r)top=Math.max(top,r.y+24);}}return top;};
 if(dir==='out'&&PIPEGEO.inner){const I=PIPEGEO.inner,[mx,my]=I.mouth,P=I.pts;/* up inside the test box to the mouth, then the whole pipe */
  return [[ax,ay],[ax,my+40],[mx,my+40],[mx,my],[P[3][0],P[3][1]],[P[2][0],P[2][1]],[P[1][0],P[1][1]],[xa,y],[xb,y],[bx,by]];}
 if(dir==='out'){const cy=clearY(ax,xa-40,ay,ea);return cy<Math.min(ay,y)-1?[[ax,ay],[ax,cy],[xa-40,cy],[xa-40,y],[xa,y],[xb,y],[bx,by]]:[[ax,ay],[xa-40,ay],[xa-40,y],[xa,y],[xb,y],[bx,by]];}
 /* back: from the server into ITS hole (pipeBack.b), through the pipe to the box's hole (pipeBack.a), then up, across and down */
 const cy=clearY(bx,xa-40,by,eb);return cy<Math.min(by,y)-1?[[ax,ay],[xb,y],[xa,y],[xa-40,y],[xa-40,cy],[bx,cy],[bx,by]]:[[ax,ay],[xb,y],[xa,y],[xa-40,y],[bx,y],[bx,by]];}


/* useLayout: where every box sits, and how every arrow is bent — per SLIDE (step).
   • Drag boxes / bend arrows (Lock off), press "Save slide": this step keeps exactly that layout.
   • A step with no saved slide uses the nearest saved slide before it; with none at all, the base layout.
   • Moving between steps glides the boxes from one saved layout to the next.
   • "Copy layout" puts everything on the clipboard, so you can paste it to Claude and he builds it in for good. */
function useLayout(I,locked){const key=CFG.layoutKey;const rd=(k,d)=>{try{return JSON.parse(localStorage.getItem(k)||'null')||d;}catch(e){return d;}};const wr=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
 const [pos,setPos]=useState(()=>rd(key,{})),[bends,setBends]=useState(()=>rd(key+'.bends',{})),[slides,setSlides]=useState(()=>Object.assign({},CFG.slides||{},rd(key+'.slides',{})));
 const cur=useRef({});cur.current={pos,bends,slides};const [ver,setVer]=useState(0),dbR=useRef(null);
 /* SAVE PERMANENTLY: slides also live in the artifact's own database, so they survive reloads, other devices, and Claude
    can read them. On open, the newer of the database copy and this browser's copy wins. */
 useEffect(()=>{let gone=false;(async()=>{try{if(!window.claude||!claude.use)return;const db=await claude.use('db');if(!db||gone)return;dbR.current=db;
   const sn=await db.doc('layouts/'+key).get();if(gone||!sn.exists)return;const v=JSON.parse((sn.data()||{}).json||'{}'),lt=rd(key+'.ts',0);
   if((v.ts||0)>=lt){wr(key,v.base&&v.base.pos||{});wr(key+'.bends',v.base&&v.base.bends||{});wr(key+'.slides',v.slides||{});wr(key+'.ts',v.ts||0);setSlides(Object.assign({},CFG.slides||{},v.slides||{}));setVer(x=>x+1);}}catch(e){}})();return ()=>{gone=true;};},[]);
 const from=k=>{const ks=Object.keys(cur.current.slides).map(Number).filter(x=>x<=k).sort((a,b)=>b-a);return ks.length?ks[0]:null;};
 useEffect(()=>{const k=from(I);if(k!=null){const sl=cur.current.slides[k];setPos(sl.pos||{});setBends({...rd(key+'.bends',{}),...(sl.bends||{})});}else{setPos(rd(key,{}));setBends(rd(key+'.bends',{}));}},[I,ver]);
 const base=()=>from(I)==null;
 return {locked,pos,bends,slideAt:from(I),hasOwn:!!slides[I],
  set:(n,v)=>setPos(p=>({...p,[n]:v})),
  save:()=>{if(base())wr(key,cur.current.pos);},
  /* 18 Dec 2026: the shape you give an arrow is THAT arrow's shape on every step, also while it grows when the
      animation plays. It is kept for all steps, and no saved slide can bring back an older shape of the same arrow. */
   setBend:(k,v)=>{const b0=rd(key+'.bends',{});if(v)b0[k]=v;else delete b0[k];wr(key+'.bends',b0);
    const sl={...cur.current.slides};let ch=false;for(const i in sl){if(sl[i]&&sl[i].bends&&k in sl[i].bends){sl[i]={...sl[i],bends:{...sl[i].bends}};delete sl[i].bends[k];ch=true;}}
    if(ch){setSlides(sl);wr(key+'.slides',sl);wr(key+'.ts',Date.now());}
    setBends(b=>{const n={...b};if(v)n[k]=v;else delete n[k];return n;});},
  saveSlide:()=>{const n={...cur.current.slides,[I]:{pos:cur.current.pos,bends:cur.current.bends}};setSlides(n);wr(key+'.slides',n);wr(key+'.ts',Date.now());},
  dropSlide:()=>{const n={...cur.current.slides};delete n[I];setSlides(n);wr(key+'.slides',n);},
  canKeep:()=>!!dbR.current,
  keep:async()=>{const db=dbR.current;if(!db)throw new Error('not available here');const ts=Date.now();const v={ts,base:{pos:rd(key,{}),bends:rd(key+'.bends',{})},slides:cur.current.slides};
   await db.doc('layouts/'+key).set({json:JSON.stringify(v),ts});wr(key+'.ts',ts);},
  copy:()=>{const t=JSON.stringify({layoutKey:key,base:{pos:rd(key,{}),bends:rd(key+'.bends',{})},slides:cur.current.slides});try{navigator.clipboard.writeText(t);}catch(e){}return t;},
  reset:()=>{setPos({});setBends({});setSlides({});[key,key+'.bends',key+'.slides'].forEach(k=>{try{localStorage.removeItem(k);}catch(e){}});}};}

/* SlideBar: the buttons for slides, shown only while boxes are unlocked */
function SlideBar({lay,I}){const [msg,setMsg]=useState('');if(lay.locked)return null;const say=t=>{setMsg(t);setTimeout(()=>setMsg(''),2200);};
 return html`<span className="slidebar">
  <button onClick=${()=>{lay.saveSlide();say('Saved for step '+(I+1));}} title="Keep the boxes and arrow bends exactly like this for this step">Save slide</button>
  ${lay.hasOwn?html`<button onClick=${()=>{lay.dropSlide();say('Step '+(I+1)+' follows the slide before again');}}>Remove slide</button>`:null}
  <button onClick=${async()=>{try{await lay.keep();say('Saved permanently');}catch(e){say('Could not save permanently ('+((e&&(e.code||e.message))||'error')+') — use Copy layout');}}} title="Keep all slides for good, on every device; Claude can read them too">Save permanently</button>
  <button onClick=${()=>{lay.copy();say('Layout copied: paste it to Claude');}} title="Copy all saved slides, to paste to Claude">Copy layout</button>
  <span className="sbinfo">${msg||(lay.hasOwn?'Step '+(I+1)+' has its own slide':lay.slideAt!=null?'Uses the slide of step '+(lay.slideAt+1):'Base layout')} · drag a round handle to bend an arrow, double-click it to undo</span></span>`;}

/* usePlayer: the one player for every story. RULE: landing on a step by ANY way (slider, Prev, Next, keys) plays that step's animation;
   it never jumps to the end in an instant. While you drag the slider, the step under the knob plays; letting go plays it to the end. */
function usePlayer(STEPS,S0){const stateAt=i=>{let s={...S0};for(let k=0;k<=i;k++)s={...s,...STEPS[k].end(s)};return s;};
 const [I,setI]=useState(0),[st,setSt]=useState(()=>stateAt(0)),[playing,setPlaying]=useState(false),[stepping,setStepping]=useState(false);
 const tok=useRef(0),t0=useRef(0),spd=useRef(1),gap=useRef(DEFAULTS.pauseMs/1000),anim=useRef(false);
 const [fl,setFl]=useState([]);const fly=(label,cls,path,dur)=>new Promise(res=>setFl(f=>[...f,{id:Math.random(),label,cls,path,dur,res}]));
 const done=id=>setFl(f=>{const x=f.find(q=>q.id===id);if(x)x.res();return f.filter(q=>q.id!==id);});const clear=()=>setFl(f=>{f.forEach(q=>q.res('cancel'));return [];});
 const wait=my=>ms=>new Promise((r,j)=>setTimeout(()=>tok.current===my?r():j('stop'),ms/spd.current));
 async function playStep(n,my){const S=STEPS[n];t0.current=performance.now();setI(n);const base=stateAt(n-1);setSt(base);anim.current=true;
  const set=p=>{if(tok.current!==my)return;setSt(q=>({...q,...(typeof p==='function'?p(q):p)}));};
  if(S.play)await S.play(base,set,fly,wait(my));else{set(S.end(base));await wait(my)(600);}if(tok.current!==my)return false;setSt(stateAt(n));return true;}
 async function run(){const my=++tok.current;clear();let i=I;if(i>=STEPS.length-1){i=0;setI(0);setSt(stateAt(0));await new Promise(r=>setTimeout(r,300));}
  try{while(i<STEPS.length-1){if(!await playStep(i+1,my))return;i++;await wait(my)(gap.current*1000);}}catch(e){return;}
  if(tok.current===my){anim.current=false;setPlaying(false);}}
 const go=async i=>{i=Math.max(0,Math.min(STEPS.length-1,i));setPlaying(false);const my=++tok.current;clear();
  if(i===0){anim.current=false;setI(0);setSt(stateAt(0));setStepping(false);return;}
  setStepping(true);try{await playStep(i,my);}catch(e){}if(tok.current===my){anim.current=false;setStepping(false);}};
 const stop=()=>{tok.current++;clear();anim.current=false;setPlaying(false);setStepping(false);};
 const toggle=()=>{if(playing)stop();else{setStepping(false);setPlaying(true);}};
 useEffect(()=>{if(playing)run();},[playing]);
 useEffect(()=>{const k=e=>{if(e.target.closest&&e.target.closest('input'))return;if(e.key==='ArrowRight')go(I+1);else if(e.key==='ArrowLeft')go(I-1);else if(e.key===' '){e.preventDefault();toggle();}};addEventListener('keydown',k);return ()=>removeEventListener('keydown',k);},[I,playing]);
 return {I,st,playing,stepping,go,toggle,fl,done,t0,spd,gap,animating:()=>anim.current,STEPS};}

/* useVideoPlayer (18 Dec 2026): the player works like a VIDEO.
   • Each step's play() is run ONCE, very fast, on a pretend clock, and everything it does is written down with its time:
     every change of the picture and every flight. Nothing plays by itself after that.
   • The picture shown is worked out only from the clock: same moment = same picture, always.
   • Play moves the clock on; Pause stops it, and then NOTHING moves; dragging the slider sets the clock to that exact
     moment, forwards or backwards, smoothly, with no snapping. Between steps there is the pause you set (2 s default). */
function useVideoPlayer(STEPS,S0){const N=STEPS.length-1;const stateAt=i=>{let s={...S0};for(let k=0;k<=i;k++)s={...s,...STEPS[k].end(s)};return s;};
 const rec=useRef(null),[ready,setReady]=useState(false),T=useRef(0),spd=useRef(1),gap=useRef(DEFAULTS.pauseMs/1000),t0=useRef(0);
 const [view,setView]=useState({n:0,si:0,fl:''}),[playing,setPlaying]=useState(false),playR=useRef(false);playR.current=playing;
 const flush=()=>new Promise(r=>setTimeout(r,0));
 async function record(n,base){let vt=0,seq=0;const timers=[];let st={...base};const snaps=[{t:0,s:st}],flights=[];
  const set=p=>{const patch=typeof p==='function'?p(st):p;let ns={...st,...patch};if(ns.arrows&&ns.arrows!==st.arrows)ns={...ns,arrows:ns.arrows.map(a=>a.at!=null||!a.grow?a:{...a,at:vt,atStep:n})};st=ns;snaps.push({t:vt,s:st});};
  const later=ms=>new Promise(r=>timers.push({t:vt+ms,r,q:seq++}));
  const fly=(label,cls,path,dur)=>{flights.push({id:n+':'+flights.length,label,cls,path,t0:vt,dur});return later(dur);};
  const S=STEPS[n];let done=false;
  if(S.play){S.play(base,set,fly,later).then(()=>{done=true;},()=>{done=true;});
   for(let guard=0;guard<5000;guard++){await flush();if(!timers.length)break;timers.sort((a,b)=>a.t-b.t||a.q-b.q);const x=timers.shift();vt=Math.max(vt,x.t);x.r();}}
  else{set(S.end(base));vt=600;}
  const len=Math.max(vt,DEFAULTS.stillStepMs,...flights.map(f=>f.t0+f.dur));snaps.push({t:len,s:stateAt(n)});return {snaps,flights,len};}
 useEffect(()=>{let alive=true;(async()=>{const R=[{snaps:[{t:0,s:stateAt(0)}],flights:[],len:DEFAULTS.stillStepMs}];/* step 1 has its own time too, so it is shown */for(let n=1;n<=N;n++)R.push(await record(n,stateAt(n-1)));if(alive){rec.current=R;setReady(true);}})();return ()=>{alive=false;};},[]);
 const starts=()=>{const R=rec.current,g=gap.current*1000,o=[0];for(let n=1;n<=N;n++)o.push(o[n-1]+R[n-1].len+g);return o;};
 const total=()=>{if(!rec.current)return 1;const o=starts();return o[N]+rec.current[N].len;};
 const where=t=>{const o=starts(),R=rec.current;let n=0;while(n<N&&t>=o[n+1])n++;return {n,local:Math.max(0,Math.min(R[n].len,t-o[n]))};};
 /* draw the moment T: which step, which written-down picture, which flights are in the air */
 const show=()=>{if(!rec.current)return;const {n,local}=where(T.current);VCLOCK.on=true;VCLOCK.n=n;VCLOCK.local=local;const R=rec.current[n];let si=0;for(let i=0;i<R.snaps.length;i++)if(R.snaps[i].t<=local)si=i;
  const fl=R.flights.filter(f=>local>=f.t0&&local<f.t0+f.dur).map(f=>f.id).join(',');setView(v=>v.n===n&&v.si===si&&v.fl===fl?v:{n,si,fl});};
 useEffect(()=>{if(!ready)return;let raf,last=performance.now();const loop=now=>{const dt=now-last;last=now;
   if(playR.current){T.current=Math.min(total(),T.current+dt*spd.current);if(T.current>=total())setPlaying(false);}show();raf=requestAnimationFrame(loop);};raf=requestAnimationFrame(loop);return ()=>cancelAnimationFrame(raf);},[ready]);
 const seek=t=>{T.current=Math.max(0,Math.min(total(),t));show();};
 const go=i=>{i=Math.max(0,Math.min(N,i));setPlaying(false);if(!rec.current)return;const o=starts();seek(o[i]+rec.current[i].len);};
 const toggle=()=>{if(!rec.current)return;if(playing){setPlaying(false);return;}if(T.current>=total()-1)T.current=0;setPlaying(true);};
 useEffect(()=>{const k=e=>{if(e.target.closest&&e.target.closest('input'))return;if(e.key==='ArrowRight')go(view.n+1);else if(e.key==='ArrowLeft')go(view.n-1);else if(e.key===' '){e.preventDefault();toggle();}};addEventListener('keydown',k);return ()=>removeEventListener('keydown',k);},[view.n,playing]);
 const R=rec.current&&rec.current[view.n],st=R?R.snaps[Math.min(view.si,R.snaps.length-1)].s:stateAt(0);
 const fl=R&&view.fl?R.flights.filter(f=>view.fl.split(',').includes(f.id)):[];
 return {video:true,ready,I:view.n,st,playing,stepping:false,go,toggle,seek,fl,done:()=>{},t0,spd,gap,T,total,animating:()=>playR.current,STEPS};}
/* VScrub: the video slider. The knob sits at the clock's moment; dragging moves the clock smoothly (no snapping)
   and never starts playing. The time left is on the right; it reaches 0:00 exactly at the end. */
function VScrub({p}){const ref=useRef(null),fi=useRef(null),kn=useRef(null),lf=useRef(null);
 useEffect(()=>{let raf;const loop=()=>{const tot=p.total(),f=tot?p.T.current/tot:0,pc=(f*100)+'%';if(fi.current)fi.current.style.width=pc;if(kn.current)kn.current.style.left=pc;
   const t=Timeline.mmss((tot-p.T.current)/p.spd.current)+' left';if(lf.current&&lf.current.textContent!==t)lf.current.textContent=t;raf=requestAnimationFrame(loop);};loop();return ()=>cancelAnimationFrame(raf);},[]);
 const at=e=>{const r=ref.current.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*p.total();};
 const dn=e=>{e.preventDefault();ref.current.setPointerCapture(e.pointerId);const wasPlaying=p.playing;if(wasPlaying)p.toggle();p.seek(at(e));
  const mv=ev=>p.seek(at(ev));const up=ev=>{p.seek(at(ev));ref.current.removeEventListener('pointermove',mv);ref.current.removeEventListener('pointerup',up);ref.current.removeEventListener('pointercancel',up);};
  ref.current.addEventListener('pointermove',mv);ref.current.addEventListener('pointerup',up);ref.current.addEventListener('pointercancel',up);};
 return html`<div className="scrub" ref=${ref} onPointerDown=${dn} role="slider" aria-label="Progress"><div className="tr"></div><div className="fi" ref=${fi}></div><div className="kn" ref=${kn}></div><span ref=${lf} style=${{position:'absolute',left:'100%',top:'50%',transform:'translateY(-50%)',marginLeft:'12px',whiteSpace:'nowrap',font:'500 13px -apple-system,system-ui,sans-serif',fontVariantNumeric:'tabular-nums',color:'rgba(255,255,255,.62)'}}></span></div>`;}

/* Player: the dock under every story · smooth slider without dots, Prev / Play / Next, speed and pause between steps */
function Player({p,est}){const [spd,setSpd]=useState(1),[gap,setGap]=useState(DEFAULTS.pauseMs/1000);const SP=DEFAULTS.speeds;const I=p.I;
 return html`<div className="dock">
  ${p.video?html`<${VScrub} p=${p}/>`:html`<${Scrub} steps=${p.STEPS} est=${est} gap=${p.gap} I=${I} playing=${p.playing||p.stepping} t0=${p.t0} speed=${p.spd} onSeek=${k=>p.go(k)}/>`}
  <div className="pill">
   <button aria-label="Previous step" onClick=${()=>p.go(I-1)}><svg viewBox="0 0 24 24"><path d="M6 5v14M18 5l-9 7 9 7z"/></svg></button>
   <button aria-label=${p.playing?'Pause':'Play'} onClick=${p.toggle}><svg viewBox="0 0 24 24">${p.playing?html`<path d="M9 5v14M15 5v14"/>`:html`<path d="M8 5l11 7-11 7z"/>`}</svg></button>
   <button aria-label="Next step" onClick=${()=>p.go(I+1)}><svg viewBox="0 0 24 24"><path d="M18 5v14M6 5l9 7-9 7z"/></svg></button>
   <span className="sep"></span>
   <button aria-label="Speed" onClick=${()=>{const n=SP[(SP.indexOf(spd)+1)%SP.length];p.spd.current=n;setSpd(n);}}>${spd}×</button>
   <label htmlFor="gap">pause <input id="gap" type="range" min="0" max="5" step="0.5" value=${gap} onInput=${e=>{p.gap.current=+e.target.value;setGap(+e.target.value);}}/>${gap} s</label>
  </div></div>`;}

return {DEFAULTS,edgeTip,Timeline,speakable,check,pipePath,PIPE,useVideoPlayer,VScrub,VFlyer,VCLOCK,assign,blink,methodCall,partsIn,useLayout,SlideBar,Val,Slot,valTokens,usePlayer,Player,useState,useEffect,useRef,useLayoutEffect,createContext,useContext,useCallback,html,Reg,useRegistry,ScaleCtx,rectOf,useRect,CFG,loadL,Lay,BoxArrows,Box,Anchor,COL,Arrow,tokens,Code,PromiseBox,VarBox,Flyer,Scrub,Pipe};
})();
