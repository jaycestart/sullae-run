/* 게임 규칙 전부. 브라우저(연습·내 캐릭터 예측)와 서버(온라인 판정)가 똑같은 이 파일을 쓴다. */
(function(root){
const MAPS=typeof module!=='undefined'?require('./maps.js'):root.SULLAE_MAPS;
const T=40,STEP=1/60,G=1900,JV=760,PADV=1180,SPD=290,ROUND=60,WIN=3,PW=28,PH=30;
const CHARS=[{n:'모찌',c:'#ff6b9a'},{n:'콩',c:'#4aa8ff'},{n:'귤',c:'#ffb020'},{n:'민트',c:'#3ad3a4'}];
const ITEMS=['shoe','spring','ice'];
const LV=[{react:.45,miss:.25,speed:.84},{react:.22,miss:.08,speed:.94},{react:.1,miss:0,speed:1}];
// 입력은 비트 하나씩: 왼쪽1 오른쪽2 점프4 아래8
const L=1,R=2,J=4,D=8;

const grids=MAPS.map(m=>{const g=new Uint8Array(m.w*m.h);
 for(const[x,y,w]of m.plat)for(let i=0;i<w;i++)g[y*m.w+x+i]=2;
 for(const[x,y,w,h]of m.solid)for(let j=0;j<h;j++)for(let i=0;i<w;i++)g[(y+j)*m.w+x+i]=1;
 return g});
function tile(mi,x,y){const m=MAPS[mi];return x<0||y<0||x>=m.w||y>=m.h?1:grids[mi][y*m.w+x]}
const ccx=p=>p.x+PW/2,feet=p=>p.y+PH;
const TIMERS=['stun','immune','shoe','spring','frozen','drop','lock'];

function newPlayer(i,name,human){return{i,name,human,score:0,x:0,y:0,vx:0,vy:0,face:1,ground:false,coyote:0,prevJ:false,
 stun:0,immune:0,shoe:0,spring:0,frozen:0,drop:0,lock:0,ai:null}}

/* 한 캐릭터를 한 걸음(1/60초) 움직인다. 무작위가 없어야 서버와 예측이 같은 답을 낸다. */
function move(p,bits,mi,isIt,speedMul,ev){
 const dt=STEP;for(const k of TIMERS)if(p[k]>0)p[k]=Math.max(0,p[k]-dt);
 if(p.stun>0)bits=0;
 const dir=p.lock>0?0:(bits&R?1:0)-(bits&L?1:0);if(dir)p.face=dir;
 if(p.lock<=0){const spd=SPD*(isIt?1.1:1)*(p.shoe>0?1.4:1)*speedMul;p.vx+=(dir*spd-p.vx)*Math.min(1,dt*(p.ground?14:7))}
 const jump=!!(bits&J),press=jump&&!p.prevJ;p.prevJ=jump;
 if(press&&(p.ground||p.coyote>0)){p.vy=-JV*(p.spring>0?1.3:1);p.ground=false;p.coyote=0;ev&&ev('jump',p)}
 if(!jump&&p.vy<-250&&p.vy>-JV*1.31&&!p.padded)p.vy+=G*dt*1.3;
 if(bits&D&&p.ground&&onlyPlat(p,mi)){p.drop=.2;p.ground=false}
 p.vy=Math.min(p.vy+G*dt,1100);
 // 좌우: 벽에 부딪히면 튕겨 나온다
 p.x+=p.vx*dt;
 const y0=Math.floor((p.y+1)/T),y1=Math.floor((p.y+PH-1)/T),cx=p.vx>0?Math.floor((p.x+PW)/T):Math.floor(p.x/T);
 if(p.vx)for(let y=y0;y<=y1;y++)if(tile(mi,cx,y)===1){
  p.x=p.vx>0?cx*T-PW-.01:(cx+1)*T+.01;
  if(Math.abs(p.vx)>110){p.vx=-Math.sign(p.vx)*Math.max(330,Math.abs(p.vx));p.lock=.17;ev&&ev('bounce',p)}else p.vx=0;
  break}
 // 위아래
 const pf=feet(p),was=p.ground;p.y+=p.vy*dt;p.ground=false;
 const x0=Math.floor((p.x+2)/T),x1=Math.floor((p.x+PW-2)/T);
 if(p.vy>=0){const ty=Math.floor(feet(p)/T);
  for(let x=x0;x<=x1;x++){const t=tile(mi,x,ty);if(t===1||(t===2&&p.drop<=0&&pf<=ty*T+.5)){p.y=ty*T-PH;p.vy=0;p.ground=true;p.padded=false;break}}
 }else{const ty=Math.floor(p.y/T);for(let x=x0;x<=x1;x++)if(tile(mi,x,ty)===1){p.y=(ty+1)*T+.01;p.vy=0;break}}
 if(p.ground){const c=Math.floor(ccx(p)/T),r=Math.floor((feet(p)-5)/T);
  for(const[a,b]of MAPS[mi].pad)if(a===c&&b===r){p.vy=-PADV;p.ground=false;p.padded=true;ev&&ev('pad',p);break}}
 if(p.ground){p.coyote=.08;if(!was)ev&&ev('land',p)}else p.coyote-=dt}
function onlyPlat(p,mi){const ty=Math.floor((feet(p)+2)/T);let any=false;
 for(let x=Math.floor((p.x+2)/T);x<=Math.floor((p.x+PW-2)/T);x++){const t=tile(mi,x,ty);if(t===1)return false;if(t===2)any=true}return any}

/* ---- 봇 길찾기 ---- nav.js 는 실제 move() 로 뛰어 보고 성공한 길만 담는다 */
const stand=(mi,x,y)=>tile(mi,x,y)!==1&&y+1<=MAPS[mi].h&&tile(mi,x,y+1)>0;
// 방식: 0 걷기 1 떨어지기 2 발판 아래로 3 점프 4 점프 후 위에서 꺾기 5 튕김판 6 튕김판 후 위에서 꺾기
function drive(p,tx,ty,how,fresh){
 const dx=tx-ccx(p)-p.vx*(p.ground?.05:.1);let b=Math.abs(dx)>8?(dx>0?R:L):0;
 if((how===4||how===6)&&feet(p)>ty+2)b=0;
 if((how===3||how===4)&&(fresh||p.vy<0))b|=J;
 if(how===2&&p.ground)b=D;
 return b}
let NAV=null;
function loadNav(raw){NAV=raw.map((m,mi)=>{const id=new Map();m.n.forEach(([x,y],k)=>id.set(y*MAPS[mi].w+x,k));
 const out=m.n.map(()=>[]),inn=m.n.map(()=>[]);for(const[a,b,how,t]of m.e){out[a].push({b,how,t});inn[b].push({b:a,how,t})}
 return{n:m.n,id,out,inn}})}
function nodeOf(p,mi){const w=MAPS[mi].w,n=NAV[mi],y=Math.floor((feet(p)-5)/T);
 for(const px of[ccx(p),p.x+2,p.x+PW-2])for(let d=0;d<(p.ground?1:12);d++){const k=n.id.get((y+d)*w+Math.floor(px/T));if(k!==undefined)return k;if(tile(mi,Math.floor(px/T),y+d)===1)break}
 return-1}
function spread(mi,from,limit){const n=NAV[mi],N=n.n.length,dist=new Float64Array(N).fill(1e9),prev=new Array(N).fill(null),done=new Uint8Array(N);
 if(from<0)return{dist,prev};dist[from]=0;const heap=[[0,from]];
 while(heap.length){const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=heap[i][0])break;[heap[c],heap[i]]=[heap[i],heap[c]];i=c}}
  const a=top[1];if(done[a])continue;done[a]=1;
  for(const e of n.out[a]){const d=dist[a]+e.t;if(d>=dist[e.b]||(limit&&d>=limit[e.b]))continue;dist[e.b]=d;prev[e.b]={a,e};heap.push([d,e.b]);let i=heap.length-1;while(i&&heap[(i-1)>>1][0]>heap[i][0]){const q=(i-1)>>1;[heap[q],heap[i]]=[heap[i],heap[q]];i=q}}}
 return{dist,prev}}
