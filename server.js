/* 술래 런 서버 — 방 코드로 사람을 모으고 경기를 직접 돌려 판정한다. 화면 파일도 준다(GitHub Pages 주소와 같은 화면).
   규칙과 방은 브라우저와 같은 파일(docs/room.js, docs/core.js)을 쓴다. 코드 1000~7999 는 서버 방, 8000~9999 는 브라우저끼리 직접 잇는 방. */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{WebSocketServer}=require('ws');
require('./docs/core.js').loadNav(require('./docs/nav.js'));
const createRoom=require('./docs/room.js');
const PORT=+process.env.PORT||8787,MAX_ROOMS=60,MAX_SOCKETS=300;
const OK=/^(https:\/\/jaycestart\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

const DOCS=path.join(__dirname,'docs'),TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8'};
const FILES=new Map(fs.readdirSync(DOCS).filter(f=>TYPES[path.extname(f)]).map(f=>['/'+f,{type:TYPES[path.extname(f)],body:fs.readFileSync(path.join(DOCS,f))}]));FILES.set('/',FILES.get('/index.html'));

const server=http.createServer((q,r)=>{const f=FILES.get(q.url.split('?')[0]);
 if(f&&(q.method==='GET'||q.method==='HEAD')){r.writeHead(200,{'Content-Type':f.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});r.end(q.method==='HEAD'?undefined:f.body);return}
 const ok=q.url.split('?')[0]==='/healthz';
 r.writeHead(ok?200:404,{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','Content-Type':'text/plain'});r.end(ok?'ok':'')});
const wss=new WebSocketServer({server,maxPayload:2048,verifyClient:i=>(OK.test(i.origin||'')||i.origin==='https://'+i.req.headers.host)&&wss.clients.size<MAX_SOCKETS});
const rooms=new Map();
const newCode=()=>{for(let i=0;i<500;i++){const c=String(crypto.randomInt(1000,8000));if(!rooms.has(c))return c}return null};

/* 누가 범인이냥(jaycestart/nyang-suspect) 방 — /nyang 으로 들어오면 그쪽 규칙으로 돌린다. */
const nyang=require('./docs/nyang-game.js'),nyangRooms=new Map();
function nyangSocket(ws){
 let seat=null,fails=0;
 const say=o=>ws.send(JSON.stringify(o));
 const conn={send:s=>{if(ws.readyState===1)ws.send(s)},close:()=>ws.terminate(),busy:()=>ws.readyState!==1||ws.bufferedAmount>200000};
 ws.on('message',raw=>{const s=raw.toString();
  try{if(seat)return seat.message(s);
   let d;try{d=JSON.parse(s)}catch(e){return}if(!d||typeof d!=='object')return;
   let room;
   if(d.t==='create'){let code=null;if(nyangRooms.size<MAX_ROOMS)for(let i=0;i<500&&!code;i++){const c=String(crypto.randomInt(1000,10000));if(!nyangRooms.has(c))code=c}
    if(!code)return say({t:'err',m:'지금은 방이 꽉 찼어요. 잠시 뒤에 다시 해 주세요.'});
    room=nyang.createRoom(code);nyangRooms.set(code,room)}
   else if(d.t==='join'){room=nyangRooms.get(String(d.code));
    if(!room){say({t:'err',m:'그 코드의 방이 없어요. 숫자를 다시 확인해 주세요.'});if(++fails>=5)ws.close();return}}
   else return;
   const t=room.join(conn);t.message(JSON.stringify({t:'join',name:d.name,color:d.color,hat:d.hat,acc:d.acc,v:d.v,re:d.re}));seat=t;
  }catch(e){console.error('nyang',e)}});
 ws.on('close',()=>{if(seat)seat.closed()})}
setInterval(()=>{for(const[c,r]of nyangRooms)if(!r.size()){r.close();nyangRooms.delete(c)}},3000);

wss.on('connection',(ws,req)=>{
 if(req.url==='/nyang'){ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});return nyangSocket(ws)}
 let seat=null,fails=0;ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 const say=o=>ws.send(JSON.stringify(o));
 const conn={send:s=>ws.send(s),close:()=>ws.terminate(),busy:()=>ws.readyState!==1||ws.bufferedAmount>200000};
 ws.on('message',raw=>{const s=raw.toString();if(seat)return seat.message(s);
  let d;try{d=JSON.parse(s)}catch(e){return}if(!d||typeof d!=='object')return;
  if(d.t==='create'){const code=rooms.size<MAX_ROOMS&&newCode();if(!code)return say({t:'err',m:'지금은 방이 꽉 찼어요. 잠시 뒤에 다시 해 주세요.'});
   const room=createRoom(code,undefined,true);rooms.set(code,room);seat=room.join(conn,true);seat.message(JSON.stringify({...d,t:'join',token:undefined}))}
  else if(d.t==='join'){const room=rooms.get(String(d.code));
   if(!room){say({t:'err',gone:true,m:'그 코드의 방이 없어요. 숫자를 다시 확인해 주세요.'});if(++fails>=5)ws.close();return}
   seat=room.join(conn,false);seat.message(s)}});
 ws.on('close',()=>{if(seat)seat.closed()})});

setInterval(()=>{for(const[c,r]of rooms)if(!r.size()){r.close();rooms.delete(c)}},3000);
setInterval(()=>{for(const s of wss.clients){if(!s.alive){s.terminate();continue}s.alive=false;s.ping()}},15000);
process.on('SIGTERM',()=>{for(const r of rooms.values())r.close();setTimeout(()=>process.exit(0),300)});
server.listen(PORT,process.env.HOST||'0.0.0.0',()=>console.log('술래 런 서버 '+PORT));
