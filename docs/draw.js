/* 그리기와 소리. 게임 상태는 읽기만 한다. */
const Draw=(()=>{
const C=SullaeCore,{T,PW,PH,MAPS}=C,W=960,H=540;
const cv=document.getElementById('cv'),c=cv.getContext('2d');
const THEME=[
 {sky:['#ffcf8a','#ff8a5c','#e0567a'],far:'#c9506f',near:'#943762',wall:'#5a2c54',brick:'#6b3763',top:'#ffd27a',plat:'#8a4a2e'},
 {sky:['#24345e','#18213f','#0f1429'],far:'#1d2b50',near:'#141d3a',wall:'#33436f',brick:'#3d4f80',top:'#7fd4ff',plat:'#5a6ca0'},
 {sky:['#c9f2e2','#86d7b6','#4fae8a'],far:'#62b392',near:'#398a6b',wall:'#5b3a29',brick:'#6b4733',top:'#a5ea68',plat:'#8a5a3a'}];
const ITEM={shoe:['#ffe14d','신발'],spring:['#7cf0ff','스프링'],ice:['#d6f3ff','얼음']};
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let time=0,parts=[],pops=[],shake=0,cam=null,camMap='',lastBeep=0;
const fx=new WeakMap();
const rr=(x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};

/* 소리 */
let ac=null;
function wake(){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch(e){}}
function beep(f,d=.1,type='square',v=.06,slide=0,vol=1){if(!ac||vol<=.02)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(40,f+slide),t+d);g.gain.setValueAtTime(v*vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02)}

/* 미니맵이자 맵 미리보기 */
const minis=MAPS.map(m=>{const s=document.createElement('canvas'),k=5;s.width=m.w*k;s.height=m.h*k;const g=s.getContext('2d'),t=THEME[m.theme],gr=g.createLinearGradient(0,0,0,s.height);t.sky.forEach((q,i)=>gr.addColorStop(i/2,q));g.fillStyle=gr;g.fillRect(0,0,s.width,s.height);
 g.fillStyle=t.plat;for(const[x,y,w]of m.plat)g.fillRect(x*k,y*k,w*k,2);g.fillStyle=t.wall;for(const[x,y,w,h]of m.solid)g.fillRect(x*k,y*k,w*k,h*k);
 g.fillStyle='#ffd84a';for(const[x,y]of m.pad)g.fillRect(x*k,y*k+3,k,2);return s});

function burst(x,y,col,n,s=1){for(let i=0;i<n;i++){const a=rnd(0,6.28),v=rnd(80,380)*s;parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80,g:700,life:rnd(.4,.9),c:col,r:rnd(2,5)})}}
/* 사건 하나를 소리와 조각으로. ev=[종류,누구,x,y,덤] */
function event(ev,mute){const[k,i,x,y,x2]=ev,d=cam?Math.hypot(x-cam.x-W/2,y-cam.y-H/2):0,v=mute?0:clamp(1.25-d/900,.12,1);
 if(k==='jump')beep(520,.08,'square',.03,300,v);
 else if(k==='land'){for(let n=0;n<5;n++)parts.push({x:x+rnd(-10,10),y:y+PH/2,vx:rnd(-60,60),vy:rnd(-50,-10),g:100,life:.3,c:'#ffffff88',r:rnd(2,4)})}
 else if(k==='bounce'){beep(180,.12,'triangle',.12,160,v);burst(x,y,'#ffffffcc',7,.5)}
 else if(k==='pad'){beep(300,.2,'triangle',.08,600,v);burst(x,y+PH/2,'#ffd84a',10,.7)}
 else if(k==='item'){beep(990,.12,'triangle',.08,400,v);burst(x,y,ITEM[x2][0],16);pops.push({i,t:ITEM[x2][1]+'!',life:1})}
 else if(k==='tag'){beep(220,.18,'sawtooth',.07,-120,v);burst(x,y,'#ff5a3c',24);if(d<600)shake=8}
 else if(k==='boom'){beep(90,.6,'sawtooth',.1,-45,mute?0:1);burst(x,y,'#ffcc33',60);burst(x,y,'#ff4d3d',40);shake=14}}

