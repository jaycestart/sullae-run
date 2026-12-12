/* 술래 런 서버 — 화면 파일을 주고, 방 코드로 사람을 모으고, 경기를 직접 돌려 판정한다. */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const{WebSocketServer}=require('ws');
const C=require('./public/core.js');C.loadNav(require('./public/nav.js'));
const PORT=+process.env.PORT||8765,PUB=path.join(__dirname,'public');
const MAX_HUMANS=4,MAX_ROOMS=60,KEEP=45000; // 끊긴 자리는 45초 동안 남겨 둔다
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.ico':'image/x-icon'};
const FILES=new Set(fs.readdirSync(PUB));

const server=http.createServer((q,r)=>{
 const u=q.url.split('?')[0];if(u==='/healthz'){r.end('ok');return}
 const f=u==='/'?'index.html':u.slice(1);
 if((q.method!=='GET'&&q.method!=='HEAD')||!FILES.has(f)){r.writeHead(404);r.end();return}
 r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
 if(q.method==='HEAD')r.end();else fs.createReadStream(path.join(PUB,f)).pipe(r)});
const wss=new WebSocketServer({server,maxPayload:2048});

const rooms=new Map();
const int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d;
const cleanName=s=>String(typeof s==='string'?s:'').replace(/[\p{C}]/gu,'').trim().slice(0,8);
const send=(s,o)=>{if(s&&s.readyState===1&&s.bufferedAmount<200000)s.send(typeof o==='string'?o:JSON.stringify(o))};

function newCode(){for(let i=0;i<500;i++){const c=String(crypto.randomInt(1000,10000));if(!rooms.has(c))return c}return null}
function roomMsg(room){for(const m of room.members)send(m.sock,{t:'room',code:room.code,you:m.id,token:m.token,host:room.host,playing:!!room.loop,cfg:room.cfg,
 members:room.members.map(q=>({id:q.id,name:q.name,on:!!q.sock,slot:q.slot}))})}
function addMember(room,sock,name){const used=new Set(room.members.map(m=>m.slot));let slot=0;while(used.has(slot))slot++;
 const m={id:room.next++,token:crypto.randomBytes(12).toString('hex'),name:name||C.CHARS[slot].n,slot,sock,q:[],ack:0,budget:0,starve:0,p:null};
 room.members.push(m);return m}
function removeMember(room,m){clearTimeout(m.gone);room.members=room.members.filter(q=>q!==m);if(m.p)m.p.human=false;
 if(!room.members.length){clearInterval(room.loop);rooms.delete(room.code);return}
 if(room.host===m.id)room.host=(room.members.find(q=>q.sock)||room.members[0]).id;roomMsg(room)}

function start(room){
 const humans=room.members.filter(m=>m.sock),list=humans.map(m=>({name:m.name,human:true,slot:m.slot}));
 const used=new Set(list.map(q=>q.slot));
 for(let i=0;i<room.cfg.bots&&list.length<MAX_HUMANS;i++){let s=0;while(used.has(s))s++;used.add(s);list.push({name:C.CHARS[s].n,human:false,slot:s})}
 if(list.length<2)return false;
 const w=room.world=C.newWorld(list,room.cfg.map,room.cfg.level);
 for(const m of room.members)m.p=null;
 humans.forEach((m,i)=>{m.p=w.players[i];m.q=[];m.ack=0;m.budget=0;m.starve=0});
 humans.forEach((m,i)=>send(m.sock,goMsg(room,list,i)));room.list=list;
 let t=performance.now(),acc=0;clearInterval(room.loop);
 room.loop=setInterval(()=>{const n=performance.now();acc=Math.min(acc+(n-t)/1000,.25);t=n;
  while(acc>=C.STEP){acc-=C.STEP;tick(room)}},8);
 roomMsg(room);return true}
const goMsg=(room,list,me)=>({t:'go',me,map:room.world.mapI,ps:list.map(q=>({name:q.name,slot:q.slot,human:q.human}))});

/* 사람 입력은 보낸 순서 그대로 한 걸음씩 적용한다 → 보낸 쪽의 예측과 정확히 같은 결과가 나온다.
   budget 이 시간보다 빨리 걷는 것을 막고, 입력이 끊기면 멈춘 채로 물리만 흐르게 한다. */
function inputs(m){m.budget=Math.min(m.budget+1,20);const out=[];
 while(m.q.length>24){m.ack=m.q.shift()[0]}
 while(m.q.length&&m.budget>=1&&out.length<4){const[s,b]=m.q.shift();m.ack=s;out.push(b);m.budget--}
 if(out.length)m.starve=0;else if(++m.starve>15){out.push(0);m.budget--}
 return out}
function tick(room){const w=room.world;if(!w)return;
 const by=new Map(room.members.filter(m=>m.p).map(m=>[m.p,m]));
 C.step(w,p=>{const m=by.get(p);return m?inputs(m):[]});
 if(w.mode==='over'){clearInterval(room.loop);room.loop=null;room.world=null;
  const o=JSON.stringify({t:'over',scores:w.players.map(p=>p.score)});for(const m of room.members){if(m.p)send(m.sock,o);m.p=null}roomMsg(room);return}
 if(w.tick%2===0)snap(room,w)}
