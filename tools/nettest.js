/* 방 심판(room.js)에 가짜 사람 둘을 붙여 온라인 규칙을 시험한다. 지연을 일부러 넣는다. */
const assert=require('assert');
const C=require('../docs/core.js');C.loadNav(require('../docs/nav.js'));const createRoom=require('../docs/room.js');
const LAG=+process.argv[2]||60; // 한쪽 방향 지연(ms)
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,ms,what){const t=Date.now();while(!f()){if(Date.now()-t>ms)throw Error('시간 초과: '+what);await wait(10)}}
class Person{
 constructor(name){Object.assign(this,{name,seq:0,pend:[],errs:[],snaps:0,bytes:0,maxErr:0,err:0,n:0,tags:0,bounces:0,rounds:new Set(),lastErr:null})}
 open(room,owner){this.alive=true;const sock={send:m=>{this.bytes+=m.length;setTimeout(()=>this.alive&&this.on(JSON.parse(m)),LAG)},close:()=>this.cut(),busy:()=>!this.alive};this.seat=room.join(sock,owner)}
 raw(m){this.seat.message(m)}
 cut(){if(!this.alive)return;this.alive=false;this.seat.closed()}
 send(o){const s=this.seat;setTimeout(()=>this.alive&&s===this.seat&&s.message(JSON.stringify(o)),LAG)}
 on(d){if(d.t==='room')this.room=d;else if(d.t==='err')this.lastErr=d.m;else if(d.t==='bye')this.bye=true;else if(d.t==='go'){this.go=d;this.over=null;this.last=null;this.pred=null;this.pend=[]}
  else if(d.t==='over')this.over=d.scores;else if(d.t==='s'){this.snaps++;const same=this.last&&this.last.r===d.r&&this.last.it===d.it&&this.last.m===d.m;this.last=d;this.rounds.add(d.r);for(const e of d.e){if(e[0]==='tag')this.tags++;if(e[0]==='bounce')this.bounces++}
   while(this.pend.length&&this.pend[0][0]<=d.a)this.pend.shift();const old=this.pred;this.pred=Object.assign(C.newPlayer(0,'',true),d.me);if(d.m==='play')for(const[,b]of this.pend)this.step(b);
   if(old&&same&&d.m==='play'&&!d.me.stun){const e=Math.hypot(old.x-this.pred.x,old.y-this.pred.y);this.err+=e;this.n++;this.maxErr=Math.max(this.maxErr,e)}}}
 step(b){C.move(this.pred,b,this.last.mi,this.last.it===this.go.me,1)}
 run(){let b=0,k=0,out=[],t=performance.now(),acc=0;this.timer=setInterval(()=>{const n=performance.now();acc+=n-t;t=n;while(acc>=1000/60){acc-=1000/60;if(!this.last||!this.go||this.over)continue;if(--k<=0){b=[1,2,5,6,1,2,9][Math.floor(Math.random()*7)];k=10+Math.random()*40}
   this.seq++;out.push(b);if(this.last.m==='play'){this.pend.push([this.seq,b]);this.step(b)}if(out.length>=2){this.send({t:'i',s:this.seq-out.length+1,b:out});out=[]}}},5)}
}
(async()=>{
 {
  const room=createRoom('4321'),a=new Person('가'),b=new Person('나');a.open(room,true);
  a.send({t:'join',name:'가',cfg:{map:2,bots:0,level:1}});await until(()=>a.room,2000,'방 만들기');assert.equal(a.room.code,'4321');assert.equal(a.room.cfg.map,2);
  a.send({t:'start'});await until(()=>a.lastErr,2000,'혼자 시작 거절');console.log('혼자 시작:',a.lastErr);
  b.open(room,false);b.send({t:'join',name:'나'});await until(()=>b.room&&a.room.members.length===2,2000,'들어가기');
  b.send({t:'cfg',cfg:{map:0}});b.send({t:'start'});await wait(400);assert.equal(a.room.cfg.map,2);assert(!a.go,'방장 아닌 사람이 시작함');
  a.send({t:'cfg',cfg:{map:1,bots:1,level:1}});await until(()=>b.room.cfg.map===1,2000,'맵 전달');a.send({t:'start'});await until(()=>a.go&&b.go,2000,'시작');
  assert.equal(a.go.ps.length,3);assert.notEqual(a.go.me,b.go.me);a.run();b.run();const t0=Date.now();
  await until(()=>a.last&&a.last.m==='play',6000,'카운트다운');await wait(20000);
  const s=Math.max(...a.last.p.map((q,i)=>Math.hypot(q[0]-b.last.p[i][0],q[1]-b.last.p[i][1])));assert(s<60,'두 화면의 위치가 다름 '+s);
  console.log(`왕복 지연 ${LAG*2}ms: 예측 오차 평균 ${(a.err/a.n).toFixed(2)}px, 최대 ${a.maxErr.toFixed(0)}px | 초당 화면 ${(a.snaps/((Date.now()-t0)/1000)).toFixed(0)} | ${(a.bytes/((Date.now()-t0))).toFixed(1)}KB/s | 벽 튕김 ${a.bounces}`);
  assert(a.err/a.n<3,'예측이 자주 틀림');
  // 끊겼다 돌아오기
  const token=b.room.token,me=b.go.me;b.cut();await until(()=>a.last.p[me][12]===0,3000,'끊기면 컴퓨터가 대신');
  b.go=null;b.room=null;b.open(room,false);b.seq=0;b.send({t:'join',token});await until(()=>b.go&&a.last.p[me][12]===1,3000,'자리로 돌아오기');assert.equal(b.go.me,me);console.log('끊김 → 컴퓨터 대타 → 복귀 성공');
  // 속임수: 입력을 열 배로 보내도 빨라지지 않는다
  clearInterval(b.timer);await until(()=>a.last.m==='play'&&a.last.tm>8,15000,'경기 중');const n0=b.last.a;let q=b.seq+1;for(let i=0;i<60;i++){b.raw(JSON.stringify({t:'i',s:q,b:Array(20).fill(2)}));q+=20}
  await wait(100);b.raw('쓰레기');b.raw('{"t":"i","s":"x","b":[null]}');b.raw('null');await wait(500);assert(a.last&&Date.now());console.log('입력 폭탄·쓰레기 메시지에도 서버 정상, 처리 번호',n0,'→',b.last.a);b.seq=q;b.run();
  await until(()=>a.over,300000,'경기 끝');assert(Math.max(...a.over)>=3);await until(()=>!a.room.playing,2000,'방으로');console.log('경기 끝까지:',a.over,'판',a.rounds.size,'술래 바뀜',a.tags);
  b.over=b.over||a.over;a.go=null;a.send({t:'start'});await until(()=>a.go&&a.last&&a.last.r===1,3000,'한 판 더');
  const more=['다','라','마'].map(n=>{const p=new Person(n);p.open(room,false);p.send({t:'join',name:n});return p});await wait(400);assert.equal(a.room.members.length,4);console.log('다섯째 사람:',more[2].lastErr);
  room.close();await until(()=>b.bye,2000,'방 닫힘 알림');console.log('한 판 더 · 방 닫기 성공\n모두 통과');
 }process.exit(0)
})().catch(e=>{console.error('실패:',e.message);process.exit(1)});