function bg(t,m){
 const g=c.createLinearGradient(0,0,0,H);t.sky.forEach((q,i)=>g.addColorStop(i/2,q));c.fillStyle=g;c.fillRect(0,0,W,H);
 if(m.theme===1){c.fillStyle='#fff';for(let i=0;i<50;i++){c.globalAlpha=.3+.5*Math.abs(Math.sin(time*1.5+i));c.fillRect((i*137.5)%W,(i*71.3)%300,2,2)}c.globalAlpha=1;c.fillStyle='#f6f0c8';c.beginPath();c.arc(760-cam.x*.04,110,34,0,7);c.fill()}
 else{c.fillStyle=m.theme?'#ffffffaa':'#fff2b0';c.beginPath();c.arc(560-cam.x*.04,m.theme?90:250-cam.y*.05,m.theme?38:90,0,7);c.fill()}
 for(const[col,amp,base,f,px]of[[t.far,60,370,.011,.18],[t.near,40,440,.017,.35]]){c.fillStyle=col;const oy=(m.h*T-H-cam.y)*px*.5,ox=cam.x*px;
  if(m.theme===1){for(let b=Math.floor(ox/70);b<=(ox+W)/70;b++){const h=60+((b*53+base)%6)*28;c.fillRect(b*70-ox,base-h+oy+60,62,H+h);
    c.fillStyle='#ffd86b55';for(let k=0;k<6;k++)if((b*7+k*5+base)%3===0)c.fillRect(b*70-ox+12+(k%3)*16,base-h+oy+74+(k>>1)*20,7,9);c.fillStyle=col}}
  else{c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=16)c.lineTo(x,base+oy-Math.abs(Math.sin((x+ox)*f*.6+base))*amp-Math.sin((x+ox)*f*1.3)*amp*.4);c.lineTo(W,H);c.fill()}}}

function scene(m,mi,t){
 const x0=cam.x-60,x1=cam.x+W+60,y0=cam.y-60,y1=cam.y+H+60;
 for(const[x,y,w,h]of m.solid){const X=x*T,Y=y*T,w2=w*T,h2=h*T;if(X>x1||Y>y1||X+w2<x0||Y+h2<y0)continue;
  c.fillStyle=t.wall;c.fillRect(X,Y,w2,h2);c.fillStyle=t.brick;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const bx=X+i*T,by=Y+j*T;if(bx>x1||bx+T<x0||by>y1||by+T<y0)continue;const o=(i+j)%2;c.fillRect(bx+2,by+3,o?23:34,15);c.fillRect(bx+(o?28:2),by+21,o?10:20,15)}
  c.fillStyle=t.top;for(let i=0;i<w;i++)if(C.tile(mi,x+i,y-1)!==1)c.fillRect(X+i*T,Y,T,5)}
 for(const[x,y,w]of m.plat){const X=x*T,Y=y*T;if(X>x1||Y>y1||X+w*T<x0||Y<y0)continue;let s=-1;
  for(let i=0;i<=w;i++){const ok=i<w&&C.tile(mi,x+i,y)===2;if(ok&&s<0)s=i;if(!ok&&s>=0){const a=X+s*T,b=(i-s)*T;c.fillStyle='#0003';rr(a+3,Y+5,b-2,12,6);c.fill();c.fillStyle=t.plat;rr(a+1,Y,b-2,12,6);c.fill();c.fillStyle=t.top;rr(a+1,Y,b-2,4,[6,6,1,1]);c.fill();s=-1}}}
 for(const[x,y]of m.pad){const X=x*T,Y=(y+1)*T,a=(time*40)%16;c.fillStyle='#b8860b';c.fillRect(X+6,Y-5,T-12,5);c.fillStyle='#ffd84a';rr(X,Y-10,T,7,3);c.fill();c.fillStyle='#ffffffbb';c.beginPath();c.moveTo(X+12,Y-16-a);c.lineTo(X+20,Y-24-a);c.lineTo(X+28,Y-16-a);c.lineTo(X+20,Y-20-a);c.fill()}}

