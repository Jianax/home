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
// One player owns the playhead, captions and pause state for both entry paths.
function detailPlayback(hero,id){
  const video=hero?.querySelector('video');
  const back=document.querySelector('#mast .head-return');
  if(!video||!back||video.error)return;
  const button=document.createElement('button');
  button.type='button';button.className='watch-intro';
  button.setAttribute('aria-label','播放介绍片');
  button.innerHTML=icon('play')+'<span>播放介绍片</span>';
  button.onclick=()=>{
    if(!video.isConnected||video.error)return;
    S.navigate('home/'+id);
    video.scrollIntoView({block:'nearest',behavior:'instant'});
    video.play().then(()=>video.focus({preventScroll:true})).catch(()=>{video.controls=true});
  };
  back.after(button);
  const dispose=()=>button.remove();
  video.addEventListener('error',dispose,{once:true});
  return dispose;
}
export async function showProduct(id,standalone=false){
  const host=$('#more'),hero=$('#stage .visual'),token=++sequence;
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
    const lead=standalone?'<div class="standalone-lead"><h1>'+esc(p.name)+'</h1><p>'+esc(p.summary)+'</p>'+renderAction(id)+'</div>':'';
    S.items[id].media=p.media;
    if(hero){hero.innerHTML=visual(id,mod.hero);wirePlayer(hero,mod.hero)}
    const media=p.media||{};
    const picture=media.image?'<figure class="approved-art"><img src="'+esc(media.image)+'" alt="'+esc(media.alt)+'"><figcaption>'+esc(media.alt)+'</figcaption></figure>':'';
    const notes=p.status==='planned'?'规划范围':'使用说明';
    const parts={
      task:mod.body(p),
      note:p.note?.title?'<section class="editorial-note"><h2>'+esc(p.note.title)+'</h2><p>'+esc(p.note.body)+'</p></section>':'',
      instructions:'<section id="usage" class="read-foot"><div><h2>'+notes+'</h2><p>'+esc(p.limit)+'</p>'+renderAction(id)+'</div><div class="io"><div><span>准备</span><b>'+esc(p.input)+'</b></div><div><span>获得</span><b>'+esc(p.output)+'</b></div></div></section>',
      picture,media:standalone&&media.video?'<div class="visual">'+visual(id,mod.hero)+'</div>':''
    };
    const blockOrder=p.blocks||['task','media','picture','instructions'];
    const editing=S.user?.owner?'<button class="text-link" data-do="work:edit-'+id+'">'+icon('adjust')+'编辑本页</button>':'';
    host.innerHTML=lead+blockOrder.map(k=>parts[k]||'').join('')+
      '<footer>'+button('back',icon('left')+(history.state?.source==='catalog'?'回到筛选结果':'回到顶部'),'text-link')+editing+button('directory','浏览全部产品'+icon('layers'),'text-link')+'</footer>';
    if(standalone)wirePlayer(host,mod.hero);
    const closeView=mod.mount?.(host,p);
    const closePlayback=detailPlayback(hero,id);
    stop=()=>{closePlayback?.();closeView?.()};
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
    if(hero)hero.innerHTML='<div class="module-fallback">'+esc(S.items[id].short)+'</div>';
    host.innerHTML='<section class="module-fallback"><h2>'+esc(S.items[id].name)+'</h2><p>暂时无法读取介绍，仍可选择其他产品。</p>'+button('reloadModule','重试','primary')+'</section>';
    host.dataset.loaded='unavailable';
  }finally{if(stillHere())host.setAttribute('aria-busy','false')}
}
