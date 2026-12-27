/* 화면 전환, 키 입력, 혼자 연습, 온라인 접속(내 캐릭터는 예측하고 남은 사람은 부드럽게 잇는다) */
{
const C=SullaeCore,{STEP,CHARS,MAPS}=C,$=id=>document.getElementById(id);
// 친구에게 보낼 주소. Render 주소로 열었어도 학교에서 잘 열리는 GitHub 주소를 보낸다(어느 쪽으로 열어도 같은 방에 들어간다).
const HOME='https://jaycestart.github.io/sullae-run/';
const BASE=HOME;
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const seat={get(){try{return JSON.parse(sessionStorage.getItem('sullae-seat'))}catch(e){return null}},set(v){try{v?sessionStorage.setItem('sullae-seat',JSON.stringify(v)):sessionStorage.removeItem('sullae-seat')}catch(e){}}};
const cfg=Object.assign({map:0,bots:1,level:1},store.get('sullae2',{}));
let mode='home';                // home | lobby | solo(연습 설정) | play
let online=false,world=null,paused=false,demo=null;
let room=null,net=null,G=null;  // G: 진행 중인 온라인 경기

/* ---- 화면 ---- */
function show(m){mode=m;const play=m==='play',solo=m==='solo';$('screen').classList.toggle('play',play);document.body.classList.toggle('playing',play);
 $('home').hidden=m!=='home';$('lobby').hidden=m!=='lobby'&&!solo;$('pause').hidden=true;paused=false;
 $('codeBox').hidden=solo;$('soloTitle').hidden=!solo;Draw.reset();if(!$('lobby').hidden)syncCfg()}
const say=t=>{$('homeMsg').textContent=t;$('lobbyMsg').textContent=t};
const mapRow=document.querySelector('[data-k=map]');
[...MAPS.map((m,i)=>[i,m.name]),[-1,'매판 바뀜']].forEach(([v,n])=>{const b=document.createElement('button');b.className='seg map';b.dataset.v=v;
 const k=document.createElement('canvas');k.width=288;k.height=162;const g=k.getContext('2d');if(v>=0)g.drawImage(Draw.minis[v],0,0);else MAPS.forEach((_,i)=>g.drawImage(Draw.minis[i],i*96,0,94,162,i*96,0,94,162));
 b.append(k,n);mapRow.append(b)});
function syncCfg(){const solo=mode==='solo',q=solo||!room?cfg:room.cfg,host=solo||!!room&&room.host===room.you,playing=!solo&&!!room&&room.playing;
 for(const r of document.querySelectorAll('[data-k]'))for(const b of r.querySelectorAll('.seg')){b.setAttribute('aria-pressed',String(+b.dataset.v===q[r.dataset.k]));b.disabled=!host||playing;if(r.dataset.k==='bots'&&b.dataset.v==='0')b.hidden=solo}
 $('mapLab').textContent=host?'맵 고르기':'맵 (방장이 골라요)';$('start').hidden=!host;$('start').disabled=playing;
 $('lobbyMsg').textContent=solo||!room?'':playing?'지금 경기 중이에요. 끝나면 함께 할 수 있어요.':!host?'방장이 시작하기를 기다리는 중이에요.':room.members.filter(m=>m.on).length+q.bots<2?'친구가 들어오면 시작할 수 있어요.':''}
for(const r of document.querySelectorAll('[data-k]'))r.addEventListener('click',e=>{const b=e.target.closest('.seg');if(!b||b.disabled)return;const k=r.dataset.k,v=+b.dataset.v;
 if(mode==='solo'){cfg[k]=v;store.set('sullae2',cfg);syncCfg()}else if(net)net.send({t:'cfg',cfg:{...room.cfg,[k]:v}})});
const typed=()=>$('name').value.trim().slice(0,8);
$('name').value=store.get('sullae-name','');$('name').onchange=()=>store.set('sullae-name',typed());
$('make').onclick=()=>{Draw.wake();connect(null)};
$('joinForm').onsubmit=e=>{e.preventDefault();Draw.wake();const c=$('code').value.trim();if(!/^\d{4}$/.test(c))return say('코드는 숫자 네 자리예요.');connect(c)};
$('solo').onclick=()=>{Draw.wake();if(net)leave();say('');if(cfg.bots<1)cfg.bots=1;show('solo')};
$('out').onclick=()=>leave();
$('start').onclick=()=>{Draw.wake();$('start').blur();if(mode==='solo')startSolo();else if(net)net.send({t:'start'})};
$('copy').onclick=async()=>{const u=BASE+'#'+room.code;try{await navigator.clipboard.writeText(u);$('copy').textContent='복사했어요!'}catch(e){$('copy').textContent=u}setTimeout(()=>$('copy').textContent='초대 주소 복사',4000)};
function dialog(title,text,go,lobby){$('pTitle').textContent=title;$('pText').textContent=text;$('resume').textContent=go;$('resume').hidden=!go;$('toLobby').hidden=!lobby;$('toLobby').textContent=online?'방으로':'맵 바꾸기';$('pause').hidden=false}
const over=()=>online?!!(G&&G.over):!!world&&world.mode==='over';
$('resume').onclick=()=>{$('resume').blur();if(!over()){paused=false;$('pause').hidden=true}else if(online)net&&net.send({t:'start'});else startSolo()};
$('toLobby').onclick=()=>{world=null;G=null;show(online?'lobby':'solo')};
$('quit').onclick=()=>leave();
function leave(){if(net){net.send({t:'leave'});net.close()}net=null;room=null;G=null;world=null;online=false;$('make').disabled=false;say('');$('net').textContent='';history.replaceState(null,'',location.pathname+location.search);seat.set(null);show('home')}
function result(scores,players){const top=Math.max(...scores),mi=online?G&&G.me:0;if(mi>=0&&scores[mi]!=null)window.PV&&PV.play&&PV.play({w:scores[mi]===top,v:scores[mi]*2+(scores[mi]===top?4:0)});const w=players.filter((p,i)=>scores[i]===top).map(p=>p.name),host=!online||room.host===room.you;
 dialog(w.join(' · ')+(w.length>1?' 공동 우승!':' 우승!'),players.map((p,i)=>p.name+' '+scores[i]+'점').join(' · ')+(host?'':' — 방장이 다시 시작할 수 있어요'),host?'한 판 더':'',true)}
const fanfare=()=>{Draw.beep(660,.15);setTimeout(()=>Draw.beep(880,.3),150)};

/* ---- 입력 ---- */
const KEY={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8},keys=new Set();let touch=0;
const bits=()=>{let b=touch;for(const k of keys)b|=KEY[k];return b};
addEventListener('keydown',e=>{if(mode!=='play')return;const menu=!$('pause').hidden;
 if(e.code==='Escape'){if(over())return;if(menu){paused=false;$('pause').hidden=true}else{keys.clear();paused=!online;dialog('잠깐 메뉴',online?room&&room.host===room.you&&!Link.relayed(room.code)?'온라인 경기는 멈추지 않아요! 방장이 나가면 방이 닫혀요.':'온라인 경기는 멈추지 않아요!':'잠깐 멈췄어요.','계속',!online)}}
 else if(!menu&&KEY[e.code]){e.preventDefault();keys.add(e.code)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();touch=0});
// 터치: 누른 채 옆 단추로 미끄러져도 이어진다. 터치하면 단추가 나오고 키보드를 누르면 사라진다
const TB=[...document.querySelectorAll('.touch button')],tcls=v=>{document.body.classList.toggle('tc',v);if(!v){touch=0;for(const b of TB)b.classList.remove('on')}};
const feel=e=>{e.preventDefault();touch=0;for(const t of e.touches)for(const b of TB){const r=b.getBoundingClientRect(),m=6;if(t.clientX>r.left-m&&t.clientX<r.right+m&&t.clientY>r.top-m&&t.clientY<r.bottom+m)touch|=+b.dataset.b}for(const b of TB)b.classList.toggle('on',!!(touch&b.dataset.b))};
for(const k of['touchstart','touchmove','touchend','touchcancel'])document.querySelector('.touch').addEventListener(k,feel,{passive:false});
if(matchMedia('(hover:none) and (pointer:coarse)').matches)tcls(true);addEventListener('touchstart',()=>tcls(true),{passive:true,capture:true});addEventListener('keydown',e=>{if(KEY[e.code]&&!/INPUT/.test(e.target.tagName))tcls(false)},true);
document.addEventListener('touchmove',e=>{if(mode==='play'&&!e.target.closest('.ov'))e.preventDefault()},{passive:false});
$('menuBtn').onclick=()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));