function item(q){const y=q.y+Math.sin(time*4+q.x)*4,x=q.x,[col]=ITEM[q.k];c.fillStyle=col+'44';c.beginPath();c.arc(x,y,17+Math.sin(time*6)*2,0,7);c.fill();c.fillStyle=col;c.strokeStyle='#0008';c.lineWidth=2;
 if(q.k==='shoe'){rr(x-10,y-7,11,12,3);c.fill();c.stroke();rr(x-10,y+1,20,7,3);c.fill();c.stroke()}
 else if(q.k==='spring'){c.beginPath();for(let i=0;i<4;i++){c.moveTo(x-8,y-6+i*4);c.lineTo(x+8,y-4+i*4)}c.strokeStyle=col;c.lineWidth=3;c.stroke();c.fillStyle='#fff';c.fillRect(x-10,y-11,20,4)}
 else{c.beginPath();c.moveTo(x,y-11);c.lineTo(x+9,y);c.lineTo(x,y+11);c.lineTo(x-9,y);c.closePath();c.fill();c.stroke()}}
function flame(x,y,s=1){const f=Math.sin(time*20)*2;c.save();c.translate(x,y);c.scale(s,s);c.fillStyle='#ff4d3d';c.beginPath();c.moveTo(-9,8);c.quadraticCurveTo(-10,-4,-2,-12+f);c.quadraticCurveTo(2,-4,4,-8-f);c.quadraticCurveTo(11,0,9,8);c.closePath();c.fill();c.fillStyle='#ffd84a';c.beginPath();c.ellipse(0,4,4,5,0,0,7);c.fill();c.restore()}

function player(p,isIt,isMe,dt){
 const key=p.key||p;let f=fx.get(key);if(!f){f={sq:0,g:true};fx.set(key,f)}
 if(p.ground&&!f.g)f.sq=.22;if(!p.ground&&f.g)f.sq=-.18;f.g=p.ground;f.sq*=Math.exp(-dt*12);
 const x=p.x+PW/2,b=p.y+PH,w=PW*(1+f.sq),h=PH*(1-f.sq),ice=p.frozen>0,dizzy=p.stun>0&&!ice;
 if(isIt){c.fillStyle=`rgba(255,77,61,${.3+.15*Math.sin(time*10)})`;c.beginPath();c.arc(x,b-h/2,27,0,7);c.fill()}
 if(p.immune>0&&Math.floor(time*16)%2)c.globalAlpha=.5;
 c.fillStyle=ice?'#cfefff':p.col;rr(x-w/2,b-h,w,h,10);c.fill();c.strokeStyle='#0005';c.lineWidth=1.5;c.stroke();
 c.fillStyle='#ffffff45';rr(x-w/2+4,b-h+3,w-12,6,3);c.fill();
 const ex=x+p.face*4,ey=b-h*.6;
 if(dizzy){c.strokeStyle='#222';c.lineWidth=2;for(const s of[-6,6]){c.beginPath();c.moveTo(ex+s-3,ey-3);c.lineTo(ex+s+3,ey+3);c.moveTo(ex+s+3,ey-3);c.lineTo(ex+s-3,ey+3);c.stroke()}}
 else for(const s of[-6,6]){c.fillStyle='#fff';c.beginPath();c.ellipse(ex+s,ey,4,5,0,0,7);c.fill();c.fillStyle='#1b1030';c.beginPath();c.arc(ex+s+p.face*1.5,ey+(p.vy>200?1.5:0),2.2,0,7);c.fill()}
 if(isIt){c.fillStyle='#1b1030';c.fillRect(ex-10,ey-8,7,2);c.fillRect(ex+3,ey-8,7,2)}
 c.globalAlpha=1;
 if(ice){c.strokeStyle='#fffc';c.lineWidth=2;rr(x-w/2-3,b-h-3,w+6,h+6,11);c.stroke()}
 if(dizzy)for(let i=0;i<3;i++){const a=time*6+i*2.1;c.fillStyle='#ffe14d';c.beginPath();c.arc(x+Math.cos(a)*14,b-h-8+Math.sin(a)*4,2.5,0,7);c.fill()}
 if(isIt)flame(x,b-h-14);
 const ny=b-h-(isIt?32:9);c.font='14px Jua, "Malgun Gothic", sans-serif';c.textAlign='center';c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#000a';c.strokeText(p.name,x,ny);c.fillStyle=isMe?'#ffe89a':'#fff';c.fillText(p.name,x,ny);
 if(isMe){const ty=ny-21+Math.sin(time*5)*2;c.fillStyle='#ffe89a';c.beginPath();c.moveTo(x-6,ty);c.lineTo(x+6,ty);c.lineTo(x,ty+7);c.fill()}
 const pop=pops.find(q=>q.i===p.i);if(pop){const py=ny-26+pop.life*8;c.globalAlpha=Math.min(1,pop.life*2);c.font='17px Jua, sans-serif';c.strokeText(pop.t,x,py);c.fillStyle='#fff';c.fillText(pop.t,x,py);c.globalAlpha=1}
 const buff=Math.max(p.shoe,p.spring);if(buff>0){c.fillStyle=p.shoe>p.spring?'#ffe14d':'#7cf0ff';c.fillRect(x-13,b+4,26*Math.min(1,buff/5),3);if(p.shoe>0&&Math.abs(p.vx)>100&&Math.random()<.4)parts.push({x,y:b-4,vx:-p.vx*.1,vy:-20,g:0,life:.3,c:'#ffe14d',r:3})}}

