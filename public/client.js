/* 화면 전환, 키 입력, 혼자 연습, 온라인 접속(내 캐릭터는 예측하고 남은 사람은 부드럽게 잇는다) */
{
const C=SullaeCore,{STEP,CHARS,MAPS}=C,$=id=>document.getElementById(id);
// 파일로 바로 열었을 때 접속할 서버 주소. 주소로 열면 그 주소의 서버를 쓴다.
const ONLINE='https://sullae-run.onrender.com';
const BASE=location.protocol.startsWith('http')?location.origin:ONLINE;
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
 const k=document.createElement('canvas');k.width=280;k.height=150;const g=k.getContext('2d');if(v>=0)g.drawImage(Draw.minis[v],0,0);else MAPS.forEach((_,i)=>g.drawImage(Draw.minis[i],i*94,0,92,150,i*94,0,92,150));
 b.append(k,n);mapRow.append(b)});
function syncCfg(){const solo=mode==='solo',q=solo||!room?cfg:room.cfg,host=solo||!!room&&room.host===room.you,playing=!solo&&!!room&&room.playing;
 for(const r of document.querySelectorAll('[data-k]'))for(const b of r.querySelectorAll('.seg')){b.setAttribute('aria-pressed',String(+b.dataset.v===q[r.dataset.k]));b.disabled=!host||playing;if(r.dataset.k==='bots'&&b.dataset.v==='0')b.hidden=solo}
 $('mapLab').textContent=host?'맵 고르기':'맵 (방장이 골라요)';$('start').hidden=!host;$('start').disabled=playing;
 $('lobbyMsg').textContent=solo||!room?'':playing?'지금 경기 중이에요. 끝나면 함께 할 수 있어요.':!host?'방장이 시작하기를 기다리는 중이에요.':room.members.filter(m=>m.on).length+q.bots<2?'친구가 들어오면 시작할 수 있어요.':''}
for(const r of document.querySelectorAll('[data-k]'))r.addEventListener('click',e=>{const b=e.target.closest('.seg');if(!b||b.disabled)return;const k=r.dataset.k,v=+b.dataset.v;
 if(mode==='solo'){cfg[k]=v;store.set('sullae2',cfg);syncCfg()}else if(net)net.send({t:'cfg',cfg:{...room.cfg,[k]:v}})});
const typed=()=>$('name').value.trim().slice(0,8);
$('name').value=store.get('sullae-name','');$('name').onchange=()=>store.set('sullae-name',typed());
$('make').onclick=()=>{Draw.wake();connect({t:'create',cfg:{map:cfg.map,bots:0,level:cfg.level}})};
$('joinForm').onsubmit=e=>{e.preventDefault();Draw.wake();const c=$('code').value.trim();if(!/^\d{4}$/.test(c))return say('코드는 숫자 네 자리예요.');connect({t:'join',code:c})};
$('solo').onclick=()=>{Draw.wake();if(net)leave();say('');if(cfg.bots<1)cfg.bots=1;show('solo')};
$('out').onclick=()=>leave();
$('start').onclick=()=>{Draw.wake();$('start').blur();if(mode==='solo')startSolo();else if(net)net.send({t:'start'})};
$('copy').onclick=async()=>{const u=BASE+'/#'+room.code;try{await navigator.clipboard.writeText(u);$('copy').textContent='복사했어요!'}catch(e){$('copy').textContent=u}setTimeout(()=>$('copy').textContent='초대 주소 복사',4000)};
function dialog(title,text,go,lobby){$('pTitle').textContent=title;$('pText').textContent=text;$('resume').textContent=go;$('resume').hidden=!go;$('toLobby').hidden=!lobby;$('toLobby').textContent=online?'방으로':'맵 바꾸기';$('pause').hidden=false}
const over=()=>online?!!(G&&G.over):!!world&&world.mode==='over';
$('resume').onclick=()=>{$('resume').blur();if(!over()){paused=false;$('pause').hidden=true}else if(online)net&&net.send({t:'start'});else startSolo()};
$('toLobby').onclick=()=>{world=null;G=null;show(online?'lobby':'solo')};
$('quit').onclick=()=>leave();
function leave(){if(net){net.send({t:'leave'});net.close()}net=null;room=null;G=null;world=null;online=false;$('make').disabled=false;say('');$('net').textContent='';history.replaceState(null,'',location.pathname+location.search);seat.set(null);show('home')}
function result(scores,players){const top=Math.max(...scores),w=players.filter((p,i)=>scores[i]===top).map(p=>p.name),host=!online||room.host===room.you;
 dialog(w.join(' · ')+(w.length>1?' 공동 우승!':' 우승!'),players.map((p,i)=>p.name+' '+scores[i]+'점').join(' · ')+(host?'':' — 방장이 다시 시작할 수 있어요'),host?'한 판 더':'',true)}
const fanfare=()=>{Draw.beep(660,.15);setTimeout(()=>Draw.beep(880,.3),150)};