function firstEdge(prev,from,to){let e=null,k=to;for(let g=0;k!==from&&g<2000;g++){const p=prev[k];if(!p)return null;e=p.e;k=p.a}return e}

function ai(w,p,rand){
 const mi=w.mapI,lv=LV[w.level],a=p.ai||(p.ai={t:0,edge:null,age:0,fresh:false,flee:-1}),it=w.players[w.it],isIt=it===p;
 a.t-=STEP;a.age+=STEP;
 const node=p.ground?nodeOf(p,mi):-1;
 if(a.edge&&p.ground&&a.age>.12&&(node!==a.from||a.age>1.8||(a.edge.how>=3&&a.age>.3))){a.edge=null}
 let tgt=null;
 if(isIt){let bd=1e9;for(const q of w.players){if(q===p)continue;const d=Math.hypot(ccx(q)-ccx(p),q.y-p.y)+(q.immune>0?500:0);if(d<bd){bd=d;tgt=q}}
  const dx=ccx(tgt)-ccx(p),dy=tgt.y-p.y;
  // 손 닿을 거리면 길찾기 대신 바로 덮친다
  if(!a.edge&&Math.abs(dx)<110&&Math.abs(dy)<50&&clear(mi,p,dx)){let b=Math.abs(dx)>4?(dx>0?R:L):0;if(dy<-18&&p.ground&&!p.prevJ)b|=J;else if(p.vy<0)b|=J;return b}}
 if(!a.edge&&node>=0&&(a.t<=0||a.go)){
  if(a.t<=0){a.t=lv.react*(.7+rand()*.6);a.idle=rand()<lv.miss?.25:0}
  let goal=-1,res;
  if(isIt){const tn=nodeOf(tgt,mi);res=spread(mi,node);goal=tn}
  else{
   const itn=nodeOf(it,mi),far=spread(mi,itn).dist;res=spread(mi,node,far.map(d=>d*.92-.08));
   let best=-1e9;const danger=far[node];
   for(let k=0;k<far.length;k++)if(res.dist[k]<1e9){let s=Math.min(far[k],6)-res.dist[k]*(danger<1.6?.15:.45)+(k===a.flee?.35:0);if(s>best){best=s;goal=k}}
   if(danger>1.5)for(const q of w.items){const k=NAV[mi].id.get(Math.floor(q.y/T)*MAPS[mi].w+Math.floor(q.x/T));if(k!==undefined&&res.dist[k]<2.5){goal=k;break}}
   a.flee=goal}
  a.go=false;
  if(goal>=0&&goal!==node){const e=firstEdge(res.prev,node,goal);if(e){a.edge=e;a.from=node;a.age=0;a.fresh=true}}
 }
 if(a.idle>0){a.idle-=STEP;if(!a.edge)return 0}
 if(a.edge){const[nx,ny]=NAV[mi].n[a.edge.b],[fx]=NAV[mi].n[a.from],how=a.edge.how,off=fx*T+T/2-ccx(p);
  a.go=true;
  if(a.fresh&&how>=2&&how<5&&p.ground){ // 출발 칸 가운데로 맞춘 뒤 뛴다
   if(Math.abs(off)>(how===2?4:11)){a.age=0;return off>0?R:L}
   if(p.prevJ&&how>=3){return 0}
   a.age=0}
  const b=drive(p,nx*T+T/2,(ny+1)*T,how,a.fresh);a.fresh=false;return b}
 return 0}