/* ---- 혼자 ---- */
function startSolo(){online=false;world=C.newWorld([{name:typed()||CHARS[0].n,human:true},...Array.from({length:cfg.bots},(_,i)=>({name:CHARS[i+1].n,human:false}))],cfg.map,cfg.level);world.me=0;show('play')}
function stepLocal(w,input){C.step(w,()=>[input]);for(const e of w.ev)Draw.event(e,w.me<0);w.ev.length=0}

/* ---- 온라인 ---- */
function connect(code,token){ // code 가 없으면 방을 새로 만든다
 if(net)net.close();room=null;G=null;online=true;$('make').disabled=true;let mine=null;
 const cb={status:say,message(d){if(net===mine)handle(d)},fail(m){if(net!==mine)return;net=null;leave();say(m)},
  lost(){if(net===mine)$('net').textContent='연결이 끊겼어요. 다시 잇는 중…'}};
 if(code)mine=Link.guest(code,cb,()=>({t:'join',name:typed(),token:room?room.token:token}));
 else mine=Link.host(cb,{t:'join',name:typed(),cfg:{map:cfg.map,bots:0,level:cfg.level}});
 net=mine;
 function handle(d){
  if(d.t==='room'){$('make').disabled=false;const was=room;room=d;seat.set({code:d.code,token:d.token,host:!code&&!Link.relayed(d.code)});
   if(location.hash!=='#'+d.code)history.replaceState(null,'','#'+d.code);$('net').textContent='방 '+d.code;
   if(!was&&mode!=='play')show('lobby');drawRoom()}
  else if(d.t==='err'){if(!room){const n=net;cb.fail(d.m);if(n)n.close();return}$('lobbyMsg').textContent=d.m;if(mode==='play')$('pText').textContent=d.m}
  else if(d.t==='go'){G={me:d.me,ps:d.ps,snaps:[],pend:[],evq:[],pred:null,off:null,ex:0,ey:0,out:[],last:null,over:null,keys:d.ps.map(()=>({}))};world=null;show('play')}
  else if(d.t==='s'){if(G)snap(d)}
  else if(d.t==='over'){if(G){G.over=d.scores;result(d.scores,G.ps);fanfare()}}
  else if(d.t==='pong')$('net').textContent=(room?'방 '+room.code+' · ':'')+'지연 '+Math.round(performance.now()-d.n)+'ms'}}