/* ---- 입력 ---- */
const KEY={ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowUp:4,KeyW:4,Space:4,ArrowDown:8,KeyS:8},keys=new Set();let touch=0;
const bits=()=>{let b=touch;for(const k of keys)b|=KEY[k];return b};
addEventListener('keydown',e=>{if(mode!=='play')return;const menu=!$('pause').hidden;
 if(e.code==='Escape'){if(over())return;if(menu){paused=false;$('pause').hidden=true}else{keys.clear();paused=!online;dialog('잠깐 메뉴',online?'온라인 경기는 멈추지 않아요!':'잠깐 멈췄어요.','계속',!online)}}
 else if(!menu&&KEY[e.code]){e.preventDefault();keys.add(e.code)}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();touch=0});
for(const b of document.querySelectorAll('.touch button')){const v=+b.dataset.b,off=()=>{touch&=~v;b.classList.remove('on')};b.addEventListener('pointerdown',e=>{e.preventDefault();touch|=v;b.classList.add('on')});for(const k of['pointerup','pointercancel','pointerleave'])b.addEventListener(k,off)}

/* ---- 혼자 ---- */
function startSolo(){online=false;world=C.newWorld([{name:typed()||CHARS[0].n,human:true},...Array.from({length:cfg.bots},(_,i)=>({name:CHARS[i+1].n,human:false}))],cfg.map,cfg.level);world.me=0;show('play')}
function stepLocal(w,input){C.step(w,()=>[input]);for(const e of w.ev)Draw.event(e,w.me<0);w.ev.length=0}

/* ---- 온라인 ---- */
function connect(first){
 if(net)net.close();room=null;online=true;let sock=null,dead=false,t0=Date.now(),ready=false,pt=0;$('make').disabled=true;
 const me={send(o){if(sock&&sock.readyState===1)sock.send(JSON.stringify(o))},close(){dead=true;clearInterval(pt);if(sock)sock.close()}};net=me;
 const fail=m=>{me.close();if(net!==me)return;leave();say(m)};
 function open(){if(dead)return;if(!room)say(Date.now()-t0>2500?'서버를 깨우는 중이에요… 1분쯤 걸릴 수 있어요.':'연결하는 중…');
  const s=sock=new WebSocket(BASE.replace(/^http/,'ws')),slow=setTimeout(()=>{if(s.readyState===0)s.close()},20000),hint=setTimeout(()=>{if(!dead&&!room)say('서버를 깨우는 중이에요… 1분쯤 걸릴 수 있어요.')},3000);
  const done=()=>{clearTimeout(slow);clearTimeout(hint)};
  s.onopen=()=>{done();me.send(room?{t:'join',code:room.code,token:room.token,name:typed()}:{...first,name:typed()});clearInterval(pt);pt=setInterval(()=>me.send({t:'ping',n:performance.now()}),2000)};
  s.onmessage=e=>{if(!dead)handle(JSON.parse(e.data))};
  s.onclose=()=>{done();clearInterval(pt);if(dead||s!==sock)return;
   if(ready){ready=false;t0=Date.now()}
   if(room){$('net').textContent='연결이 끊겼어요. 다시 잇는 중…';if(Date.now()-t0>40000)return fail('연결이 끊겼어요.')}
   else if(Date.now()-t0>90000)return fail('서버에 연결하지 못했어요. 인터넷을 확인해 주세요.');
   setTimeout(open,1200)}}
 function handle(d){
  if(d.t==='room'){ready=true;$('make').disabled=false;const was=room;room=d;seat.set({code:d.code,token:d.token});
   if(location.hash!=='#'+d.code)history.replaceState(null,'','#'+d.code);$('net').textContent='방 '+d.code;
   if(!was&&mode!=='play')show('lobby');drawRoom();if(G&&G.over&&was&&was.host!==d.host)result(G.over,G.ps)}
  else if(d.t==='err'){if(!room||d.gone)return fail(d.m);$('lobbyMsg').textContent=d.m;if(mode==='play')$('pText').textContent=d.m}
  else if(d.t==='go'){G={me:d.me,ps:d.ps,snaps:[],pend:[],evq:[],pred:null,off:null,ex:0,ey:0,out:[],last:null,over:null,keys:d.ps.map(()=>({}))};world=null;show('play')}
  else if(d.t==='s'){if(G)snap(d)}
  else if(d.t==='over'){if(G){G.over=d.scores;result(d.scores,G.ps);fanfare()}}
  else if(d.t==='pong')$('net').textContent=(room?'방 '+room.code+' · ':'')+'지연 '+Math.round(performance.now()-d.n)+'ms'}
 open()}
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
show('home');requestAnimationFrame(loop);

/* 주소 뒤 #코드 로 들어오면 코드를 채워 준다. 새로고침한 것이면 앉았던 자리로 돌아간다. */
const h=location.hash.slice(1);
if(/^\d{4}$/.test(h)){$('code').value=h;const q=seat.get();if(q&&q.code===h)connect({t:'join',code:h,token:q.token});else say('친구의 방 코드를 채워 뒀어요. 이름을 쓰고 들어가기를 누르세요.')}
window.__sullae={advance,get world(){return world},get G(){return G},get room(){return room},get mode(){return mode},get demo(){return demo}};
}