function clear(mi,p,dx){const y=Math.floor((p.y+PH/2)/T),a=Math.floor(ccx(p)/T),b=Math.floor((ccx(p)+dx)/T);for(let x=Math.min(a,b);x<=Math.max(a,b);x++)if(tile(mi,x,y)===1)return false;return true}

/* ---- 경기 ---- mode: count → play → end → (count | over) */
function newWorld(list,mapOpt,level,rand=Math.random){
 const w={players:list.map((q,i)=>newPlayer(i,q.name,q.human)),mapOpt,level,round:0,items:[],ev:[],tick:0,rand,nid:1};newRound(w);return w}
function newRound(w){
 w.round++;w.mapI=w.mapOpt<0?(w.round-1)%MAPS.length:w.mapOpt;w.items=[];w.itemT=4;w.timer=ROUND;w.mode='count';w.count=3;
 const sp=[...MAPS[w.mapI].spawn];for(let i=sp.length-1;i>0;i--){const j=Math.floor(w.rand()*(i+1));[sp[i],sp[j]]=[sp[j],sp[i]]}
 w.players.forEach((p,k)=>{const[x,y]=sp[k];Object.assign(p,newPlayer(p.i,p.name,p.human),{score:p.score,x:x*T+T/2-PW/2,y:(y+1)*T-PH,ground:true,face:x<MAPS[w.mapI].w/2?1:-1})});
 w.it=Math.floor(w.rand()*w.players.length)}
