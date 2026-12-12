/* 봇이 다닐 길을 만든다: 서 있을 수 있는 칸끼리 실제 물리로 뛰어 보고, 매번 성공한 것만 남긴다. */
const C=require('../docs/core.js'),fs=require('fs'),path=require('path');const{T,PW,PH}=C,SP=270;
function attempt(mi,[ax,ay],[bx,by],how,off,vx,sp){
 const p=C.newPlayer(0,'',false);p.x=ax*T+T/2-PW/2+off;p.y=(ay+1)*T-PH;p.vx=vx;p.ground=true;
 for(let s=0;s<110;s++){C.move(p,C.drive(p,bx*T+T/2,(by+1)*T,how,s===0),mi,false,sp);
  if(p.ground&&(s>4||how<2)){const cx=Math.floor(C.ccx(p)/T),cy=Math.floor((C.feet(p)-5)/T);
   if(cy===by&&cx===bx)return(s+1)/60;if(how>=2||cy!==ay)return 0}}
 return 0}
const out=[];
C.MAPS.forEach((m,mi)=>{
 const n=[];for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(C.stand(mi,x,y))n.push([x,y]);
 const pad=new Set(m.pad.map(([x,y])=>x+','+y)),seg=[];let s=-1;n.forEach(([x,y],k)=>{if(!k||n[k-1][1]!==y||n[k-1][0]!==x-1)s++;seg[k]=s});
 for(const q of pad)if(!n.some(v=>v+''===q))console.log('! 공중에 뜬 튕김판',m.name,q);
 for(const q of m.spawn)if(!n.some(v=>v+''===q+'')||pad.has(q+''))console.log('! 잘못된 시작 자리',m.name,q);
 const e=[];
 n.forEach((A,a)=>{const best=new Map();
  n.forEach((B,b)=>{if(a===b)return;const dx=B[0]-A[0],dy=B[1]-A[1],isPad=pad.has(A+'');
   if(!isPad&&dy===0&&Math.abs(dx)===1){e.push([a,b,0,+(T/SP).toFixed(2)]);return}
   if(seg[a]===seg[b]||Math.abs(dx)>(isPad?9:6)||dy<(isPad?-9:-3)||dy>8)return;
   const hows=isPad?[5,6]:[...(dy>0&&Math.abs(dx)<=2?[1]:[]),...(dy>0&&Math.abs(dx)<=2&&C.tile(mi,A[0],A[1]+1)===2?[2]:[]),3,...(dy<0?[4]:[])];
   for(const how of hows){const d=Math.sign(dx);let t=0;
    for(const[o,v,sp]of(how===2?[[0,0,1],[-4,0,1],[4,0,1],[0,0,.84]]:[[0,0,1],[-9,0,1],[9,0,1],[0,d*200,1],[0,0,.84],[0,0,1.1]])){const r=attempt(mi,A,B,how,o,v,sp);if(!r){t=0;break}t=Math.max(t,r)}
    if(t){const key=seg[b],old=best.get(key)||[];old.push([a,b,how,+(t+.05).toFixed(2)]);best.set(key,old)}}});
  for(const l of best.values()){l.sort((p,q)=>p[3]-q[3]);e.push(...l.slice(0,2))}});
 out.push({n,e});
 // 모든 칸이 서로 오갈 수 있나
 const go=(f,i,j)=>{const seen=new Set([f]),st=[f];while(st.length){const a=st.pop();for(const q of e)if(q[i]===a&&!seen.has(q[j])){seen.add(q[j]);st.push(q[j])}}return seen};
 const s0=n.findIndex(v=>v+''===m.spawn[0]+''),f=go(s0,0,1),r=go(s0,1,0),bad={};
 n.forEach((v,k)=>{if(!f.has(k)||!r.has(k))(bad[v[1]+(f.has(k)?' 갇힘':' 못감')]??=[]).push(v[0])});
 // 튕김판을 안 써도 모든 칸에 갈 수 있나
 const walk=new Set([s0]),st=[s0];while(st.length){const a=st.pop();for(const q of e)if(q[0]===a&&q[2]<5&&!walk.has(q[1])){walk.add(q[1]);st.push(q[1])}}
 const lost=n.filter((v,k)=>!walk.has(k)&&!pad.has(v+''));console.log(m.name,'튕김판 없이 못 가는 칸',lost.length,lost.slice(0,8).join(' / '));
 console.log(m.name,'칸',n.length,'길',e.length,'문제',JSON.stringify(bad));
 if(process.argv[2]){const g=[];for(let y=0;y<m.h;y++){let l=String(y).padStart(2)+' ';for(let x=0;x<m.w;x++)l+=pad.has(x+','+y)?'^':m.spawn.some(q=>q[0]===x&&q[1]===y)?'S':' #='[C.tile(mi,x,y)];g.push(l)}console.log(g.join('\n'))}
});
fs.writeFileSync(path.join(__dirname,'../docs/nav.js'),'/* 자동 생성: npm run nav */\n(function(r){const N='+JSON.stringify(out)+';r.SULLAE_NAV=N;if(typeof module!=="undefined")module.exports=N})(typeof window!=="undefined"?window:globalThis);\n');