function drawRoom(){$('bigCode').textContent=room.code;const box=$('members');box.textContent='';
 for(const m of room.members){const d=document.createElement('div');d.className='mem'+(m.on?'':' off');const i=document.createElement('i');i.style.background=CHARS[m.slot].c;const s=document.createElement('small');s.textContent=[m.id===room.host?'방장':'',m.id===room.you?'나':'',m.on?'':'끊김'].filter(Boolean).join(' · ');d.append(i,m.name,s);box.append(d)}
 if(mode==='lobby')syncCfg()}

let seq=0; // 새 경기가 시작돼도 이어서 센다: 지난 경기의 늦은 입력과 섞이지 않게
function predict(b,ev){const s=G.last;C.move(G.pred,s.m==='play'?b:0,s.mi,s.it===G.me,1,ev)}
const moving=s=>s.m==='play'||s.m==='end';
function snap(d){const g=G,o=d.k-performance.now()*.06;g.off=g.off===null?o:g.off+(o-g.off)*(o>g.off?.3:.02);
 const fresh=!g.last||g.last.r!==d.r;g.last=d;g.snaps.push(d);while(g.snaps.length>40)g.snaps.shift();
 while(g.pend.length&&g.pend[0][0]<=d.a)g.pend.shift();
 if(!g.pred)g.pred=C.newPlayer(g.me,'',true);const bx=g.pred.x,by=g.pred.y;Object.assign(g.pred,d.me);
 if(moving(d))for(const[,b]of g.pend)predict(b);
 g.ex+=bx-g.pred.x;g.ey+=by-g.pred.y;if(fresh||Math.hypot(g.ex,g.ey)>160)g.ex=g.ey=0;
 for(const e of d.e)if(e[1]!==g.me||!['jump','land','bounce','pad'].includes(e[0]))g.evq.push([d.k,e])}