function big(t,y,s,col){c.font=s+'px "Black Han Sans", "Malgun Gothic", sans-serif';c.textAlign='center';c.lineWidth=8;c.lineJoin='round';c.strokeStyle='#1b1030cc';c.strokeText(t,W/2,y);c.fillStyle=col;c.fillText(t,W/2,y)}
function hud(v,m){
 const warn=v.timer<=10&&v.mode==='play';big(Math.max(0,Math.ceil(v.timer)),50,warn?42+Math.sin(time*14)*3:36,warn?'#ff6a5c':'#fff');
 v.players.forEach((p,k)=>{const x=12+(k%2)*134,y=12+(k>>1)*44,it=v.it===p.i;c.fillStyle=it?'#8d1f17cc':'#1b1030aa';rr(x,y,128,39,10);c.fill();if(p.i===v.me){c.strokeStyle='#ffe89a';c.lineWidth=2;c.stroke()}
  c.fillStyle=p.col;rr(x+7,y+9,21,21,7);c.fill();c.textAlign='left';c.fillStyle='#fff';c.font='15px Jua, "Malgun Gothic", sans-serif';c.fillText(p.name,x+35,y+18,86);
  for(let s=0;s<C.WIN;s++){c.fillStyle=s<p.score?'#ffd84a':'#ffffff38';c.beginPath();c.arc(x+40+s*13,y+28,4.5,0,7);c.fill()}if(it)flame(x+110,y+23,.75)});
 const mw=m.w*3,mh=m.h*3,mx=W-mw-12,my=12;c.globalAlpha=.85;c.drawImage(minis[v.mapI],mx,my,mw,mh);c.globalAlpha=1;c.strokeStyle='#1b1030';c.lineWidth=2;c.strokeRect(mx,my,mw,mh);
 c.strokeStyle='#fff9';c.lineWidth=1;c.strokeRect(mx+cam.x/T*3,my+cam.y/T*3,W/T*3,H/T*3);
 for(const p of v.players){const it=p.i===v.it;c.beginPath();c.arc(mx+(p.x+PW/2)/T*3,my+(p.y+PH/2)/T*3,it?4.5+Math.sin(time*9):3.5,0,7);c.fillStyle=it?'#ff3b2b':p.col;c.fill();c.strokeStyle=p.i===v.me?'#fff':'#1b1030';c.lineWidth=1.5;c.stroke()}
 // 화면 밖을 가리키는 화살표: 내가 술래면 가장 가까운 사람, 아니면 술래
 const me=v.players[v.me];
 if(me&&v.mode!=='end'){let t=v.players[v.it];if(v.it===v.me){let bd=1e9;for(const q of v.players)if(q!==me){const d=Math.hypot(q.x-me.x,q.y-me.y);if(d<bd){bd=d;t=q}}}
  const sx=t.x+PW/2-cam.x,sy=t.y+PH/2-cam.y;
  if(sx<0||sy<0||sx>W||sy>H){const a=Math.atan2(sy-H/2,sx-W/2),k=Math.min((W/2-40)/Math.max(1e-6,Math.abs(Math.cos(a))),(H/2-40)/Math.max(1e-6,Math.abs(Math.sin(a)))),x=W/2+Math.cos(a)*k,y=H/2+Math.sin(a)*k;
   c.save();c.translate(x,y);c.fillStyle='#1b1030cc';c.beginPath();c.arc(0,0,21,0,7);c.fill();c.rotate(a);c.fillStyle=v.it===v.me?t.col:'#ff4d3d';c.beginPath();c.moveTo(31,0);c.lineTo(17,-11);c.lineTo(17,11);c.fill();c.restore();
   if(v.it===v.me){c.fillStyle=t.col;rr(x-9,y-9,18,18,6);c.fill()}else flame(x,y+2)}}
 if(v.mode==='count'){big(m.name+' · '+v.round+'판',H/2-110,24,'#fff');big(Math.max(1,Math.ceil(v.count)),H/2,100,'#fff');big(v.it===v.me?'내가 술래! 잡으러 가자':'술래: '+v.players[v.it].name,H/2+58,30,'#ffd27a')}
 else if(v.mode==='play'&&v.timer>C.ROUND-1.2)big('시작!',H/2-60,70,'#ffd84a');
 else if(v.mode==='end'){big(v.players[v.it].name+' 펑!',H/2-60,66,'#ffd84a');big(v.it===v.me?'이번 판은 0점':'1점 얻었어요!',H/2-16,28,'#fff')}}

