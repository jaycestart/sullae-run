/* 브라우저끼리 직접 잇기(WebRTC). PeerJS 의 공용 안내소는 방 코드로 서로를 찾을 때만 쓰고, 경기 내용은 두 브라우저가 직접 주고받는다.
   host(콜백) / guest(코드, 콜백) 모두 {send(객체), close()} 를 돌려준다.
   콜백: message(객체), status(글), fail(글), lost() — 연결이 끊겨 다시 잇는 중 */
const Link=(()=>{
const ID=code=>'sullae-run-v3-'+code;
/* 화면이 가려져도 느려지지 않는 시계: 일꾼(Worker)이 똑딱인다 */
function every(fn,ms){try{const u=URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`])),w=new Worker(u);w.onmessage=fn;return()=>{w.terminate();URL.revokeObjectURL(u)}}catch(e){const t=setInterval(fn,ms);return()=>clearInterval(t)}}
const wrap=conn=>({send(s){try{conn.send(s)}catch(e){}},close(){conn.close()},busy:()=>!conn.open||!!conn.dataChannel&&conn.dataChannel.bufferedAmount>200000});
const OPT={reliable:true,serialization:'raw'};

function host(cb,first){
 let peer=null,room=null,me=null,dead=false,tries=0;
 const open=()=>{if(dead)return;const code=String(1000+crypto.getRandomValues(new Uint32Array(1))[0]%9000),p=peer=new Peer(ID(code));let up=false;
  const slow=setTimeout(()=>{if(!up)retry()},15000);
  const retry=()=>{clearTimeout(slow);if(dead||p!==peer)return;peer=null;p.destroy();if(++tries>5)return cb.fail('방을 만들지 못했어요. 인터넷을 확인하고 다시 해 주세요.');setTimeout(open,700)};
  p.on('open',()=>{if(dead||p!==peer||up)return;up=true;clearTimeout(slow);room=SullaeRoom(code,every);
   me=room.join({send:s=>queueMicrotask(()=>{if(!dead)cb.message(JSON.parse(s))}),close(){},busy:()=>dead},true);me.message(JSON.stringify(first))});
  p.on('connection',conn=>{let seat=null,seen=Date.now(),t=0;
   conn.on('open',()=>{if(!room||dead)return conn.close();seat=room.join(wrap(conn),false);t=setInterval(()=>{if(Date.now()-seen>12000)conn.close()},3000)});
   conn.on('data',d=>{seen=Date.now();if(seat)seat.message(d)});
   const end=()=>{clearInterval(t);if(seat)seat.closed();seat=null};conn.on('close',end);conn.on('error',()=>{})});
  // 안내소와 끊겨도 경기는 계속된다. 새 친구가 들어올 수 있게 다시 붙는다
  p.on('disconnected',()=>{if(!dead&&up&&p===peer)setTimeout(()=>{if(!dead&&!p.destroyed&&p.disconnected)p.reconnect()},2000)});
  p.on('error',()=>{if(!up)retry();else if(!dead&&!p.destroyed&&p.disconnected)setTimeout(()=>{if(!dead&&!p.destroyed&&p.disconnected)p.reconnect()},4000)})};
 const bye=()=>{if(room)room.close()};addEventListener('pagehide',bye);cb.status('방을 만드는 중…');open();
 return{send(o){if(me)me.message(JSON.stringify(o))},close(){if(dead)return;bye();dead=true;removeEventListener('pagehide',bye);const p=peer;setTimeout(()=>p&&p.destroy(),300)}}}

function guest(code,cb,hello){
 let peer=null,conn=null,dead=false,joined=false,since=Date.now(),seen=0,watch=0,again=0;
 const drop=()=>{clearInterval(watch);const p=peer;peer=conn=null;if(p)p.destroy()};
 const stop=m=>{if(dead)return;dead=true;clearTimeout(again);drop();cb.fail(m)};
 function retry(){if(dead||!peer)return;drop();if(joined){joined=false;since=Date.now()}
  if(hello().token){cb.lost();if(Date.now()-since>40000)return stop('연결이 끊겼어요.')}
  else if(Date.now()-since>40000)return stop('친구와 연결하지 못했어요. 학교나 회사 인터넷은 막혀 있을 수 있어요. 다른 와이파이나 휴대폰 핫스팟으로 해 보세요.');
  again=setTimeout(open,1200)}
 function open(){if(dead)return;const p=peer=new Peer(),slow=setTimeout(()=>{if(p===peer&&!(conn&&conn.open))retry()},15000);
  p.on('open',()=>{if(p!==peer||conn)return;const c=conn=p.connect(ID(code),OPT);
   c.on('open',()=>{if(p!==peer)return;clearTimeout(slow);joined=true;seen=Date.now();c.send(JSON.stringify(hello()));
    watch=setInterval(()=>{if(Date.now()-seen>9000)return retry();api.send({t:'ping',n:performance.now()})},2000)});
   c.on('data',s=>{if(p!==peer||typeof s!=='string')return;seen=Date.now();const d=JSON.parse(s);if(d.t==='bye')return stop('방장이 나가서 방이 닫혔어요.');cb.message(d)});
   c.on('close',()=>{if(p===peer)retry()});c.on('error',()=>{if(p===peer)retry()})});
  p.on('error',e=>{if(p!==peer)return;clearTimeout(slow);
   if(e.type==='peer-unavailable'&&!hello().token)return stop('그 코드의 방이 없어요. 숫자를 다시 확인해 주세요.');if(!(conn&&conn.open))retry()})}
 const api={send(o){if(conn&&conn.open)try{conn.send(JSON.stringify(o))}catch(e){}},close(){if(dead)return;dead=true;clearTimeout(again);const p=peer;clearInterval(watch);setTimeout(()=>p&&p.destroy(),300)}};
 cb.status('친구의 방을 찾는 중…');open();return api}
return{host,guest}})();