const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000;
function snap(room,w){
 const base=JSON.stringify({t:'s',k:w.tick,m:w.mode,mi:w.mapI,r:w.round,tm:r3(w.timer),ct:r3(w.count),it:w.it,
  p:w.players.map(p=>[r1(p.x),r1(p.y),Math.round(p.vx),Math.round(p.vy),p.face,p.ground?1:0,r3(p.stun),r3(p.immune),r3(p.shoe),r3(p.spring),r3(p.frozen),p.score,p.human?1:0]),
  i:w.items.map(q=>[q.id,q.k,q.x,q.y]),e:w.ev}).slice(0,-1);
 w.ev=[];
 for(const m of room.members){if(!m.p)continue;const p=m.p,me={x:p.x,y:p.y,vx:p.vx,vy:p.vy,ground:p.ground,coyote:p.coyote,prevJ:p.prevJ,padded:!!p.padded,face:p.face};for(const k of C.TIMERS)me[k]=p[k];
  send(m.sock,base+',"a":'+m.ack+',"me":'+JSON.stringify(me)+'}')}}

wss.on('connection',sock=>{
 let room=null,me=null,fails=0,budget=200,at=Date.now();sock.alive=true;sock.on('pong',()=>sock.alive=true);sock.on('error',()=>{});
 const err=m=>send(sock,{t:'err',m});
 const leave=()=>{if(room&&me)removeMember(room,me);room=me=null};
 sock.on('message',raw=>{
  const n=Date.now();budget=Math.min(200,budget+(n-at)*.12);at=n;if(--budget<0){sock.terminate();return}
  let d;try{d=JSON.parse(raw)}catch{return}if(!d||typeof d!=='object')return;
  if(d.t==='i'){if(!me||!me.p||!Array.isArray(d.b)||d.b.length>20||!Number.isInteger(d.s))return;
   d.b.forEach((b,i)=>{const s=d.s+i,last=me.q.length?me.q[me.q.length-1][0]:me.ack;if(s>last)me.q.push([s,int(b,0,15,0)])});return}
  if(d.t==='ping'){send(sock,{t:'pong',n:d.n});return}
  if(d.t==='create'){leave();if(rooms.size>=MAX_ROOMS)return err('지금은 방이 꽉 찼어요. 잠시 뒤에 다시 해 주세요.');
   const code=newCode();if(!code)return err('방을 만들지 못했어요.');
   room={code,members:[],next:1,host:1,cfg:{map:0,bots:0,level:1},world:null,loop:null};rooms.set(code,room);cfg(d.cfg);me=addMember(room,sock,cleanName(d.name));roomMsg(room);return}
  if(d.t==='join'){if(fails>=15)return err('코드를 너무 많이 틀렸어요. 새로고침한 뒤 다시 해 주세요.');
   const code=String(d.code||''),q=rooms.get(code);if(!q){fails++;return send(sock,{t:'err',m:'그 코드의 방이 없어요. 숫자를 다시 확인해 주세요.',gone:true})}
   const old=typeof d.token==='string'&&q.members.find(m=>m.token===d.token);
   if(old){if(old===me)return;leave();if(old.sock&&old.sock!==sock){const s=old.sock;old.sock=null;s.terminate()}
    clearTimeout(old.gone);room=q;me=old;me.sock=sock;me.q=[];me.ack=0;
    if(me.p&&room.loop){me.p.human=true;send(sock,goMsg(room,room.list,me.p.i))}roomMsg(room);return}
   if(q.members.length>=MAX_HUMANS)return err('방이 꽉 찼어요 (최대 4명).');
   leave();room=q;me=addMember(room,sock,cleanName(d.name));roomMsg(room);return}
  if(!room)return;
  if(d.t==='leave'){leave();return}
  if(room.host!==me.id)return;
  if(d.t==='cfg'&&!room.loop){cfg(d.cfg);roomMsg(room)}
  else if(d.t==='start'&&!room.loop){if(!start(room))err('두 명 이상이어야 해요. 친구를 기다리거나 컴퓨터를 넣어 주세요.')}});
 function cfg(c){if(!c||typeof c!=='object')return;room.cfg={map:int(c.map,-1,C.MAPS.length-1,room.cfg.map),bots:int(c.bots,0,3,room.cfg.bots),level:int(c.level,0,2,room.cfg.level)}}
 sock.on('close',()=>{if(!room||!me||me.sock!==sock)return;const r=room,m=me;m.sock=null;if(m.p)m.p.human=false; // 돌아올 때까지 컴퓨터가 대신 뛴다
  if(r.host===m.id){const h=r.members.find(q=>q.sock);if(h)r.host=h.id}
  m.gone=setTimeout(()=>removeMember(r,m),KEEP);roomMsg(r)})});
setInterval(()=>{for(const s of wss.clients){if(!s.alive){s.terminate();continue}s.alive=false;s.ping()}},15000);
// 같은 와이파이의 다른 기기와 Render 에서 모두 접속할 수 있게 연다.
server.listen(PORT,process.env.HOST||'0.0.0.0',()=>console.log('술래 런 http://localhost:'+PORT));