/* v: {mapI,mode,timer,count,it,round,me,players,items}. me<0 이면 구경 화면 */
function frame(v,dt){
 time+=dt;const r=cv.getBoundingClientRect(),s=Math.min(2,devicePixelRatio||1),cw=Math.max(480,Math.min(2560,Math.round(r.width*s))),ch=Math.round(cw*(r.height/r.width||9/16));
 if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch}
 const z=Math.max(cw/W,ch/H);c.setTransform(z,0,0,z,(cw-W*z)/2,(ch-H*z)/2);
 const m=MAPS[v.mapI],t=THEME[m.theme],f=v.players[v.me<0?v.it:v.me],tx=clamp(f.x+PW/2+f.vx*.22-W/2,0,m.w*T-W),ty=clamp(f.y+PH/2-H*.54,0,m.h*T-H),id=v.mapI+'/'+v.round;
 if(!cam||camMap!==id){cam={x:tx,y:ty};camMap=id;parts=[]}
 else{cam.x+=(tx-cam.x)*(1-Math.exp(-dt*6));cam.y+=(ty-cam.y)*(1-Math.exp(-dt*7))}
 shake=Math.max(0,shake-dt*30);for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=q.g*dt;q.life-=dt}parts=parts.filter(q=>q.life>0);for(const q of pops)q.life-=dt;pops=pops.filter(q=>q.life>0);
 if(v.me>=0){const n=v.mode==='count'?100+Math.ceil(v.count):v.mode==='play'?(v.timer<=10?Math.ceil(v.timer):50):0;if(n!==lastBeep){if(n>100)beep(440,.12);else if(n===50&&lastBeep>=100)beep(880,.25);else if(n>0&&n<=10)beep(1200,.05,'square',.035);lastBeep=n}}
 bg(t,m);c.save();c.translate(-cam.x+rnd(-shake,shake),-cam.y+rnd(-shake,shake));
 scene(m,v.mapI,t);for(const q of v.items)item(q);
 const hot=v.mode==='end'?-1:v.it;for(const p of v.players)if(p.i!==v.me)player(p,p.i===hot,false,dt);if(v.players[v.me])player(v.players[v.me],v.me===hot,true,dt);
 for(const q of parts){c.globalAlpha=Math.min(1,q.life*2);c.fillStyle=q.c;c.beginPath();c.arc(q.x,q.y,q.r,0,7);c.fill()}c.globalAlpha=1;c.restore();
 if(v.me>=0)hud(v,m)}
return{frame,event,beep,wake,minis,reset(){cam=null;parts=[];pops=[]}}
})();
