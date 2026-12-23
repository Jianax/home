import {$,S,sheet,esc,dialog,icon,tip,closeSheet} from './ui.js';
export const endpoint='/api/portal/';
let live=null;
export async function request(path,value,options={}){
  const r=await fetch(endpoint+path,{credentials:'same-origin',cache:'no-store',
    ...(value===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value)}),...options});
  const data=await r.json();
  if(!r.ok){
    if(S.user&&r.status===401&&path!=='login')expire();
    throw Object.assign(new Error(data.error||'请重试'),{status:r.status,data});
  }
  return data;
}
export const opt=(key,title,selected=false)=>'<option value="'+esc(key)+'"'+(selected?' selected':'')+'>'+esc(title)+'</option>';
export const action=(key,text,primary=false)=>'<button type="button" data-task="'+key+'" class="'+(primary?'primary':'text-link')+'">'+text+'</button>';
export const time=t=>t?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(t):'—';
export function amount(n){
  const i=n<1024?0:n<1024**2?1:n<1024**3?2:3;
  return Number((n/1024**i).toFixed(2))+' '+['B','KiB','MiB','GiB'][i];
}
export const alertBox='<div class="form-error" role="alert" hidden></div>';
export const safe=(fn)=>async e=>{
  e?.preventDefault();
  const el=e?.submitter||e?.currentTarget;
  if(el?.disabled)return;
  if(el)el.disabled=true;
  const scope=sheet.open?sheet:document.querySelector('main');
  const message=el?.closest('form')?.querySelector('.form-error')||scope?.querySelector('.form-error');
  if(message)message.hidden=true;
  try{return await fn(e)}
  catch(error){
    const s=error?.status?error.message:'连接中断，请保留输入后重试。';
    if(message?.isConnected){message.textContent=s;message.hidden=false;message.scrollIntoView({block:'nearest'})}
    else tip(s);
  }finally{if(el?.isConnected)el.disabled=false}
};
export function bind(task,fn,scope=document){
  const node=scope.querySelector('[data-task="'+task+'"]');
  if(node)node.onclick=safe(fn);
}
export function form(title,fields,submit,additional='',wide=false){
  dialog(title,'<form class="portal-form" id="secure-form">'+fields+alertBox+'<div class="form-actions">'+
   '<button class="primary" type="submit">'+submit+'</button>'+additional+'</div></form>',wide);
  return $('#secure-form');
}
export function expire(){
  document.dispatchEvent(new Event('portal-private-close'));
  S.user=null;S.items=Object.create(null);S.order=[];
  closeSheet();sheet.replaceChildren();
  $('#mast').replaceChildren();$('#main').replaceChildren();
  location.reload();
}
export async function verify(){
  if(!S.connected||live||!navigator.onLine)return;
  try{
    live=request('session');
    const {viewer}=await live;
    if((viewer?.id||null)!==(S.user?.id||null)||viewer?.changeRequired!==S.user?.changeRequired)expire();
    else if(viewer&&viewer.revision!==S.user?.revision){
      if(!document.body.classList.contains('view-admin'))expire();
    }
  }catch{}finally{live=null}
}
export function monitor(){
  if(!S.connected)return;
  window.addEventListener('focus',verify);
  window.addEventListener('online',verify);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify()});
  const timer=setInterval(()=>{if(!document.hidden&&S.user)verify()},30000);
  if(S.user?.expires)setTimeout(()=>{if(S.user&&S.user.expires<=Date.now())expire()},Math.max(0,S.user.expires-Date.now())+200);
  window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}
