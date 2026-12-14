/* 서버(server.js)를 따로 띄워 방 만들기·참가·방장 이어받기·복귀·거절을 시험한다. `npm run servertest` */
const{spawn}=require('child_process'),WebSocket=require('ws'),assert=require('assert'),PORT=8799,O='http://localhost:8765';
const srv=spawn(process.execPath,[__dirname+'/../server.js'],{env:{...process.env,PORT,HOST:'127.0.0.1'},stdio:['ignore','pipe','inherit']});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const until=async(f,what,ms=4000)=>{const t=Date.now();while(Date.now()-t<ms){const v=f();if(v)return v;await sleep(10)}throw Error('안 됨: '+what)};
const open=(origin=O)=>new Promise((r,j)=>{const w=new WebSocket('ws://127.0.0.1:'+PORT,{origin}),c={w,room:null,err:null,n:0,bytes:0,go:null,say:o=>w.send(JSON.stringify(o))};
 w.on('message',m=>{const d=JSON.parse(m);c.bytes+=m.length;if(d.t==='room')c.room=d;if(d.t==='err')c.err=d;if(d.t==='go')c.go=d;if(d.t==='s')c.n++;if(d.t==='bye')c.bye=true});w.on('open',()=>r(c));w.on('error',j);w.on('close',()=>c.closed=true)});
(async()=>{
 await new Promise(r=>srv.stdout.once('data',r));
 assert.equal(await(await fetch(`http://127.0.0.1:${PORT}/healthz`)).text(),'ok');
 await assert.rejects(open('https://evil.example'));console.log('다른 사이트에서 온 연결 거절');
 const a=await open();a.say({t:'create',name:'가',cfg:{map:2,bots:0,level:1}});await until(()=>a.room,'방 만들기');const code=a.room.code;assert(+code>=1000&&+code<8000&&a.room.cfg.map===2);
 const b=await open();b.say({t:'join',code:'0001',name:'나'});await until(()=>b.err&&b.err.gone,'틀린 코드');b.say({t:'join',code,name:'나'});await until(()=>b.room,'참가');
 b.say({t:'cfg',cfg:{map:1}});await sleep(150);assert.equal(a.room.cfg.map,2);console.log('방 만들기·틀린 코드·참가, 손님은 설정 못 바꿈');
 a.say({t:'start'});await until(()=>b.go&&b.n,'시작');b.n=b.bytes=0;await sleep(3000);console.log('초당 화면',b.n/3|0,(b.bytes/3072).toFixed(1)+'KB/s');assert(b.n>80);
 const tok=a.room.token;a.w.terminate();await until(()=>b.room.host===b.room.you,'방장 이어받기');
 const a2=await open();a2.say({t:'join',code,token:tok});await until(()=>a2.go&&a2.n,'복귀');assert.equal(a2.room.host,b.room.you);console.log('방장이 끊겨도 경기 계속 → 친구가 방장 → 원래 자리로 복귀');
 for(const n of['다','라']){const c=await open();c.say({t:'join',code,name:n});await until(()=>c.room,'참가 '+n)}
 const f=await open();f.say({t:'join',code,name:'마'});await until(()=>f.err,'다섯째 거절');console.log(f.err.m);
 const x=await open();for(const j of['{','null','[]','{"t":"i"}','{"t":"create","cfg":7,"name":{}}','{"t":"i","s":1e99,"b":[9]}','{"t":"cfg","cfg":{"map":99}}','{"t":"create"}'])x.w.send(j);await until(()=>x.room,'이상한 입력 뒤에도 방');
 for(let i=0;i<3000&&!x.closed;i++)x.say({t:'ping',n:i});await until(()=>x.closed,'폭탄 차단');console.log('이상한 입력·폭탄에도 서버 정상');
 srv.kill();console.log('모두 통과')})().then(()=>process.exit(0),e=>{console.error(e);srv.kill();process.exit(1)});
