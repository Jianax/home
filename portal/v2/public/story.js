import {mountPractice} from './practice.js';
import {$,S,esc,icon,button,renderAction,assetQuery} from './ui.js';
import {visual,wirePlayer} from './media.js';

let sequence=0;
const attempts=new Map();
async function moduleCode(id){
  const step=attempts.get(id)||0;
  // Browsers retain failed dynamic imports for the lifetime of the document.
  try{return await import(moduleBase(id)+'detail.js'+assetQuery+(step?(assetQuery?'&':'?')+'retry='+step:''))}
  catch(error){attempts.set(id,step+1);throw error}
}
export function clearProduct(){
  sequence++;
  S.clearModule();S.clearModule=()=>{};
}
const moduleBase=id=>'/modules/'+encodeURIComponent(id)+'/';
function stylesheet(id){
  const path=moduleBase(id)+'style.css'+assetQuery;
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=path;link.dataset.module=id;
  const ready=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject});
  document.head.append(link);
  return {link,ready};
}
export async function showProduct(id){
  const host=$('#more'),token=++sequence;
  if(!host||!S.items[id])return;
  const css=stylesheet(id);let stop;
  const stillHere=()=>token===sequence&&host.isConnected&&S.current===id;
  S.clearModule=()=>{css.link.remove();stop?.()};
  host.setAttribute('aria-busy','true');host.dataset.module=id;
  host.innerHTML='<div class="chapter-wait" role="status">正在读取介绍…</div>';
  try{
    const [mod,p]=await Promise.all([
      moduleCode(id),
      fetch('/api/portal/modules/'+encodeURIComponent(id),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}),
      css.ready
    ]);
    if(!stillHere()||p.id!==id)return;
    S.items[id].media=p.media;
    const media=p.media||{};
    const planned=p.status==='planned';
    const lead='<section class="product-lead"><div><div class="eyebrow">'+esc(planned?'待上线 · 产品规划':p.kind)+' / '+esc(p.stage)+'</div><h1>'+esc(p.name)+'</h1><p>'+esc(p.summary)+'</p><div class="actionbar">'+renderAction(id)+
      '<button class="text-link" data-do="jump:product-task">'+(planned?'查看规划':'体验示例')+icon('down')+'</button></div></div>'+
      '<div class="visual">'+visual(id,mod.hero)+'</div></section>';
    const picture=media.image?'<figure class="approved-art"><img src="'+esc(media.image)+'" alt="'+esc(media.alt)+'"><figcaption>'+esc(media.alt)+'</figcaption></figure>':'';
    const notes=p.status==='planned'?'规划范围':'使用说明';
    const parts={
      task:'<div id="product-task">'+(planned?mod.body(p):'<div class="eyebrow">虚构示例 · 仅在本页演练</div><div class="practice"></div>')+'</div>',
      note:p.note?.title?'<section class="editorial-note"><h2>'+esc(p.note.title)+'</h2><p>'+esc(p.note.body)+'</p></section>':'',
      instructions:'<section id="usage" class="read-foot"><div><h2>'+notes+'</h2><p>'+esc(p.limit)+'</p>'+renderAction(id)+'</div><div class="io"><div><span>准备</span><b>'+esc(p.input)+'</b></div><div><span>获得</span><b>'+esc(p.output)+'</b></div></div></section>',
      picture:media.video?picture:'',media:''
    };
    const blockOrder=p.blocks||['task','media','picture','instructions'];
    const editing=S.user?.owner?'<button class="text-link" data-do="work:edit-'+id+'">'+icon('adjust')+'编辑本页</button>':'';
    host.innerHTML=lead+blockOrder.map(k=>parts[k]||'').join('')+
      '<footer>'+button('back',icon('left')+(history.state?.source==='catalog'?'回到筛选结果':'返回首页'),'text-link')+editing+button('directory','浏览全部产品'+icon('layers'),'text-link')+'</footer>';
    wirePlayer(host,mod.hero);
    if(planned)stop=mod.mount?.(host,p);
    else{
      const panel=host.querySelector('.practice');
      if(panel)stop=mountPractice(panel,id);
      if(mod.supplement)host.querySelector('#product-task').insertAdjacentHTML('beforeend',mod.supplement(p));
    }
    host.dataset.loaded=id;
    if(S.user&&!S.user.changeRequired&&p.status!=='planned'){
      const observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){
          observer.disconnect();
          fetch('/api/portal/visit',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({module:id})}).catch(()=>{});
        }
      },{rootMargin:'0px 0px -20% 0px'});
      observer.observe(host);
      const previous=stop;stop=()=>{observer.disconnect();previous?.()};
    }
  }catch{
    if(!stillHere())return;
    stop?.();
    host.innerHTML='<section class="module-fallback"><h2>'+esc(S.items[id].name)+'</h2><p>暂时无法读取介绍，仍可选择其他产品。</p>'+renderAction(id)+button('reloadModule','重试','primary')+'</section>';
    host.dataset.loaded='unavailable';
  }finally{if(stillHere())host.setAttribute('aria-busy','false')}
}
