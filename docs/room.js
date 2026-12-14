/* 방 하나를 맡는 심판. 서버(server.js)에서 돌거나, 서버를 못 쓸 때는 방을 만든 사람의 브라우저에서 돈다.
   shared(서버 방)면 방장이 나가도 다른 사람이 방장을 이어받는다.
   연결 하나는 {send(글), close(), busy()} 이고, join(연결) 이 {message(글), closed()} 를 돌려준다. */
(function(root){
const C=typeof module!=='undefined'?require('./core.js'):root.SullaeCore;
const MAX_HUMANS=4,KEEP=45000; // 끊긴 자리는 45초 동안 남겨 둔다
const int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d;
const cleanName=s=>String(typeof s==='string'?s:'').replace(/[\p{C}]/gu,'').trim().slice(0,8);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000;
const send=(s,o)=>{if(s&&!s.busy())s.send(typeof o==='string'?o:JSON.stringify(o))};
const timer=(fn,ms)=>{const t=setInterval(fn,ms);return()=>clearInterval(t)};

function createRoom(code,every=timer,shared=false){
 const room={code,members:[],next:1,host:1,cfg:{map:0,bots:0,level:1},world:null,stop:null,list:null};
 let closed=false;
 const tell=()=>{for(const m of room.members)send(m.sock,{t:'room',code,you:m.id,token:m.token,host:room.host,playing:!!room.stop,cfg:room.cfg,
  members:room.members.map(q=>({id:q.id,name:q.name,on:!!q.sock,slot:q.slot}))})};
 const setCfg=c=>{if(!c||typeof c!=='object')return;room.cfg={map:int(c.map,-1,C.MAPS.length-1,room.cfg.map),bots:int(c.bots,0,3,room.cfg.bots),level:int(c.level,0,2,room.cfg.level)}};
 function add(sock,name){const used=new Set(room.members.map(m=>m.slot));let slot=0;while(used.has(slot))slot++;
  const m={id:room.next++,token:token(),name:name||C.CHARS[slot].n,slot,sock,q:[],ack:0,budget:0,starve:0,p:null,gone:0};room.members.push(m);return m}
 const pass=m=>{if(!shared||room.host!==m.id)return;const h=room.members.find(q=>q!==m&&q.sock);if(h)room.host=h.id};
 function remove(m){clearTimeout(m.gone);pass(m);room.members=room.members.filter(q=>q!==m);if(m.p)m.p.human=false;tell()}
 const halt=()=>{if(room.stop)room.stop();room.stop=null;room.world=null};

 const goMsg=me=>({t:'go',me,map:room.world.mapI,ps:room.list});
 function start(){
  const humans=room.members.filter(m=>m.sock),list=humans.map(m=>({name:m.name,human:true,slot:m.slot})),used=new Set(list.map(q=>q.slot));
  for(let i=0;i<room.cfg.bots&&list.length<MAX_HUMANS;i++){let s=0;while(used.has(s))s++;used.add(s);list.push({name:C.CHARS[s].n,human:false,slot:s})}
  if(list.length<2)return false;
  const w=room.world=C.newWorld(list,room.cfg.map,room.cfg.level);room.list=list;
  for(const m of room.members)m.p=null;
  humans.forEach((m,i)=>{Object.assign(m,{p:w.players[i],q:[],ack:0,budget:0,starve:0});send(m.sock,goMsg(i))});
  let t=performance.now(),acc=0;
  room.stop=every(()=>{const n=performance.now();acc=Math.min(acc+(n-t)/1000,.25);t=n;while(acc>=C.STEP&&room.world){acc-=C.STEP;tick()}},8);
  tell();return true}

 /* 사람 입력은 보낸 순서 그대로 한 걸음씩 적용한다 → 보낸 쪽의 예측과 정확히 같은 결과가 나온다.
    budget 이 시간보다 빨리 걷는 것을 막고, 입력이 끊기면 멈춘 채로 물리만 흐르게 한다. */
 function inputs(m){m.budget=Math.min(m.budget+1,20);const out=[];
  while(m.q.length>24)m.ack=m.q.shift()[0];
  while(m.q.length&&m.budget>=1&&out.length<4){const[s,b]=m.q.shift();m.ack=s;out.push(b);m.budget--}
  if(out.length)m.starve=0;else if(++m.starve>15){out.push(0);m.budget--}
  return out}
 function tick(){const w=room.world;
  C.step(w,p=>{const m=room.members.find(q=>q.p===p);return m?inputs(m):[]});
  if(w.mode==='over'){halt();const o=JSON.stringify({t:'over',scores:w.players.map(p=>p.score)});for(const m of room.members){if(m.p)send(m.sock,o);m.p=null}tell();return}
  if(w.tick%2)return;
  const base=JSON.stringify({t:'s',k:w.tick,m:w.mode,mi:w.mapI,r:w.round,tm:r3(w.timer),ct:r3(w.count),it:w.it,
   p:w.players.map(p=>[r1(p.x),r1(p.y),Math.round(p.vx),Math.round(p.vy),p.face,p.ground?1:0,r3(p.stun),r3(p.immune),r3(p.shoe),r3(p.spring),r3(p.frozen),p.score,p.human?1:0]),
   i:w.items.map(q=>[q.id,q.k,q.x,q.y]),e:w.ev}).slice(0,-1);
  w.ev=[];
  for(const m of room.members){if(!m.p)continue;const p=m.p,me={x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,coyote:p.coyote,prevJ:p.prevJ,padded:!!p.padded,face:p.face};for(const k of C.TIMERS)me[k]=p[k];
   send(m.sock,base+',"a":'+m.ack+',"me":'+JSON.stringify(me)+'}')}}

 function join(sock,owner){ // owner: 방을 만든 사람의 연결. 이 사람만 설정을 바꾸고 시작할 수 있다
  let me=null,budget=200,at=Date.now();
  const err=m=>send(sock,{t:'err',m});
  function message(raw){
   if(closed||typeof raw!=='string'||raw.length>2048)return;
   const n=Date.now();budget=Math.min(200,budget+(n-at)*.12);at=n;if(--budget<0){sock.close();return}
   let d;try{d=JSON.parse(raw)}catch(e){return}if(!d||typeof d!=='object')return;
   if(d.t==='i'){if(!me||!me.p||!Array.isArray(d.b)||d.b.length>20||!Number.isInteger(d.s))return;
    d.b.forEach((b,i)=>{const s=d.s+i,last=me.q.length?me.q[me.q.length-1][0]:me.ack;if(s>last)me.q.push([s,int(b,0,15,0)])});return}
   if(d.t==='ping'){send(sock,{t:'pong',n:d.n});return}
   if(d.t==='join'){if(me)return;
    const old=typeof d.token==='string'&&room.members.find(m=>m.token===d.token);
    if(old){const s=old.sock;old.sock=null;if(s)s.close();clearTimeout(old.gone);me=old;me.sock=sock;me.q=[];me.ack=0;
     if(shared&&!room.members.some(q=>q.id===room.host&&q.sock))room.host=me.id;
     if(me.p&&room.world){me.p.human=true;send(sock,goMsg(me.p.i))}tell();return}
    if(room.members.length>=MAX_HUMANS)return err('방이 꽉 찼어요 (최대 4명).');
    me=add(sock,cleanName(d.name));if(owner){room.host=me.id;setCfg(d.cfg)}tell();return}
   if(!me)return;
   if(d.t==='leave'){const m=me;me=null;remove(m);return}
   if(shared?me.id!==room.host:!owner)return;
   if(d.t==='cfg'&&!room.stop){setCfg(d.cfg);tell()}
   else if(d.t==='start'&&!room.stop&&!start())err('두 명 이상이어야 해요. 친구를 기다리거나 컴퓨터를 넣어 주세요.')}
  function gone(){if(!me||me.sock!==sock)return;const m=me;me=null;m.sock=null;if(m.p)m.p.human=false; // 돌아올 때까지 컴퓨터가 대신 뛴다
   pass(m);m.gone=setTimeout(()=>remove(m),KEEP);tell()}
  return{message,closed:gone}}
 function close(){if(closed)return;for(const m of room.members){clearTimeout(m.gone);send(m.sock,{t:'bye'})}halt();closed=true}
 return{join,close,size:()=>room.members.length}}

root.SullaeRoom=createRoom;if(typeof module!=='undefined')module.exports=createRoom;
})(typeof window!=='undefined'?window:globalThis);
