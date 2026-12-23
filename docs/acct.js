/* PLAYVERSE 통합 계정: 첫 화면에 로그인 단추를 띄우고 이름을 계정에 저장한다. 영어판에는 들어가지 않는다 */
{
const N='sullae-name',box=document.getElementById('name'),get=()=>{try{return JSON.parse(localStorage.getItem(N))||''}catch(e){return''}},put=v=>{box.value=v;try{localStorage.setItem(N,JSON.stringify(v))}catch(e){}};
const s=document.createElement('script');s.src=(/^(jaycestart\.github\.io|localhost|127\.0\.0\.1)$/.test(location.hostname)?'':'https://jaycestart.github.io')+'/playverse/account.js?v=1';s.onload=()=>{
 PV.pillWhen(()=>!document.getElementById('home').hidden);
 const fill=()=>{if(PV.user&&!box.value.trim())put(PV.user.id.slice(0,8))};
 const S=PV.sync('sullae',{name:'술래 런',soft:true,get:()=>({name:get()}),set:d=>{put(String(d.name||'').slice(0,8));fill()},reset:()=>put('')});
 PV.on(fill);box.addEventListener('change',()=>S.touch())};
document.head.append(s);
}
