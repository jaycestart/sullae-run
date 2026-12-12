/* 봇끼리 경기를 돌려 술래가 얼마나 자주 바뀌는지, 봇이 멈춰 서지 않는지 잰다. */
const C=require('../public/core.js');C.loadNav(require('../public/nav.js'));
for(const mapI of[0,1,2])for(const n of[2,4])for(const lv of[0,1,2]){let tags=0,rounds=0,still=0,tot=0,cells=new Set(),ice=0,t0=Date.now(),maxStill=0;
 for(let g=0;g<4;g++){const w=C.newWorld(Array.from({length:n},()=>({name:'',human:false})),mapI,lv);const st=w.players.map(()=>0),last=w.players.map(()=>[0,0]);
  while(w.mode!=='over'){const m=w.mode;C.step(w,()=>[]);if(w.mode==='end'&&m==='play')rounds++;
   for(const e of w.ev)if(e[0]==='tag')tags++;w.ev.length=0;
   if(w.mode==='play')w.players.forEach((p,i)=>{if(!isFinite(p.x+p.y)||p.y>1200)throw Error('위치 이상');cells.add(Math.floor(p.x/40)+','+Math.floor(p.y/40));tot++;
    if(w.it===i&&p.stun<=0){if(Math.hypot(p.x-last[i][0],p.y-last[i][1])<30){st[i]++;maxStill=Math.max(maxStill,st[i])}else{st[i]=0;last[i]=[p.x,p.y]}}else st[i]=0})}}
 console.log(C.MAPS[mapI].name,n+'명','실력'+lv,'판당 술래 바뀜',(tags/rounds).toFixed(1),'| 술래 최장 정지',(maxStill/60).toFixed(1)+'초','| 다닌 칸',cells.size,'|',((Date.now()-t0)/tot*1000).toFixed(1)+'us/걸음')}