function emit(w,k,p,x){w.ev.push([k,p.i,Math.round(ccx(p)),Math.round(p.y+PH/2),x||0])}
/* inputs(p) → 이번 틱에 적용할 입력 비트 배열 (사람만 물어본다) */
function step(w,inputs){
 w.tick++;const ev=(k,p)=>emit(w,k,p);
 const run=(p,b)=>move(p,w.mode==='play'?b:0,w.mapI,w.players[w.it]===p,p.human?1:LV[w.level].speed,ev);
 if(w.mode==='over')return;
 if(w.mode==='count'){for(const p of w.players)if(p.human)inputs(p);w.count-=STEP;if(w.count<=0)w.mode='play';return}
 for(const p of w.players){if(p.human)for(const b of inputs(p))run(p,b);else run(p,w.mode==='play'?ai(w,p,w.rand):0)}
 if(w.mode==='end'){w.endT-=STEP;if(w.endT<=0){if(Math.max(...w.players.map(p=>p.score))>=WIN)w.mode='over';else newRound(w)}return}
 w.timer-=STEP;
 w.itemT-=STEP;if(w.itemT<=0){w.itemT=3+w.rand()*3;if(w.items.length<5)addItem(w)}
 for(const p of w.players)w.items=w.items.filter(q=>{if(Math.abs(ccx(p)-q.x)>26||Math.abs(p.y+PH/2-q.y)>28)return true;
  if(q.k==='ice'){for(const o of w.players)if(o!==p)o.stun=o.frozen=1.5}else p[q.k]=5;
  emit(w,'item',p,q.k);return false});
 const it=w.players[w.it];
 if(it.stun<=0)for(const q of w.players){if(q===it||q.immune>0)continue;
  if(Math.abs(ccx(q)-ccx(it))<PW+4&&Math.abs(q.y-it.y)<PH+2){w.it=q.i;it.immune=2.5;q.stun=.8;q.frozen=0;q.vx=Math.sign(it.vx)*170;q.vy=-260;q.ground=false;emit(w,'tag',q);break}}
 if(w.timer<=0){w.timer=0;const out=w.players[w.it];for(const p of w.players)if(p!==out)p.score++;emit(w,'boom',out);w.mode='end';w.endT=2.8}}
function addItem(w){const n=NAV[w.mapI].n;for(let g=0;g<20;g++){const[x,y]=n[Math.floor(w.rand()*n.length)];if(MAPS[w.mapI].pad.some(q=>q[0]===x&&q[1]===y))continue;
 w.items.push({id:w.nid++,k:ITEMS[Math.floor(w.rand()*3)],x:x*T+T/2,y:y*T+T/2});return}}

const api={MAPS,CHARS,ITEMS,LV,T,STEP,ROUND,WIN,PW,PH,L,R,J,D,TIMERS,tile,stand,move,drive,newPlayer,newWorld,step,loadNav,ccx,feet,nodeOf,spread,get nav(){return NAV}};
if(typeof module!=='undefined')module.exports=api;else{root.SullaeCore=api;if(root.SULLAE_NAV)loadNav(root.SULLAE_NAV)}
})(typeof window!=='undefined'?window:globalThis);
