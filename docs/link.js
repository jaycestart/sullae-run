/* 방 연결. 보통은 서버(server.js, Render)에 붙고, 서버를 못 쓰면 브라우저끼리 직접 잇는다.
   방 코드 1000~7999 는 서버 방, 8000~9999 는 직접 잇는 방이라 코드만 보고 길을 고른다.

   브라우저끼리 직접 잇기(WebRTC). 경기 내용은 두 브라우저가 직접 주고받고, 방 코드로 서로를 찾을 때만 바깥 안내소를 쓴다.
   안내소는 둘: ① PeerJS 공용 안내소 ② ntfy.sh 쪽지함. 한쪽이 막히거나 죽어도 다른 쪽으로 만난다.
   ②의 쪽지는 누구나 볼 수 있는 곳을 지나므로 접속 정보를 그때그때 만든 열쇠(ECDH)로 잠가서 보낸다.
   host(콜백) / guest(코드, 콜백) 모두 {send(객체), close()} 를 돌려준다.
   콜백: message(객체), status(글), fail(글), lost() — 연결이 끊겨 다시 잇는 중 */
const Link=(()=>{
const ID=code=>'sullae-run-v3-'+code;
/* 화면이 가려져도 느려지지 않는 시계: 일꾼(Worker)이 똑딱인다 */
function every(fn,ms){try{const u=URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`])),w=new Worker(u);w.onmessage=fn;return()=>{w.terminate();URL.revokeObjectURL(u)}}catch(e){const t=setInterval(fn,ms);return()=>clearInterval(t)}}
const wrap=conn=>({send(s){try{conn.send(s)}catch(e){}},close(){conn.close()},busy:()=>!conn.open||!!conn.dataChannel&&conn.dataChannel.bufferedAmount>200000});
const OPT={reliable:true,serialization:'raw'};
const ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']},{urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}],sdpSemantics:'unified-plan'};
const BLOCKED='안내 서버 두 곳에 모두 닿지 못했어요. 지금 쓰는 인터넷(학교·회사 와이파이 등)이나 광고 차단 프로그램이 막고 있을 수 있어요. 휴대폰 핫스팟으로 바꿔서 다시 해 보세요.';

/* ---- ② 쪽지함 ---- */
const BOX=code=>'https://ntfy.sh/sullae-run-v3-'+code;
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const EC={name:'ECDH',namedCurve:'P-256'};
const newKeys=async()=>{const k=await crypto.subtle.generateKey(EC,false,['deriveKey']);return{priv:k.privateKey,pub:b64(await crypto.subtle.exportKey('raw',k.publicKey))}};
const shared=async(priv,pub)=>crypto.subtle.deriveKey({name:'ECDH',public:await crypto.subtle.importKey('raw',un64(pub),EC,false,[])},priv,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const lock=async(key,text)=>{const n=crypto.getRandomValues(new Uint8Array(12));return{n:b64(n),c:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv:n},key,new TextEncoder().encode(text)))}};
const unlock=async(key,m)=>new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(m.n)},key,un64(m.c)));
const post=async(code,o)=>{const r=await fetch(BOX(code)+'?cache=no&firebase=no',{method:'POST',body:JSON.stringify(o)});if(!r.ok)throw Error('쪽지 '+r.status)};
function listen(code,onMsg,onUp,onDown){let es=null,off=false,t=0;
 const go=()=>{if(off)return;es=new EventSource(BOX(code)+'/sse');es.onopen=()=>{if(!off)onUp()};
  es.onmessage=e=>{if(off)return;let m;try{m=JSON.parse(JSON.parse(e.data).message)}catch(x){return}if(m&&typeof m==='object')onMsg(m)};
  es.onerror=()=>{if(off)return;onDown&&onDown();if(es.readyState===2){es.close();t=setTimeout(go,10000)}}};go();
 return()=>{off=true;clearTimeout(t);es&&es.close()}}
/* 접속 후보를 다 모은 뒤 한 장으로 보낸다(쪽지 수와 4KB 제한 때문에). 안 쓰는 tcp 후보는 뺀다 */
const gathered=pc=>new Promise(r=>{const done=()=>r({type:pc.localDescription.type,sdp:pc.localDescription.sdp.replace(/a=candidate:\S+ \d+ tcp .*\r\n/gi,'')});
 if(pc.iceGatheringState==='complete')return done();pc.addEventListener('icegatheringstatechange',()=>pc.iceGatheringState==='complete'&&done());setTimeout(done,2500)});
/* PeerJS 연결과 같은 모양으로 감싼다 */
function channel(pc){const h={},c={open:false,dataChannel:null,on(k,f){(h[k]=h[k]||[]).push(f)},send(s){c.dataChannel.send(s)},
  close(){if(c.gone)return;c.gone=true;c.open=false;try{pc.close()}catch(e){}emit('close')},use(dc){c.dataChannel=dc;const up=()=>{if(c.open||c.gone)return;c.open=true;emit('open')};dc.onopen=up;dc.onmessage=e=>emit('data',e.data);dc.onclose=()=>c.close();if(dc.readyState==='open')up()}};
 const emit=(k,v)=>{for(const f of h[k]||[])f(v)};pc.addEventListener('connectionstatechange',()=>{if(pc.connectionState==='failed')c.close()});return c}

/* fixed(서버 방의 코드)를 주면 방을 새로 만들지 않고, 서버에 못 닿는 친구를 서버 방으로 이어 주는 다리만 놓는다 */
function hostDirect(cb,first,fixed){
 let peer=null,room=null,me=null,dead=false,code='',unbox=null,again=0,boxUp=false,peerDown=false,giveUp=0;
 const make=()=>{if(dead||room)return;clearTimeout(giveUp);if(fixed){room=pipe(fixed);return}room=SullaeRoom(code,every);
  me=room.join({send:s=>queueMicrotask(()=>{if(!dead)cb.message(JSON.parse(s))}),close(){},busy:()=>dead},true);me.message(JSON.stringify(first))};
 const accept=conn=>{let seat=null,seen=Date.now(),t=0;
  conn.on('open',()=>{if(!room||dead)return conn.close();seat=room.join(wrap(conn),false);t=setInterval(()=>{if(Date.now()-seen>12000)conn.close()},3000)});
  conn.on('data',d=>{seen=Date.now();if(seat)seat.message(d)});
  const end=()=>{clearInterval(t);if(seat)seat.closed();seat=null};conn.on('close',end);conn.on('error',()=>{})};
 // ① 안 되면 같은 코드로 계속 다시 붙어 본다. 방이 열리기 전에 코드가 겹치면 새 코드로
 const viaPeer=()=>{if(dead)return;const p=peer=new Peer(ID(code),{config:ICE});let up=false,done=false;
  const fail=taken=>{if(done||up||dead||p!==peer)return;done=true;clearTimeout(slow);p.destroy();if(taken&&!room&&!fixed)return start();
   peerDown=true;if(boxUp)make();again=setTimeout(viaPeer,room?15000:1500)};
  const slow=setTimeout(fail,10000);
  p.on('open',()=>{if(dead||p!==peer||done)return;up=true;clearTimeout(slow);make()});
  p.on('connection',accept);
  // 안내소와 끊겨도 경기는 계속된다. 새 친구가 들어올 수 있게 다시 붙는다
  p.on('disconnected',()=>{if(!dead&&up&&p===peer)setTimeout(()=>{if(!dead&&!p.destroyed&&p.disconnected)p.reconnect()},2000)});
  p.on('error',e=>{if(!up)fail(e.type==='unavailable-id');else if(!dead&&!p.destroyed&&p.disconnected)setTimeout(()=>{if(!dead&&!p.destroyed&&p.disconnected)p.reconnect()},4000)})};
 // ② 손님의 인사(g,k) → 잠근 offer → 손님의 잠근 answer
 const viaBox=()=>{const wait=new Map();boxUp=false;unbox=listen(code,async m=>{try{
   if(typeof m.g!=='string'||!room)return;
   if(m.k&&!wait.has(m.g)){if(wait.size>=6)return;const w={};wait.set(m.g,w);const pc=new RTCPeerConnection(ICE),c=channel(pc);accept(c);
    const t=setTimeout(()=>{if(!c.open)c.close()},25000);c.on('open',()=>{clearTimeout(t);wait.delete(m.g)});c.on('close',()=>{clearTimeout(t);wait.delete(m.g)});
    try{c.use(pc.createDataChannel('g',{ordered:true}));const k=await newKeys();w.key=await shared(k.priv,m.k);w.pc=pc;await pc.setLocalDescription(await pc.createOffer());
     await post(code,{to:m.g,k:k.pub,...await lock(w.key,JSON.stringify(await gathered(pc)))})}catch(e){c.close()}}
   else if(m.c){const w=wait.get(m.g);if(w&&w.key&&!w.ans){w.ans=true;await w.pc.setRemoteDescription(JSON.parse(await unlock(w.key,m)))}}}catch(e){}},
  ()=>{boxUp=true;if(peerDown)make()},()=>{boxUp=false})};
 const start=()=>{if(dead)return;clearTimeout(again);if(unbox)unbox();code=fixed||String(8000+crypto.getRandomValues(new Uint32Array(1))[0]%2000);viaBox();viaPeer();
  setTimeout(()=>{peerDown=true;if(boxUp)make()},4000)};
 const bye=()=>{if(room)room.close()};
 const shut=()=>{dead=true;clearTimeout(again);clearTimeout(giveUp);if(unbox)unbox();removeEventListener('pagehide',bye)};
 giveUp=setTimeout(()=>{if(dead||room||fixed)return;shut();if(peer)peer.destroy();cb.fail(BLOCKED)},25000);
 addEventListener('pagehide',bye);if(!fixed)cb.status('방을 만드는 중…');start();
 return{send(o){if(me)me.message(JSON.stringify(o))},close(){if(dead)return;bye();shut();const p=peer;setTimeout(()=>p&&p.destroy(),300)}}}

function guestDirect(code,cb,hello){
 let run=null,conn=null,dead=false,joined=false,since=Date.now(),seen=0,watch=0,again=0,found=false,reached=false;
 const drop=()=>{clearInterval(watch);const r=run;run=conn=null;if(r)for(const f of r.off)try{f()}catch(e){}};
 const stop=m=>{if(dead)return;dead=true;clearTimeout(again);drop();cb.fail(m)};
 function retry(){if(dead||!run)return;const none=run.none;drop();if(joined){joined=false;since=Date.now()}
  if(hello().token){cb.lost();if(Date.now()-since>40000)return stop('연결이 끊겼어요.')}
  else if(none)return stop('그 코드의 방이 없어요. 숫자를 다시 확인해 주세요. 방장 화면이 켜져 있어야 해요.');
  else if(Date.now()-since>30000)return stop(found?'친구의 방은 찾았는데 두 컴퓨터가 직접 이어지지 않아요. 둘 중 한쪽 인터넷이 막고 있어요. 한 명이 휴대폰 핫스팟으로 바꾸거나 둘이 같은 와이파이를 써 보세요.':reached?'친구의 방에 닿지 못했어요. 방장에게 새로고침하고 방을 다시 만들어 달라고 해 주세요.':BLOCKED);
  again=setTimeout(open,1200)}
 function open(){if(dead)return;const r=run={off:[],a:'',b:'',none:false},live=()=>r===run&&!conn;let boxOn=false;
  // 두 길이 다 안 되면 다음 시도로. 두 길 모두 "그런 방 없음" 이면 코드가 틀린 것
  const lose=(way,why)=>{if(!live()||r[way])return;r[way]=why;if(way==='a')viaBox();if(r.a&&r.b){r.none=!found&&r.a!=='ice'&&r.b!=='ice'&&(r.a==='none'||r.b==='none');retry()}};
  const win=c=>{if(!live())return c.close();conn=c;joined=true;seen=Date.now();c.send(JSON.stringify(hello()));
   watch=setInterval(()=>{if(Date.now()-seen>9000)return retry();api.send({t:'ping',n:performance.now()})},2000)};
  const wire=(c,way)=>{c.on('open',()=>win(c));
   c.on('data',s=>{if(c!==conn||typeof s!=='string')return;seen=Date.now();const d=JSON.parse(s);if(d.t==='bye')return stop('방장이 나가서 방이 닫혔어요.');cb.message(d)});
   const end=()=>{if(c===conn)retry();else lose(way,'ice')};c.on('close',end);c.on('error',end)};
  function viaPeer(){const p=new Peer('sullae-run-g-'+crypto.randomUUID(),{config:ICE}); // 이름표를 직접 정하면 안내소에 묻는 요청이 하나 준다
   r.off.push(()=>p.destroy());let up=false;
   const t=setTimeout(()=>{if(live()&&up)found=true;lose('a',up?'ice':'down')},12000);r.off.push(()=>clearTimeout(t));
   p.on('open',()=>{if(!live()||up)return;up=reached=true;wire(p.connect(ID(code),OPT),'a')});
   p.on('error',e=>lose('a',e.type==='peer-unavailable'?'none':up?'ice':'down'))}
  async function viaBox(){if(boxOn||!live())return;boxOn=true;const g=b64(crypto.getRandomValues(new Uint8Array(9)));let key=null,up=false,sent=false;
   const t=setTimeout(()=>{if(!key)lose('b',up?'none':'down')},7000),t2=setTimeout(()=>lose('b','ice'),24000);r.off.push(()=>{clearTimeout(t);clearTimeout(t2)});
   try{const k=await newKeys();if(!live())return;
    r.off.push(listen(code,async m=>{try{if(m.to!==g||key||!live())return;key=await shared(k.priv,m.k);const offer=JSON.parse(await unlock(key,m));if(!live())return;found=true;
      const pc=new RTCPeerConnection(ICE),c=channel(pc);r.off.push(()=>c.close());wire(c,'b');pc.ondatachannel=e=>c.use(e.channel);
      await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());await post(code,{g,...await lock(key,JSON.stringify(await gathered(pc)))})}catch(e){lose('b','ice')}},
     ()=>{up=reached=true;if(!sent){sent=true;post(code,{g,k:k.pub}).catch(()=>lose('b','down'))}}))}catch(e){lose('b','down')}}
  viaPeer();const t=setTimeout(viaBox,3000);r.off.push(()=>clearTimeout(t))}
 const api={send(o){if(conn&&conn.open)try{conn.send(JSON.stringify(o))}catch(e){}},close(){if(dead)return;dead=true;clearTimeout(again);clearInterval(watch);const r=run;setTimeout(()=>{if(r)for(const f of r.off)try{f()}catch(e){}},300)}};
 cb.status('친구의 방을 찾는 중…');open();return api}

/* ---- 서버 길 ---- */
const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const RELAY=local?'ws://localhost:8787':'wss://'+(location.hostname.endsWith('.onrender.com')?location.host:'sullae-run-server.onrender.com'),HEALTH=RELAY.replace(/^ws/,'http')+'/healthz';
/* 다리: 직접 붙은 친구의 말을 서버로, 서버의 말을 친구에게 그대로 나른다 */
function pipe(code){const all=new Set();return{join(conn){const w=new WebSocket(RELAY),q=[];let inside=false;all.add(w);
  const t=setTimeout(()=>{if(w.readyState===0)w.close()},12000);
  w.onopen=()=>{clearTimeout(t);for(const s of q.splice(0))w.send(s)};w.onmessage=e=>conn.send(e.data);w.onclose=()=>{clearTimeout(t);all.delete(w);conn.close()};
  return{message(s){if(typeof s!=='string'||s.length>2000)return;
    if(!inside){let d;try{d=JSON.parse(s)}catch(e){return}if(!d||d.t!=='join')return;inside=true;s=JSON.stringify({...d,code})}
    if(w.readyState===1)w.send(s);else if(w.readyState===0&&q.length<20)q.push(s)},closed(){w.close()}}},
 close(){for(const w of all)w.close()}}}
const relayed=code=>+code<8000,sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* 무료 서버는 안 쓰면 잠든다. 화면을 열 때 미리 깨우고, 다 깨면 true, 아예 못 닿으면 false
   깨는 중인 서버는 대답을 붙들고 있고, 막힌 곳은 바로 실패하거나 안내 화면을 돌려준다 → 빠른 실패가 거듭되면 막힌 것으로 본다 */
let waking=null;
function wake(){if(waking)return waking;const p=waking=(async()=>{const t0=Date.now();let miss=0;
  while(Date.now()-t0<90000&&miss<10){const stop=AbortSignal.timeout(75000);
   try{if((await fetch(HEALTH,{cache:'no-store',signal:stop})).ok)return true}catch(e){}
   const t1=Date.now();try{await fetch(HEALTH,{mode:'no-cors',cache:'no-store',signal:AbortSignal.timeout(15000)});if(Date.now()-t1<3000)miss++}catch(e){miss+=4}
   await sleep(1500)}return false})();p.then(ok=>setTimeout(()=>{if(waking===p)waking=null},ok?60000:10000));return p}

function viaServer(code,cb,hello,down){
 let bridge=null,ws=null,dead=false,joined=false,token=null,since=Date.now(),seen=0,watch=0,again=0;
 const drop=()=>{clearInterval(watch);const w=ws;ws=null;if(w){w.onopen=w.onmessage=w.onclose=null;w.close()}};
 const end=f=>{if(dead)return;dead=true;clearTimeout(again);clearTimeout(slow);drop();if(bridge)bridge.close();f()};
 const retry=()=>{if(dead)return;drop();if(joined){joined=false;since=Date.now()}if(token)cb.lost();
  if(Date.now()-since>(token?60000:20000))return end(()=>token?cb.fail('서버와 연결이 끊겼어요. 인터넷을 확인하고 다시 들어와 주세요.'):down());again=setTimeout(open,1000)};
 function open(){if(dead)return;const w=ws=new WebSocket(RELAY),t=setTimeout(()=>{if(w===ws&&w.readyState===0)retry()},12000);
  w.onopen=()=>{clearTimeout(t);seen=Date.now();const h=hello();w.send(JSON.stringify({...h,t:code?'join':'create',code:code||undefined,token:token||h.token||undefined}));
   watch=setInterval(()=>{if(Date.now()-seen>9000)return retry();api.send({t:'ping',n:performance.now()})},2000)};
  w.onmessage=e=>{seen=Date.now();const d=JSON.parse(e.data);
   if(d.t==='bye')return end(()=>cb.fail('서버가 새로 시작해서 방이 닫혔어요. 방을 다시 만들어 주세요.'));
   if(d.t==='err'&&!joined)return end(()=>cb.fail(token?'방이 닫혔어요. 방을 다시 만들어 주세요.':d.m));
   if(d.t==='room'){joined=true;code=d.code;token=d.token;const boss=d.host===d.you;
    if(boss&&!bridge)bridge=hostDirect(null,null,code);else if(!boss&&bridge){bridge.close();bridge=null}}cb.message(d)};
  w.onclose=()=>{clearTimeout(t);retry()}}
 const slow=setTimeout(()=>{if(!dead&&!ws)cb.status('서버를 깨우는 중이에요. 처음에는 1분쯤 걸릴 수 있어요…')},2500);
 const api={send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))},close(){end(()=>{})}};
 cb.status(code?'친구의 방을 찾는 중…':'방을 만드는 중…');
 // 코드가 있으면 서버는 이미 깨어 있을 때이므로 오래 기다리지 않고 직접 잇는 길로 넘어간다
 (code&&!hello().token?Promise.race([wake(),sleep(9000)]):wake()).then(ok=>{clearTimeout(slow);if(dead)return;if(!ok)return end(down);since=Date.now();open()});return api}

/* 서버가 안 되면 직접 잇는 방으로 넘어간다. 손님은 방장의 다리(pipe)를 거쳐 서버 방에 들어간다 */
function host(cb,first){let cur=null;cur=viaServer(null,cb,()=>first,()=>{cur=hostDirect(cb,first)});return{send:o=>cur.send(o),close:()=>cur.close()}}
function guest(code,cb,hello){if(!relayed(code))return guestDirect(code,cb,hello);let cur=null;cur=viaServer(code,cb,hello,()=>{cur=guestDirect(code,cb,hello)});return{send:o=>cur.send(o),close:()=>cur.close()}}
return{host,guest,wake,relayed}})();