function netStep(){const g=G;if(!g||!g.last||g.over)return;const b=$('pause').hidden?bits():0;seq++;g.out.push(b);
 if(moving(g.last)){g.pend.push([seq,b]);if(g.pend.length>90)g.pend.shift();predict(b,(k,p)=>Draw.event([k,p.i,C.ccx(p),p.y+C.PH/2,0]))}
 if(g.out.length>=2){if(net)net.send({t:'i',s:seq-g.out.length+1,b:g.out});g.out=[]}}
function netView(dt){const g=G;if(!g||!g.last)return null;const k=performance.now()*.06+g.off-6,s=g.snaps;let i=s.length-1;while(i>0&&s[i-1].k>=k)i--;
 const B=s[i],A=i>0?s[i-1]:B,same=A.r===B.r&&B.k>A.k,f=same?Math.max(0,Math.min(1,(k-A.k)/(B.k-A.k))):1,L=g.last;
 g.evq=g.evq.filter(([t,e])=>{if(t<=k||e[1]===g.me||e[0]==='boom'||e[0]==='tag'){Draw.event(e);return false}return true});
 const sm=Math.exp(-dt*14);g.ex*=sm;g.ey*=sm;
 const players=L.p.map((q,n)=>{const b=B.p[n],a=same?A.p[n]:b,P=n===g.me&&g.pred,m=P||{x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,vx:b[2],vy:b[3],face:b[4],ground:!!b[5]},t=P?q:b;
  return{i:n,key:g.keys[n],name:g.ps[n].name+(g.ps[n].human&&!q[12]?'(자동)':''),col:CHARS[g.ps[n].slot].c,x:m.x+(P?g.ex:0),y:m.y+(P?g.ey:0),vx:m.vx,vy:m.vy,face:m.face,ground:m.ground,stun:t[6],immune:t[7],shoe:t[8],spring:t[9],frozen:t[10],score:q[11]}});
 return{mapI:L.mi,mode:L.m,timer:L.tm,count:L.ct,it:L.it,round:L.r,me:g.me,players,items:L.i.map(q=>({k:q[1],x:q[2],y:q[3]}))}}

/* ---- 루프 ---- */
let last=performance.now(),acc=0;
function advance(dt){acc+=dt;while(acc>=STEP){acc-=STEP;
  if(mode!=='play'){if(!demo||demo.mode==='over'){demo=C.newWorld(CHARS.map(q=>({name:q.n,human:false})),-1,1);demo.me=-1}stepLocal(demo,0)}
  else if(online)netStep();
  else if(world&&!paused&&world.mode!=='over'){stepLocal(world,bits());if(world.mode==='over'){result(world.players.map(p=>p.score),world.players);fanfare()}}}
 const v=mode!=='play'?demo:online?netView(dt):world;if(!v)return;v.players.forEach((p,i)=>{if(!p.col)p.col=CHARS[i].c});Draw.frame(v,dt)}
function loop(now){const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;advance(dt);requestAnimationFrame(loop)}
show('home');requestAnimationFrame(loop);Link.wake();

/* 주소 뒤 #코드 로 들어오면 코드를 채워 준다. 새로고침한 것이면 앉았던 자리로 돌아간다. */
const h=location.hash.slice(1);
if(/^\d{4}$/.test(h)){const q=seat.get();
 if(q&&q.code===h&&q.host){seat.set(null);history.replaceState(null,'',location.pathname+location.search);say('새로고침해서 방이 닫혔어요. 방을 다시 만들어 주세요.')}
 else{$('code').value=h;if(q&&q.code===h)connect(h,q.token);else say('친구의 방 코드를 채워 뒀어요. 이름을 쓰고 들어가기를 누르세요.')}}
window.__sullae={advance,get world(){return world},get G(){return G},get room(){return room},get mode(){return mode},get demo(){return demo}};
}
