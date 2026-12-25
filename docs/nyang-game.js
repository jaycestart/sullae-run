/* 누가 범인이냥 — 맵, 규칙, 심판, 봇. 브라우저(혼자 하기)와 Render 서버(온라인)가 이 파일 하나를 같이 쓴다. */
(function(root){
'use strict';
const VER=5,T=48,R=13,SPEED=270,GHOST_SPEED=350,HATS=12,ACCS=8;
const MAX_CATS=15,SPOT_R=118,TAG_FREEZE=8,TAG_BOOST=1.1;
/* 맵: 5x4 칸 배치(#=방)와 씨앗 값만 적으면 방 크기·복도·가구·임무 자리·환풍구가 똑같이 만들어진다 */
const DEFS=[
 {name:'해저 연구소',icon:'🌊',seed:11,mask:'####.#####.###########',fx:'bubble',hue:195,sat:32,wall:'#12506b',deep:'#04131f',props:['🐠','🪸','📦','⚙️'],air:['🫧','산소가 새요','산소 밸브'],
  rooms:['식당','의무실','잠수정 도크','기관실','발전실','창고','관제실','수조실','산호 온실','통신실','기록실','진주 금고','해초 농장','잠수복실','소나실','심해 전망대','세탁실','침실']},
 {name:'눈보라 산장',icon:'🏔️',seed:23,mask:'.###.###############',fx:'snow',hue:28,sat:30,wall:'#5b3a26',deep:'#0d1420',props:['🪵','🌲','🛷','📦'],air:['🔥','난방이 꺼져 얼어붙어요','보일러'],
  rooms:['벽난로 거실','주방','스키 창고','서재','다락방','와인 창고','사우나','보일러실','온실','손님방','당구장','장작 헛간','전망 테라스','박제 전시실','세탁실','무전실','식품 저장고','현관']},
 {name:'사막 유적',icon:'🏜️',seed:37,mask:'#####.####.####.####',fx:'sand',hue:40,sat:42,wall:'#8a6428',deep:'#1c1305',props:['🏺','🌵','🗿','📦'],air:['⏳','모래가 차올라요','모래 수문'],
  rooms:['왕의 광장','보물방','석상 복도','별 관측소','우물','발굴 캠프','벽화의 방','향료 창고','오아시스','제단','두루마리 방','낙타 우리','해시계 뜰','도굴꾼 굴','시장터','북의 방','등불 창고','거울 방']},
 {name:'밤의 놀이공원',icon:'🎡',seed:41,mask:'##.##################',fx:'spark',hue:275,sat:34,wall:'#5b2a86',deep:'#0c0618',props:['🎈','🎁','🍿','🎯'],air:['🎢','롤러코스터가 폭주해요','비상 제동기'],
  rooms:['분수 광장','매표소','회전목마','거울 미로','솜사탕 가게','범퍼카장','관람차 밑','인형 창고','불꽃 무대','사격장','귀신의 집','조종실','분장실','오락실','기념품점','물총 연못','풍선 공방','직원 휴게실','풍차 밑']},
 {name:'화산 온천',icon:'🌋',seed:58,mask:'####.###############',fx:'ember',hue:8,sat:34,wall:'#7a2a1d',deep:'#150403',props:['🪨','♨️','🪣','📦'],air:['🌋','용암이 올라와요','용암 수문'],
  rooms:['대온천','탈의실','달걀 삶는 곳','광석 창고','증기 터널','우유 매점','찜질방','펌프실','유황 정원','안마실','전망 다리','수건 창고','탁구장','지열 발전실','약초탕','객실','얼음방','북 치는 방','장독대']},
 {name:'구름 비행선',icon:'🎈',seed:73,mask:'.##################.',fx:'cloud',hue:215,sat:26,wall:'#3d5a8a',deep:'#0a1530',props:['🧳','🪁','🛢️','📦'],air:['💨','기압이 떨어져요','기압 밸브'],
  rooms:['연회장','조타실','프로펠러실','지도실','풍선 정비실','화물칸','주방','망루','구름 정원','우편실','객실','악기실','낙하산 창고','기상 관측실','엔진실','도서관','세탁실','갑판']},
];
const KINDS=[['wire','전선 잇기'],['code','출입 코드 입력'],['upload','자료 전송'],['valve','밸브 잠그기'],['fish','생선 배급'],['jelly','해파리 쫓기'],['simon','발전기 점검']];
function makeMap(def,id){
 let seed=def.seed;const rand=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const COLS=5,ROWS=4,CW=19,CH=17,W=COLS*CW+2,H=ROWS*CH+2;
 const cells=[];for(let i=0;i<COLS*ROWS;i++)if(def.mask[i]==='#')cells.push(i);
 let hub=cells[0],hd=1e9;for(const i of cells){const d=Math.abs(i%COLS-2)+Math.abs((i/COLS|0)-1.4);if(d<hd){hd=d;hub=i}}
 const order=[hub,...cells.filter(i=>i!==hub)],ROOMS=[],at={};
 order.forEach((i,k)=>{const cx=1+(i%COLS)*CW+9,cy=1+(i/COLS|0)*CH+8;
  const w=k?11+2*Math.floor(rand()*3):15,h=k?9+2*Math.floor(rand()*3):13;
  at[i]={n:def.rooms[k],x:cx-(w>>1),y:cy-(h>>1),w,h,cx,cy};ROOMS.push(at[i])});
 const pairs=[];for(const i of cells){if(i%COLS<COLS-1&&at[i+1])pairs.push([i,i+1]);if(at[i+COLS])pairs.push([i,i+COLS])}
 const par={},find=i=>par[i]==null||par[i]===i?i:(par[i]=find(par[i])),HALLS=[];
 for(const[a,b]of mix(pairs)){const x=find(a),y=find(b);if(x===y&&rand()>.4)continue;if(x!==y)par[x]=y;
  const A=at[a],B=at[b];HALLS.push(b===a+1?[A.cx,A.cy-1,B.cx-A.cx+1,3]:[A.cx-1,A.cy,3,B.cy-A.cy+1])}
 const walk=new Uint8Array(W*H),prop=new Uint8Array(W*H),PROPS=[];
 for(const r of ROOMS.map(r=>[r.x,r.y,r.w,r.h]).concat(HALLS))
  for(let y=r[1];y<r[1]+r[3];y++)for(let x=r[0];x<r[0]+r[2];x++)walk[y*W+x]=1;
 ROOMS.forEach((r,k)=>{if(!k||r.h<11)return;
  for(const[x,y]of mix([[r.x+2,r.y+2],[r.x+r.w-4,r.y+2],[r.x+2,r.y+r.h-4],[r.x+r.w-4,r.y+r.h-4]]).slice(0,1+Math.floor(rand()*3))){
   PROPS.push([x,y,2,2,def.props[Math.floor(rand()*def.props.length)]]);
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){walk[(y+j)*W+x+i]=0;prop[(y+j)*W+x+i]=1}}});
 ROOMS.forEach((r,k)=>{if(!k||r.h>=11)return; // 낮은 방은 통로를 막지 않게 벽 쪽에 붙인다
  const h=def.seed*31+k*17,side=h>>2&1,at=[[r.x+2,r.y+1],[r.x+r.w-4,r.y+r.h-3]];
  for(const[x,y]of h&1?at:[at[side]]){PROPS.push([x,y,2,2,def.props[(h+x)%def.props.length]]);
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){walk[(y+j)*W+x+i]=0;prop[(y+j)*W+x+i]=1}}});
 const c=(x,y)=>({x:(x+.5)*T,y:(y+.5)*T});
 /* 숨을 자리: 가구 한가운데(x,y)와 그 앞에 설 곳(sx,sy) */
 const SPOTS=PROPS.map(([x,y])=>{const g=[[x,y+2],[x+1,y+2],[x,y-1],[x+1,y-1],[x+2,y],[x-1,y]].find(([a,b])=>walk[b*W+a])||[x,y+2],q=c(g[0],g[1]);return{x:(x+1)*T,y:(y+1)*T,sx:q.x,sy:q.y}});
 const corner=(r,n)=>c(n&1?r.x+r.w-2:r.x+1,n&2?r.y+r.h-2:r.y+1);
 const BUTTON=c(ROOMS[0].cx,ROOMS[0].cy);
 const outer=ROOMS.slice(1),far=outer.slice().sort((a,b)=>Math.abs(b.cx-ROOMS[0].cx)+Math.abs(b.cy-ROOMS[0].cy)-Math.abs(a.cx-ROOMS[0].cx)-Math.abs(a.cy-ROOMS[0].cy));
 const fl=far[0],a1=far[1],a2=far.slice(2).sort((p,q)=>Math.abs(q.cx-a1.cx)+Math.abs(q.cy-a1.cy)-Math.abs(p.cx-a1.cx)-Math.abs(p.cy-a1.cy))[0];
 const FIX={lights:[{...corner(fl,3),n:fl.n+' 두꺼비집'}],air:[a1,a2].map(r=>({...corner(r,3),n:r.n+' '+def.air[2]}))};
 const VENTS=[];mix(outer).slice(0,12).sort((p,q)=>p.cx-q.cx||p.cy-q.cy).forEach((r,k)=>VENTS.push({...corner(r,0),net:k/3|0}));
 const slots=[];for(const n of[1,2])for(const r of mix(outer))slots.push(corner(r,n));
 const STATIONS=slots.slice(0,28).map((p,k)=>({k:KINDS[k%7][0],n:KINDS[k%7][1],...p}));
 const roomAt=(x,y)=>{const tx=x/T,ty=y/T;for(const r of ROOMS)if(tx>=r.x&&tx<r.x+r.w&&ty>=r.y&&ty<r.y+r.h)return r.n;return '복도'};
 const solid=(x,y)=>{const tx=Math.floor(x/T),ty=Math.floor(y/T);return tx<0||ty<0||tx>=W||ty>=H||!walk[ty*W+tx]};
 const free=(x,y,r=R)=>!(solid(x-r,y-r)||solid(x+r,y-r)||solid(x-r,y+r)||solid(x+r,y+r));
 function move(p,dx,dy,ghost){
  if(ghost){p.x=Math.max(T,Math.min((W-1)*T,p.x+dx));p.y=Math.max(T,Math.min((H-1)*T,p.y+dy));return}
  const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/8)||1;
  for(let i=0;i<n;i++){if(free(p.x+dx/n,p.y))p.x+=dx/n;if(free(p.x,p.y+dy/n))p.y+=dy/n}}
 function los(a,b){const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.ceil(d/16);
  for(let i=1;i<n;i++){const k=Math.floor((a.y+(b.y-a.y)*i/n)/T)*W+Math.floor((a.x+(b.x-a.x)*i/n)/T);if(!walk[k]&&!prop[k])return false}return true}
 function path(a,b){
  const s=Math.floor(a.y/T)*W+Math.floor(a.x/T),g=Math.floor(b.y/T)*W+Math.floor(b.x/T);
  if(s===g)return[{x:b.x,y:b.y}];
  const prev=new Int32Array(W*H).fill(-1),q=[s];prev[s]=s;
  for(let h=0;h<q.length&&prev[g]<0;h++){const u=q[h],x=u%W;
   for(const v of[x>0?u-1:-1,x<W-1?u+1:-1,u-W,u+W])if(v>=0&&v<W*H&&walk[v]&&prev[v]<0){prev[v]=u;q.push(v)}}
  if(prev[g]<0)return null;
  const out=[];for(let u=g;u!==s;u=prev[u])out.push(c(u%W,(u/W)|0));
  out.push(c(s%W,(s/W)|0));out.reverse();out.push({x:b.x,y:b.y});return out}
 return{id,def,W,H,ROOMS,HALLS,PROPS,walk,prop,SPOTS,STATIONS,BUTTON,FIX,VENTS,roomAt,solid,free,move,los,path};
}
const MAPS=DEFS.map(makeMap);
const COLORS=[['#ef5350','빨강'],['#4a7dff','파랑'],['#38b861','초록'],['#ff8ac6','분홍'],['#ff9f2e','주황'],['#f4d738','노랑'],['#59606e','검정'],['#e9edf3','하양'],['#9b5de5','보라'],['#35d0d6','민트'],['#96603c','갈색'],['#a4d63e','연두'],['#2b479c','남색'],['#ffc39c','살구'],['#93a1b0','회색']];
const BOTNAMES=['치즈','나비','두부','까미','호두','망고','모찌','콩이','보리','감자','라떼','우유','단추','구름','솜이','누룽지','초코','인절미','쿠키','방울','까망','별이'];
const KILL_R=88,USE_R=78,REPORT_R=150,VISION=350,VISION_DARK=145;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rnd=n=>Math.floor(Math.random()*n),pick=a=>a[rnd(a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};

function createRoom(code,opts){
 opts=opts||{};
 const cfg={total:8,imps:2,tasks:4,cool:25,talk:25,vote:30,doctor:1,police:1,map:-1,mode:0,speed:100,time:90,seek:1,hide:20,htime:105};
 let M=MAPS[0],tag=false,hide=false,tagLeft=0,callT=0;
 const rate=p=>cfg.speed/100*(tag&&p.role==='imp'?TAG_BOOST:1);
 let players=[],nextId=1,phase='lobby',host=0,time=0,bodies=[],sab=null,sabCool=15,meet=null,eject=null,end=null,netT=0,closed=false,timer=null,last=Date.now(),keepUntil=0,ejectMsg=null,endMsg=null;
 const newKey=()=>{const a=new Uint32Array(4);if(root.crypto&&root.crypto.getRandomValues)root.crypto.getRandomValues(a);else for(let i=0;i<4;i++)a[i]=Math.random()*4294967296;return Array.from(a,n=>n.toString(36)).join('-')};
 const by=id=>players.find(p=>p.id===id);
 const humans=()=>players.filter(p=>!p.bot);
 const living=()=>players.filter(p=>p.alive);
 const send=(p,o)=>{if(p.conn)try{p.conn.send(JSON.stringify(o))}catch(e){}};
 const all=o=>{for(const p of players)send(p,o)};
 const clean=(s,n)=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g,'').trim().slice(0,n);
 // 욕설은 별표로 가린다. '시발점', '다시 발표'처럼 멀쩡한 말은 남긴다
 const BAD=/(?<![다잠혹역즉])[시씨씹][.\-_*~!1]{0,3}[발벌팔](?![점역차표전견송])|[ㅅㅆ][.\-_*~!1]{0,3}ㅂ|병[.\-_*~!1]{0,3}신(?!춘)|ㅂㅅ|ㅄ|지랄|ㅈㄹ|좆|존나|개새끼|씹새|[이저그]새끼|새끼야|미친[놈년]|느금마?|니애미|니미럴|엠창|\bf+u+c+k\w*|\bshit\w*|\bbitch\w*|\bcunt\w*|\basshole\w*|\bnigg\w*/gi;
 const mask=s=>s.replace(BAD,m=>'*'.repeat(m.length));
 const freeColor=want=>{const used=new Set(players.map(p=>p.color));if(!used.has(want)&&COLORS[want])return want;for(let i=0;i<COLORS.length;i++)if(!used.has(i))return i;return 0};
 function add(name,color,conn,bot){
  const p={id:nextId++,name,color:freeColor(color),conn,bot,x:M.BUTTON.x,y:M.BUTTON.y+120,alive:true,role:'crew',tasks:[],cd:0,calls:1,vent:-1,ep:0,face:1,mt:0,ai:null,chatT:0,job:null,used:false,shield:false,checked:null,hat:bot?rnd(HATS):0,acc:bot&&rnd(2)?rnd(ACCS):0,frz:0,hid:-1};
  players.push(p);return p}
 function lobby(){all({t:'lobby',code,phase,host,cfg,players:players.map(p=>({id:p.id,name:p.name,color:p.color,hat:p.hat,acc:p.acc}))})}
 function place(){const ps=players;ps.forEach((p,i)=>{const a=i/ps.length*Math.PI*2;p.x=M.BUTTON.x+Math.cos(a)*205;p.y=M.BUTTON.y-24+Math.sin(a)*150;if(!M.free(p.x,p.y)){p.x=M.BUTTON.x;p.y=M.BUTTON.y+100}p.vent=-1;p.ep++;p.mt=time;send(p,{t:'pos',x:p.x,y:p.y,ep:p.ep});if(p.bot){const o=p.ai;p.ai=newAI();if(o&&phase==='meet'){p.ai.sus=o.sus;p.ai.saw=o.saw}}})}
 function start(){
  players=players.filter(p=>!p.bot);
  M=MAPS[cfg.map<0?rnd(MAPS.length):cfg.map];tag=cfg.mode>0;hide=cfg.mode===2;tagLeft=hide?cfg.htime+cfg.hide:cfg.time+TAG_FREEZE;
  const names=shuffle(BOTNAMES.filter(n=>!players.some(p=>p.name===n)));
  while(players.length<cfg.total)add(names.pop(),rnd(COLORS.length),null,true);
  const N=players.length,maxImp=N<7?1:N<9?2:N<12?3:4,n=tag?Math.min(cfg.seek,Math.max(1,Math.floor(N/3))):Math.min(cfg.imps,maxImp);
  let order=shuffle(players);
  const me0=opts.force&&humans()[0],want=me0&&opts.force();
  if(want==='imp')order=[me0,...order.filter(p=>p!==me0)];else if(want)order=[...order.filter(p=>p!==me0),me0];
  order.forEach((p,i)=>{p.role=i<n?'imp':'crew';p.alive=true;p.calls=1;p.cd=12;
   const kinds=shuffle(M.STATIONS.map((s,j)=>j)),seen=new Set(),ts=[];
   for(const j of kinds){if(ts.length>=cfg.tasks)break;if(seen.has(M.STATIONS[j].k)&&ts.length<6&&seen.size<6)continue;seen.add(M.STATIONS[j].k);ts.push({s:j,done:false})}
   p.tasks=ts;p.job=null;p.used=false;p.shield=false;p.checked=new Set()});
  let jobless=shuffle(order.slice(n));
  if(want==='doctor'||want==='police')jobless=[me0,...jobless.filter(p=>p!==me0)];else if(want==='crew')jobless=jobless.filter(p=>p!==me0);
  const jobs=['doctor','police'].filter(j=>cfg[j]).sort((a,b)=>(b===want)-(a===want));
  if(!tag)jobs.forEach((j,i)=>{if(jobless[i])jobless[i].job=j});
  for(const p of players){p.frz=0;p.hid=-1;if(tag){p.tasks=[];p.cd=0;if(p.role==='imp')p.frz=hide?cfg.hide:TAG_FREEZE}}
  bodies=[];sab=null;sabCool=20;meet=eject=end=null;phase='play';for(const p of players)if(p.gone){p.gone=0;p.bot=true} // 끊긴 사람은 돌아올 때까지 봇이 맡는다
  if(!by(host)||by(host).bot){const h=humans()[0];host=h?h.id:0}
  place();lobby();
  for(const p of players)send(p,{t:'start',map:M.id,role:p.role,job:p.job,mode:cfg.mode,speed:cfg.speed,time:hide?cfg.htime:cfg.time,wait:hide?cfg.hide:TAG_FREEZE,mates:tag||p.role==='imp'?players.filter(q=>q.role==='imp').map(q=>q.id):[],tasks:p.tasks,n});
 }
 function suggest(d){ // 인원이 바뀌면 범인·술래 수를 알맞게 맞춰 준다 (방장이 다시 바꿀 수 있다)
  const n=cfg.total;if(d.imps==null)cfg.imps=n<7?1:n<10?2:n<13?3:4;if(d.seek==null)cfg.seek=n<11?1:2}
 function progress(){let a=0,b=0;for(const p of players)if(p.role==='crew')for(const t of p.tasks){b++;if(t.done)a++}return b?a/b:0}
 function check(){
  if(phase==='end'||phase==='lobby')return;
  const imp=living().filter(p=>p.role==='imp').length,crew=living().length-imp;
  if(tag){if(!crew)return finish('imp',hide?'술래가 모두 찾아냈어요':'술래가 모두를 잡았어요');if(!imp)return finish('crew','술래가 모두 나갔어요');return}
  if(!imp)return finish('crew','범인 고양이를 모두 찾아냈어요');
  if(imp>=crew)return finish('imp','범인들이 연구소를 차지했어요');
  if(progress()>=1)return finish('crew','모든 임무를 끝냈어요');
 }
 function finish(win,why){phase='end';sab=null;meet=null;end={t:6};
  all(endMsg={t:'end',win,why,imps:players.filter(p=>p.role==='imp').map(p=>p.id)})}
 function catchCat(k,v){
  if(phase!=='play'||!v||!v.alive||v.hid>=0||k.role!=='imp'||v.role!=='crew'||k.frz>0||k.cd>0||dist(k,v)>KILL_R+25||!M.los(k,v))return;
  if(hide)return found(k,v,-1);
  v.role='imp';v.frz=2.5;k.cd=.8;if(v.bot)v.ai=newAI();
  all({t:'tagged',id:v.id,by:k.id});check();
 }
 /* ── 숨바꼭질 ── */
 function found(k,v,i){v.alive=false;v.hid=-1;k.cd=.8;all({t:'found',id:v.id,by:k.id,i});check()}
 const canSpot=(p,i)=>phase==='play'&&hide&&p.alive&&M.SPOTS[i]&&dist(p,M.SPOTS[i])<SPOT_R+12&&M.los(p,M.SPOTS[i]);
 const inSpot=i=>players.find(q=>q.alive&&q.hid===i);
 function hideIn(p,i){ // i<0 이면 나오기
  if(phase!=='play'||!hide||!p.alive||p.role!=='crew')return false;
  if(i<0){p.hid=-1;p.mt=time;return true}
  if(p.hid>=0||!canSpot(p,i))return false;
  if(inSpot(i)){send(p,{t:'full',i});return false}
  p.hid=i;return true}
 function search(k,i){
  if(k.role!=='imp'||k.frz>0||k.cd>0||!canSpot(k,i))return false;
  const v=inSpot(i);k.cd=2;
  for(const q of players)if(!q.alive||dist(q,M.SPOTS[i])<VISION*1.2)send(q,{t:'search',i,by:k.id,hit:v?1:0});
  if(v)found(k,v,i);return !!v}
 function hideBot(p,dt){
  const a=p.ai;a.think-=dt;if(p.frz>0)return;
  if(p.role==='imp'){
   let best=null,bd=1e9;for(const q of players)if(q.alive&&q.role==='crew'&&q.hid<0){const d=dist(p,q);if(d<bd&&d<vision(p)&&M.los(p,q))bd=d,best=q}
   if(best){if(bd<KILL_R&&p.cd<=0)return catchCat(p,best);if(a.think<=0){a.think=.35;goTo(p,best,'chase')}return follow(p,dt)}
   a.done=a.done||{};
   const h=hint(p);if(h&&a.goal!=='hint'&&a.heard!==callT){a.heard=callT;a.want=M.roomAt(h[0],h[1]);
    M.SPOTS.forEach((s,i)=>{if(M.roomAt(s.x,s.y)===a.want)delete a.done[i]});a.path=null}
   if(!follow(p,dt))return;
   if(a.goal==='spot'&&a.spot>=0){if(p.cd>0)return;search(p,a.spot);a.done[a.spot]=1;a.spot=-1;a.goal=null;return}
   let left=M.SPOTS.map((s,i)=>i).filter(i=>!a.done[i]);if(!left.length){a.done={};left=M.SPOTS.map((s,i)=>i)}
   const want=left.filter(i=>M.roomAt(M.SPOTS[i].x,M.SPOTS[i].y)===a.want);if(want.length)left=want;else a.want=null;
   left.sort((x,y)=>dist(p,M.SPOTS[x])-dist(p,M.SPOTS[y]));const i=left[rnd(Math.min(3,left.length))],s=M.SPOTS[i];a.spot=i;goTo(p,{x:s.sx,y:s.sy},'spot');return}
  let near=null,nd=1e9;for(const q of players)if(q.role==='imp'&&q.frz<=0){const d=dist(p,q);if(d<nd&&d<vision(p)&&M.los(p,q))nd=d,near=q}
  if(p.hid>=0){ // 가끔 술래가 안 보일 때 자리를 옮긴다
   a.move=(a.move==null?30+Math.random()*90:a.move)-dt;if(a.move<=0&&!near){a.move=null;hideIn(p,-1);a.path=null;a.goal=null}return}
  if(near&&nd<260&&a.goal!=='flee'){let to=null,sc=-1e9;for(let k=0;k<7;k++){const i=rnd(M.SPOTS.length),c=M.SPOTS[i],v=dist(c,near)-dist(c,p)*.6;if(v>sc)sc=v,to=i}
   a.spot=to;goTo(p,{x:M.SPOTS[to].sx,y:M.SPOTS[to].sy},'flee')}
  if(!follow(p,dt))return;
  if(a.spot>=0&&a.goal&&!near){const ok=hideIn(p,a.spot);a.spot=-1;a.goal=null;if(ok)return}
  const i=rnd(M.SPOTS.length);a.spot=i;goTo(p,{x:M.SPOTS[i].sx,y:M.SPOTS[i].sy},'spot')}
 function kill(k,v){
  if(tag)return catchCat(k,v);
  if(phase!=='play'||!k.alive||!v||!v.alive||k.role!=='imp'||v.role==='imp'||k.cd>0||k.vent>=0||v.vent>=0||dist(k,v)>KILL_R+25||!M.los(k,v))return;
  if(v.shield){v.shield=false;k.cd=cfg.cool*.5;
   for(const o of players)if(o.bot&&o.alive&&o!==k&&o.role==='crew'&&dist(o,k)<vision(o)&&M.los(o,k))o.ai.sus[k.id]=(o.ai.sus[k.id]||0)+60;
   send(k,{t:'note',m:'🛡️ 의사의 보호막에 막혔어요!'});send(v,{t:'note',m:'💉 누군가 덮쳤지만 의사가 지켜 줬어요!'});
   for(const o of players)if(o.job==='doctor'&&o.alive&&o!==v)send(o,{t:'note',m:'💉 '+v.name+' 고양이를 지켜 냈어요!'});
   return}
  for(const o of players)if(o.bot&&o.alive&&o!==v&&o!==k&&o.role==='crew'&&dist(o,k)<vision(o)&&M.los(o,k)){o.ai.sus[k.id]=100;o.ai.saw={id:k.id,what:'kill',at:M.roomAt(k.x,k.y)}}
  v.alive=false;bodies.push({id:v.id,color:v.color,x:v.x,y:v.y,at:M.roomAt(v.x,v.y)});
  k.x=v.x;k.y=v.y;k.ep++;k.mt=time;send(k,{t:'pos',x:k.x,y:k.y,ep:k.ep});
  k.cd=cfg.cool;send(v,{t:'died',by:k.id});send(k,{t:'fx',s:'kill'});
  check();
 }
 function ability(p,q){
  if(phase!=='play'||tag||!p.alive||p.role!=='crew'||!p.job||p.used||!q||q===p||!q.alive||q.vent>=0||dist(p,q)>KILL_R+40||!M.los(p,q))return;
  if(p.job==='police'&&p.checked.has(q.id))return;
  p.used=true;const imp=q.role==='imp';
  if(p.job==='doctor'){q.shield=true;return send(p,{t:'ability',job:'doctor',id:q.id})}
  p.checked.add(q.id);send(p,{t:'ability',job:'police',id:q.id,imp});
  if(p.bot){if(imp){p.ai.sus[q.id]=100;p.ai.saw={id:q.id,what:'check'}}else p.ai.sus[q.id]=-60}
 }
 function report(p,b){
  if(phase!=='play'||tag||!p.alive||p.vent>=0||!b||dist(p,b)>REPORT_R+30||!M.los(p,b))return;
  meeting(p,b);
 }
 function button(p){
  if(phase!=='play'||tag||!p.alive||p.vent>=0||p.calls<1||sab&&sab.k==='air'||dist(p,M.BUTTON)>USE_R+60||time<8)return;
  p.calls--;meeting(p,null);
 }
 function meeting(p,b){
  phase='meet';if(sab&&sab.k==='air')sab=null;for(const q of players)q.shield=false;
  meet={t:cfg.talk+cfg.vote,votes:{},by:p.id,body:b,says:[]};
  bodies=[];place();
  all({t:'meet',by:p.id,body:b?{id:b.id,at:b.at}:null,talk:cfg.talk,vote:cfg.vote,dead:players.filter(q=>!q.alive).map(q=>q.id)});
  planTalk();
 }
 function say(p,text){
  text=mask(clean(text,120));if(!text||phase==='play')return;
  if(p.mute)return send(p,{t:'muted',id:p.id});
  const o={t:'chat',id:p.id,text,ghost:!p.alive&&(phase==='meet'||phase==='eject')};
  for(const q of players)if(!o.ghost||!q.alive)send(q,o);
  if(phase==='meet'&&p.alive&&!p.bot){ // 사람이 누군가를 지목하면 봇이 조금 믿는다
   for(const s of living())if(s.id!==p.id&&text.includes(s.name)||s.id!==p.id&&text.includes(COLORS[s.color][1]))
    for(const b of living())if(b.bot&&b.role==='crew'&&b!==s)b.ai.sus[s.id]=(b.ai.sus[s.id]||0)+14;
  }
 }
 // 채팅 신고: 서로 다른 사람 둘(사람이 많으면 3분의 1) 이상이 신고하면 이 방에서 채팅이 막힌다
 function flag(p,q){
  if(!q||q===p||q.bot||q.mute)return;(q.flags||(q.flags=new Set())).add(p.id);
  if(q.flags.size>=Math.max(2,Math.ceil(humans().length/3))){q.mute=true;all({t:'muted',id:q.id})}
 }
 function vote(p,to){
  if(phase!=='meet'||!p.alive||p.id in meet.votes||meet.t>cfg.vote)return;
  if(to!==0){const q=by(to);if(!q||!q.alive)return}
  meet.votes[p.id]=to;all({t:'voted',id:p.id});
  if(living().every(q=>q.id in meet.votes))meet.t=Math.min(meet.t,1.5);
 }
 function tally(){
  const n={};for(const[v,to]of Object.entries(meet.votes))if(by(+v)&&by(+v).alive)(n[to]=n[to]||[]).push(+v);
  let best=0,bn=0,tie=false;
  for(const[to,vs]of Object.entries(n))if(vs.length>bn){bn=vs.length;best=+to;tie=false}else if(vs.length===bn)tie=true;
  let out=null,text;
  if(!bn||tie)text=bn?'표가 갈렸어요. 아무도 쫓겨나지 않았어요.':'아무도 투표하지 않았어요.';
  else if(!best)text='이번엔 넘어가기로 했어요.';
  else{out=by(best);if(out){out.alive=false;text=out.name+(out.role==='imp'?' 고양이는 범인이 맞았어요.':' 고양이는 범인이 아니었어요.');send(out,{t:'died',by:0})}}
  phase='eject';eject={t:6};
  all(ejectMsg={t:'eject',text,out:out?out.id:0,votes:n,left:living().filter(q=>q.role==='imp').length});
 }
 function sabotage(p,k){
  if(phase!=='play'||tag||p.role!=='imp'||sab||sabCool>0||!M.FIX[k])return;
  sab={k,t:k==='air'?75:0,done:M.FIX[k].map(()=>false)};
 }
 function fix(p,i){
  if(phase!=='play'||!p.alive||!sab||!M.FIX[sab.k][i]||dist(p,M.FIX[sab.k][i])>USE_R+40)return;
  sab.done[i]=true;if(sab.done.every(x=>x)){sab=null;sabCool=28}
 }
 function task(p,i){
  if(phase!=='play')return;const t=p.tasks[i];
  if(!t||t.done||p.role!=='crew'||dist(p,M.STATIONS[t.s])>USE_R+40)return;
  t.done=true;send(p,{t:'task',i});check();
 }
 function vent(p,to){
  if(phase!=='play'||tag||!p.alive||p.role!=='imp')return;
  if(p.vent<0){const i=M.VENTS.findIndex(v=>dist(p,v)<USE_R+25);if(i<0)return;p.vent=i;sawVent(p)}
  else if(to===-1){p.vent=-1;sawVent(p);return}
  else{const v=M.VENTS[to];if(!v||v.net!==M.VENTS[p.vent].net)return;p.vent=to}
  p.x=M.VENTS[p.vent].x;p.y=M.VENTS[p.vent].y;p.ep++;p.mt=time;send(p,{t:'pos',x:p.x,y:p.y,ep:p.ep});
 }
 function sawVent(k){for(const o of players)if(o.bot&&o.alive&&o.role==='crew'&&dist(o,k)<vision(o)&&M.los(o,k)){o.ai.sus[k.id]=100;o.ai.saw={id:k.id,what:'vent',at:M.roomAt(k.x,k.y)}}}
 function vision(p){return hide&&p.role==='imp'&&p.frz>0?-60:p.role==='imp'?VISION*1.2:sab&&sab.k==='lights'?VISION_DARK:VISION}

 /* ── 봇 ── */
 function newAI(){return{path:null,goal:null,wait:1+Math.random()*2,sus:{},saw:null,think:0,notice:null,sab:null,flee:0}}
 function goTo(p,pt,goal){p.ai.path=M.path(p,pt);p.ai.goal=goal;if(!p.ai.path)p.ai.goal=null}
 function follow(p,dt){
  const a=p.ai;if(!a.path||!a.path.length)return true;
  let left=(p.alive?SPEED*.93:GHOST_SPEED)*rate(p)*dt;
  while(left>0&&a.path.length){const w=a.path[0],d=dist(p,w);
   if(d<=left){p.x=w.x;p.y=w.y;left-=d;a.path.shift()}
   else{if(w.x!==p.x)p.face=w.x>p.x?1:-1;p.x+=(w.x-p.x)/d*left;p.y+=(w.y-p.y)/d*left;left=0}}
  return !a.path.length;
 }
 function tagBot(p,dt){
  const a=p.ai;a.think-=dt;
  if(p.frz>0)return;
  if(p.role==='imp'){
   let best=null,bd=1e9;
   for(const q of players)if(q.role==='crew'){const d=dist(p,q);if(d<bd&&d<vision(p)&&M.los(p,q))bd=d,best=q}
   if(best){if(bd<KILL_R){if(a.lust==null)a.lust=.25+Math.random()*.5;a.lust-=dt;if(a.lust<=0){a.lust=null;catchCat(p,best)}}
    if(a.think<=0){a.think=.35;goTo(p,best,'chase')}}
   else if(!a.path||!a.path.length)goTo(p,pick(M.STATIONS),'search');
  }else if(a.think<=0){a.think=.4;
   let near=null,nd=1e9;
   for(const q of players)if(q.role==='imp'){const d=dist(p,q);if(d<nd&&d<vision(p)*.92&&M.los(p,q))nd=d,near=q}
   if(near){if(a.goal!=='flee'||!a.path||a.path.length<3){let to=null,sc=-1e9;
     for(let k=0;k<7;k++){const c=pick(M.STATIONS),v=dist(c,near)-dist(c,p)*.6;if(v>sc)sc=v,to=c}
     goTo(p,to,'flee')}}
   else if(!a.path||!a.path.length){if(Math.random()<.2)goTo(p,pick(M.STATIONS),'hide')}
  }
  follow(p,dt);
 }
 function botTick(p,dt){
  if(hide)return p.alive&&hideBot(p,dt);
  if(tag)return tagBot(p,dt);
  const a=p.ai;a.think-=dt;
  if(p.alive&&p.role==='crew'){
   const b=bodies.find(b=>dist(p,b)<Math.min(vision(p),280)&&M.los(p,b));
   if(b){if(a.notice==null){a.notice=.6+Math.random()*1.2;
     for(const q of living())if(q!==p&&q.vent<0&&dist(q,b)<230&&M.los(p,q))a.sus[q.id]=(a.sus[q.id]||0)+28}
    a.notice-=dt;
    if(dist(p,b)<REPORT_R){if(a.notice<=0)return report(p,b)}
    else if(a.goal!=='body')goTo(p,b,'body');
   }else a.notice=null;
   if(sab&&a.goal!=='fix'&&a.goal!=='body'&&a.think<=0){a.think=1;
    const need=sab.done.map((d,i)=>d?-1:i).filter(i=>i>=0);
    if(need.length&&(sab.k==='air'?Math.random()<.7:Math.random()<.35)){const i=need.sort((x,y)=>dist(p,M.FIX[sab.k][x])-dist(p,M.FIX[sab.k][y]))[0];goTo(p,M.FIX[sab.k][i],'fix');a.fix=i}}
  }
  if(p.alive&&p.job&&!p.used&&p.role==='crew'&&time>12){a.abT=(a.abT||0)-dt;
   if(a.abT<=0){a.abT=.5;
    const near=living().filter(q=>q!==p&&q.vent<0&&!(p.job==='police'&&p.checked.has(q.id))&&dist(p,q)<KILL_R+20&&M.los(p,q));
    if(near.length&&Math.random()<.25)ability(p,pick(near))}}
  if(p.role==='imp'&&p.alive){
   if(p.vent>=0){p.vent=-1}
   if(p.cd<=0){a.lust=(a.lust==null?3+Math.random()*10:a.lust)-dt}
   if(p.cd<=0&&a.lust<=0&&a.think<=0){a.think=.35;
    for(const v of living())if(v.role==='crew'&&dist(p,v)<KILL_R&&M.los(p,v)){
     const wit=living().filter(o=>o!==v&&o.role==='crew'&&dist(o,p)<VISION*.95&&M.los(o,p)).length;
     if(!wit||wit===1&&Math.random()<.012){kill(p,v);a.lust=null;
      const far=pick(M.STATIONS);goTo(p,far,'flee');a.wait=0;return}}
   }
   if(!sab&&sabCool<=0&&Math.random()<dt*.025)sabotage(p,Math.random()<.5?'air':'lights');
   if(p.cd<=0&&a.lust<=0&&a.goal!=='hunt'&&a.goal!=='flee'){const vs=living().filter(q=>q.role==='crew');
    if(vs.length){const v=vs.sort((x,y)=>dist(p,x)-dist(p,y))[rnd(Math.min(2,vs.length))];goTo(p,v,'hunt');a.wait=0}}
  }
  if(a.wait>0){a.wait-=dt;if(a.wait<=0){
    if(a.goal==='task'&&p.role==='crew'){const t=p.tasks.find(t=>!t.done&&t.s===a.ts);if(t){t.done=true;check()}}
    if(a.goal==='fix'&&sab&&p.alive)fix(p,a.fix);
    a.goal=null}return}
  if(!follow(p,dt))return;
  if(a.goal==='fix'){a.wait=2.2;return}
  if(a.goal==='task'){a.wait=2.8+Math.random()*2.4;return}
  if(a.goal==='call'){a.goal=null;if(a.saw&&by(a.saw.id)&&by(a.saw.id).alive)button(p);return}
  if(p.alive&&p.role==='crew'&&a.saw&&p.calls>0&&by(a.saw.id)&&by(a.saw.id).alive&&time>8)return goTo(p,{x:M.BUTTON.x,y:M.BUTTON.y+100},'call');
  const todo=p.tasks.filter(t=>!t.done);
  if(todo.length&&p.role==='crew'){const t=todo.sort((x,y)=>dist(p,M.STATIONS[x.s])-dist(p,M.STATIONS[y.s]))[rnd(Math.min(2,todo.length))];a.ts=t.s;goTo(p,M.STATIONS[t.s],'task')}
  else{const s=rnd(M.STATIONS.length);a.ts=-1;goTo(p,M.STATIONS[s],p.role==='imp'?'task':'roam')}
 }
 function planTalk(){
  const alive=living(),body=meet.body,at=body?body.at:null;
  for(const p of alive){if(!p.bot)continue;const a=p.ai,s=a.saw&&by(a.saw.id);
   let lines=[],target=0;
   const best=Object.entries(a.sus).filter(([id])=>by(+id)&&by(+id).alive&&+id!==p.id).sort((x,y)=>y[1]-x[1])[0];
   if(p.role==='crew'){
    if(s&&s.alive){target=s.id;lines.push(a.saw.what==='check'?`내가 경찰인데, 조사해 보니 ${s.name}(${COLORS[s.color][1]})이 범인이다냥!`:a.saw.what==='kill'?`내가 봤다냥! ${s.name}(${COLORS[s.color][1]})이 ${a.saw.at}에서 해치웠어!`:`${s.name}(${COLORS[s.color][1]})이 ${a.saw.at} 환풍구 쓰는 거 봤다냥!`)}
    else if(best&&best[1]>=25){target=+best[0];const q=by(target);lines.push(pick([`${q.name} 좀 수상하다냥…`,`나는 ${q.name} 같은데`,`${q.name} 근처에 있었던 것 같아`]))}
    else lines.push(pick(['나는 임무 하고 있었다냥','본 게 없어','어디서 그랬어?','증거 없으면 넘기자','혼자 다니지 말자냥','나 진짜 아니다냥']));
    if(body&&p.id===meet.by)lines.unshift(`${at}에 쓰러진 친구가 있었어!`);
   }else{
    const crew=alive.filter(q=>q.role==='crew');
    if(crew.length&&Math.random()<.55){target=pick(crew).id;lines.push(pick([`${by(target).name} 뭐 하고 있었어?`,`${by(target).name} 아까부터 이상하다냥`,`난 ${by(target).name} 의심돼`]))}
    else lines.push(pick(['난 임무 중이었다냥','난 아무것도 못 봤는데','성급하게 찍지 말자','누구 같이 있었던 고양이 없어?']));
   }
   a.target=target;
   lines.forEach((l,i)=>meet.says.push({at:2+Math.random()*(cfg.talk-8)+i*.1,id:p.id,text:l,target,strong:!!(s&&s.alive&&p.role==='crew')}));
   a.voteAt=cfg.vote-2-Math.random()*(cfg.vote*.6);
  }
  meet.says.sort((x,y)=>x.at-y.at);meet.clock=0;
 }
 function meetTick(dt){
  meet.t-=dt;meet.clock+=dt;
  while(meet.says.length&&meet.says[0].at<=meet.clock){const m=meet.says.shift(),p=by(m.id);
   if(p&&p.alive){say(p,m.text);
    if(m.strong)for(const b of living())if(b.bot&&b.role==='crew')b.ai.sus[m.target]=(b.ai.sus[m.target]||0)+55}}
  if(meet.t<=cfg.vote)for(const p of living())if(p.bot&&!(p.id in meet.votes)&&meet.t<=p.ai.voteAt){
   let to=0;const a=p.ai;
   if(p.role==='imp'){const crew=living().filter(q=>q.role==='crew');to=a.target||(Math.random()<.6&&crew.length?pick(crew).id:0)}
   else{const best=Object.entries(a.sus).filter(([id])=>by(+id)&&by(+id).alive&&+id!==p.id).sort((x,y)=>y[1]-x[1])[0];if(best&&best[1]>=25)to=+best[0]}
   if(to&&(!by(to)||!by(to).alive))to=0;
   vote(p,to);if(phase!=='meet')return;
  }
  if(meet.t<=0)tally();
 }

 function hint(p){ // 술래에게는 9초마다 2.5초 동안 가장 가까운 고양이 위치를 알려 준다
  if(p.role!=='imp'||p.frz>0||(hide?tagLeft%16>4:tagLeft%9>2.5))return 0;
  callT=Math.floor(tagLeft/16);
  let b=null,bd=1e9;for(const q of players)if(q.role==='crew'&&q.alive){const d=dist(p,q);if(d<bd)bd=d,b=q}
  if(b&&hide){const r=M.ROOMS.find(r=>r.n===M.roomAt(b.x,b.y));if(r)return[(r.cx+.5)*T,(r.cy+.5)*T]} // 숨바꼭질은 어느 방인지만 (야옹 소리)
  return b?[Math.round(b.x),Math.round(b.y)]:0}
 function tick(dt){
  if(closed)return;time+=dt;
  if(phase==='lobby'&&players.some(p=>p.gone&&p.gone<time)){players=players.filter(p=>!(p.gone&&p.gone<time));if(!by(host))host=players[0]?players[0].id:0;lobby()}
  if(phase==='play'){
   for(const p of players){if(p.cd>0&&p.vent<0)p.cd=Math.max(0,p.cd-dt);if(p.frz>0)p.frz=Math.max(0,p.frz-dt)}
   if(tag){tagLeft-=dt;if(tagLeft<=0)return finish('crew',hide?'끝까지 들키지 않은 고양이: '+living().filter(p=>p.role==='crew').length+'마리':'끝까지 도망친 고양이가 있어요')}
   if(sabCool>0&&!sab)sabCool-=dt;
   if(sab&&sab.k==='air'){sab.t-=dt;if(sab.t<=0)return finish('imp','연구소의 산소가 떨어졌어요')}
   for(const p of players){if(p.bot&&phase==='play')botTick(p,dt)}
   check();
  }else if(phase==='meet')meetTick(dt);
  else if(phase==='eject'){eject.t-=dt;if(eject.t<=0){phase='play';sab=null;sabCool=15;
    for(const p of players){p.cd=cfg.cool*.7;p.used=false;if(p.bot){const sus=p.ai.sus;p.ai=newAI();for(const k in sus)p.ai.sus[k]=Math.min(sus[k]*.5,45)}}
    for(const p of players)if(p.bot)p.ai.wait=1+Math.random()*2;
    all({t:'resume'});check()}}
  else if(phase==='end'){end.t-=dt;if(end.t<=0){phase='lobby';players=players.filter(p=>!p.bot);for(const p of players)p.alive=true;lobby()}}
  netT-=dt;
  if(netT<=0&&phase!=='lobby'){netT=.066;
   for(const p of players){if(!p.conn||p.conn.busy&&p.conn.busy())continue;
    const vr=vision(p)+50,see=q=>!p.alive||q===p||dist(p,q)<vr;
    const ps=[];for(const q of players){if(q===p||!see(q))continue;if(p.alive&&(!q.alive||q.vent>=0))continue;if(q.vent>=0||q.hid>=0)continue;ps.push([q.id,Math.round(q.x),Math.round(q.y),q.alive?1:0])}
    send(p,{t:'s',p:ps,b:bodies.filter(see).map(b=>[b.id,Math.round(b.x),Math.round(b.y)]),pr:Math.round(progress()*1000)/1000,
     cd:Math.ceil(p.cd*10)/10,sab:sab?{k:sab.k,t:Math.ceil(sab.t),done:sab.done}:null,sc:p.role==='imp'?Math.max(0,Math.ceil(sabCool)):0,v:p.vent,calls:p.calls,ab:p.job&&!p.used?1:0,tag:tag?[Math.ceil(tagLeft),players.filter(q=>q.role==='crew'&&q.alive).length,Math.ceil(p.frz*10)/10,hint(p)]:0,h:p.hid});
   }}
 }
 function resync(q){ // 끊겼다 돌아온 사람에게 지금 상황을 처음부터 다시 알려 준다
  send(q,{t:'you',id:q.id,code,k:q.k,back:true});lobby();
  if(phase==='lobby')return;
  send(q,{t:'start',back:true,map:M.id,role:q.role,job:q.job,mode:cfg.mode,speed:cfg.speed,time:hide?cfg.htime:cfg.time,wait:hide?cfg.hide:TAG_FREEZE,mates:tag||q.role==='imp'?players.filter(r=>r.role==='imp').map(r=>r.id):[],tasks:q.tasks,n:0});
  q.ep++;q.mt=time;send(q,{t:'pos',x:q.x,y:q.y,ep:q.ep});
  if(!q.alive)send(q,{t:'died',by:0});
  if(phase==='meet'){const left=Math.max(0,meet.t);
   send(q,{t:'meet',by:meet.by,body:meet.body?{id:meet.body.id,at:meet.body.at}:null,talk:Math.max(0,left-cfg.vote),vote:Math.min(cfg.vote,left),dead:players.filter(r=>!r.alive).map(r=>r.id)});
   for(const id in meet.votes)send(q,{t:'voted',id:+id})}
  else if(phase==='eject')send(q,ejectMsg);
  else if(phase==='end')send(q,endMsg);
 }
 function join(conn){
  let p=null;
  function message(s){
   let d;try{d=JSON.parse(s)}catch(e){return}if(!d||typeof d!=='object')return;
   if(!p){if(d.t!=='join')return;
    if(d.v!==VER){conn.send(JSON.stringify({t:'err',m:'게임이 새로워졌어요. 화면을 새로고침한 뒤 다시 들어와 주세요.'}));return}
    const back=d.re&&players.find(q=>q.k&&q.k===d.re);
    if(back){const old=back.conn;p=back;p.conn=conn;p.bot=false;p.gone=0;if(old&&old!==conn&&old.close)old.close();
     if(!by(host)||by(host).bot)host=p.id;resync(p);return}
    if(phase!=='lobby'){conn.send(JSON.stringify({t:'err',m:'지금 경기 중인 방이에요. 끝난 뒤에 들어와 주세요.'}));return}
    if(players.length>=MAX_CATS){conn.send(JSON.stringify({t:'err',m:'방이 꽉 찼어요.'}));return}
    let name=mask(clean(d.name,10))||'냥이';while(players.some(q=>q.name===name))name+=rnd(10);
    p=add(name,d.color|0,conn,false);p.k=newKey();p.hat=Math.max(0,Math.min(HATS-1,d.hat|0));p.acc=Math.max(0,Math.min(ACCS-1,d.acc|0));if(!by(host)||by(host).bot)host=p.id;
    if(cfg.total<players.length){cfg.total=players.length;suggest({})}
    send(p,{t:'you',id:p.id,code,k:p.k});lobby();return}
   if(p.conn!==conn)return;
   switch(d.t){
    case'bye':p.k=null;return;
    case'hi':return send(p,{t:'hi'}); // 살아 있는지 확인 — 조용히 먹통이 된 연결을 화면이 알아챈다
    case'm':{if(phase!=='play'||d.ep!==p.ep||p.vent>=0||p.hid>=0)return;const x=+d.x,y=+d.y;if(!isFinite(x)||!isFinite(y))return;
     if(p.frz>0){p.mt=time;if(Math.hypot(x-p.x,y-p.y)>12){p.ep++;send(p,{t:'pos',x:p.x,y:p.y,ep:p.ep})}return}
     const dt=Math.min(1,time-p.mt)+.25,sp=(p.alive?SPEED:GHOST_SPEED)*rate(p);
     if(Math.hypot(x-p.x,y-p.y)>sp*dt*1.4+20||p.alive&&!M.free(x,y,R-2)){p.ep++;send(p,{t:'pos',x:p.x,y:p.y,ep:p.ep});return}
     if(x!==p.x)p.face=x>p.x?1:-1;p.x=x;p.y=y;p.mt=time;return}
    case'hide':return void hideIn(p,d.i|0);
    case'search':return void search(p,d.i|0);
    case'kill':return kill(p,by(d.id|0));
    case'ability':return ability(p,by(d.id|0));
    case'report':return report(p,bodies.find(b=>b.id===(d.id|0)));
    case'button':return button(p);
    case'task':return task(p,d.i|0);
    case'fix':return fix(p,d.i|0);
    case'sab':return sabotage(p,String(d.k));
    case'vent':return vent(p,d.to|0);
    case'vote':return vote(p,d.to|0);
    case'chat':if(time-p.chatT<.6)return;p.chatT=time;return say(p,d.text);
    case'flag':return flag(p,by(d.id|0));
    case'color':if(phase==='lobby'&&COLORS[d.c|0]&&!players.some(q=>q.color===(d.c|0))){p.color=d.c|0;lobby()}return;
    case'look':if(phase==='lobby'){p.hat=Math.max(0,Math.min(HATS-1,d.hat|0));p.acc=Math.max(0,Math.min(ACCS-1,d.acc|0));lobby()}return;
    case'cfg':if(phase==='lobby'&&p.id===host){const L={total:[Math.max(4,players.length),MAX_CATS],imps:[1,4],seek:[1,4],hide:[10,40],htime:[60,300],tasks:[3,6],cool:[15,45],doctor:[0,1],police:[0,1],map:[-1,MAPS.length-1],mode:[0,2],speed:[75,175],talk:[10,90],vote:[15,90],time:[45,300]};
     const was=cfg.total;for(const k in L)if(d[k]!=null)cfg[k]=Math.max(L[k][0],Math.min(L[k][1],d[k]|0));if(cfg.total!==was)suggest(d);lobby()}return;
    case'start':if(phase==='lobby'&&p.id===host)start();return;
   }}
  function closedConn(){if(!p||p.conn!==conn){p=null;return}p.conn=null;
   if(p.k)keepUntil=time+90; // 잠깐 끊긴 것일 수 있으니 방을 90초 동안 남겨 둔다
   if(phase==='lobby'){if(p.k){p.gone=time+15;p=null;return} // 대기실 자리는 15초 맡아 둔다
    players=players.filter(q=>q!==p)}
   else{p.bot=true;p.ai=newAI()} // 도중에 나가면 봇이 이어받는다
   if(host===p.id){const h=humans()[0];host=h?h.id:0}
   if(phase==='lobby')lobby();
   p=null}
  return{message,closed:closedConn};
 }
 if(!opts.manual)timer=setInterval(()=>{const n=Date.now(),dt=Math.min(.1,(n-last)/1000);last=n;tick(dt)},33);
 return{join,tick,cfg,close(){closed=true;clearInterval(timer);for(const p of players)if(p.conn&&p.conn.close)p.conn.close()},size:()=>humans().length||(time<keepUntil?1:0),
  _:{get M(){return M},get players(){return players},get phase(){return phase},get bodies(){return bodies},get sab(){return sab},get end(){return end},start,add,kill,report,button,sabotage,fix,task,vent,vote,ability,meeting,hideIn,search}};
}
const API={VER,MAX_CATS,SPOT_R,HATS,ACCS,TAG_BOOST,T,R,SPEED,GHOST_SPEED,MAPS,COLORS,KILL_R,USE_R,REPORT_R,VISION,VISION_DARK,dist,createRoom};
if(typeof module!=='undefined'&&module.exports)module.exports=API;else root.NYANG=API;
})(typeof self!=='undefined'?self:this);
