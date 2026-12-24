import {mountPractice} from './practice.js';
import {$ as el,$$ as all,S,root,header,icon,esc,art,ids,label,assetQuery,renderAction,button,dialog,sheet,theme,reduce,readValue,writeValue} from './ui.js';
import {showAccount} from './account.js';
import {ambient} from './light.js';
import {match} from './directory.js';



export function navigation(){
 const signalController=new AbortController(), signal=signalController.signal;
 document.body.classList.add('navigator');
 document.title='jclaw · 临研工具导航';
 header.replaceChildren();
 const products=ids().map((key,id)=>{
   const item=S.items[key];
   const access=item.status==='member'&&!item.authorized?'需授权':label(key);
   return {id,key,name:esc(item.name),summary:esc(item.short),access,planned:item.status==='planned'};
 });
 const group=flag=>products.filter(p=>p.planned===flag);
 const prefix='jclaw.navigation.';
 const logoIcon=p=>`<span class="app-logo ${p.key}">${art(p.key)}</span>`;
 const motionOK=()=>!reduce.matches&&!S.still;

 let pending=false,lessonId=-1,gesture=null,skipClick=0;
 root.innerHTML=`<header class="mast"><div class="shell bar">
  <a class="brand" href="#home" aria-label="jclaw 首页"><img alt="jclaw" src="/v2/assets/wordmark.png${assetQuery}"></a>
  <nav aria-label="主导航">
    <span id="save-status" role="status" aria-live="polite"></span>
    <button id="saved" aria-label="我的收藏"><span data-glyph="bookmark"></span><span class="text">收藏</span><small hidden></small></button>
    <button id="search" data-do="search" class="icon-button" title="搜索工具 (Ctrl+K)" aria-label="搜索工具" aria-keyshortcuts="Control+K Meta+K"><span data-glyph="search"></span></button>
    <div class="utilities"><button id="directory" class="icon-button" aria-label="全部产品" title="全部产品">${icon("layers")}</button>
      <a class="icon-button tv" href="/tv/" aria-label="JCLAW TV"><span data-glyph="tv"></span></a>
      <button class="icon-button" id="theme" data-do="theme" aria-label="切换主题"></button>
      <button class="icon-button" id="user" aria-label="登录与申请" title="登录与申请"><span data-glyph="user"></span></button>
    </div>
  </nav>
</div></header>
<div class="shell" id="home">
  <div class="landing">
  <div class="hero">
    <h1>今天要<span>做什么<svg aria-hidden="true" viewBox="0 0 202 14"><path d="M3 10C40 4 132-4 199 4Q203 5 196 6C121 3 77 9 7 13Q-1 14 3 10"/></svg></span>？</h1>
    <div class="hero-art" aria-hidden="true">
      <!-- Seasonal illustration slot --><img id="notes" src="/v2/assets/notes.svg${assetQuery}" alt="" draggable="false">
    </div>
  </div>
  <div class="groups" role="tablist" aria-label="按产品状态浏览">
    <button role="tab" id="live" aria-controls="deck" data-group="live">已开放 <span></span></button>
    <button role="tab" id="pending" aria-controls="deck" data-group="pending">待上线 <span></span></button>
    <i id="rail"></i>
  </div>
  <section id="deck" role="tabpanel"></section>
  </div>
  <section id="lesson" aria-label="产品示例" tabindex="-1" hidden></section>
</div>
<aside class="ambience" aria-label="画面设置">
  <button id="nav-motion" class="icon-button" aria-label="暂停背景动效"></button>
</aside>
`;
 const deck=el('#deck'),lesson=el('#lesson');
 all('[data-glyph]').forEach(n=>{n.outerHTML=icon(n.dataset.glyph)});
 theme();
 const storageKey=prefix+'saved';
 function savedKeys(){
   try{const keys=JSON.parse(readValue(storageKey));return new Set(products.filter(p=>Array.isArray(keys)&&keys.includes(p.key)).map(p=>p.key))}
   catch{return new Set()}
 }
 let bookmarks=savedKeys();
 let noticeTimer;
 const feedback=el('#save-status');
 function resultRow(p){
   const format=(title,glyph)=>art(p.key)+'<span><b>'+p.name+'</b><small>'+p.summary+'</small></span><em>'+title+'</em>'+glyph;
   const action=renderAction(p.key,'result',format)||button('preview:'+p.id,format(p.planned?'看规划':'看示例',icon('arrow')),'result');
   const extra=p.planned?'':'<button class="row-example" data-example="'+p.id+'" aria-label="查看'+p.name+'示例">示例</button>';
   return '<div class="tool-row">'+action+extra+savedButton(p)+'</div>';
 }
 function finder(kind='search'){
   const saved=kind==='saved';
   const field=saved?'':'<label class="search-field">'+icon('search')+'<input id="query" type="search" autocomplete="off" aria-label="搜索产品名称或用途" placeholder="搜索产品名称或用途"></label>';
   dialog(saved?'我的收藏':kind==='directory'?'全部产品':'搜索工具',field+'<div id="results" class="tool-list"></div><div class="tool-foot">'+
     (saved?'仅保存在当前浏览器':'↑ ↓ 选择　Enter 打开　Esc 关闭')+'<a href="#catalog">按环节筛选'+icon('arrow')+'</a></div>',true);
   const results=el('#results'),q=el('#query');
   function update(){
     const list=products.filter(p=>saved?bookmarks.has(p.key):match(S.items[p.key],q.value));
     results.innerHTML=list.map(resultRow).join('')||'<p>'+(saved?'点击卡片上的书签，收藏常用工具。':'没有匹配项，请尝试其他名称或用途。')+'</p>';
   }
   if(q){
     q.oninput=update;
     q.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();sheet.close()}};
     q.focus();
   }
   update();
   results.onclick=e=>{
     const t=e.target.closest('button,a');if(!t)return;
     const {pin,example,do:op}=t.dataset;
     if(pin!==undefined){
       const i=all('#results [data-pin]').indexOf(t);
       toggleSave(+pin);update();
       const pins=all('#results [data-pin]');
       (pins[Math.min(i,pins.length-1)]||el('#modal .close')).focus();
     }else if(example!==undefined||op?.startsWith('preview:')){
       sheet.close();toggleLesson(Number(example??op.split(':')[1]),true);
     }
   };
 }
 S.homeSearch=finder;
function savedButton(p){
  const on=bookmarks.has(p.key),label=(on?'取消收藏':'收藏')+p.name;
  return `<button type="button" class="save-one" data-pin="${p.id}" title="${label}" aria-label="${label}" aria-pressed="${on}">${icon('bookmark')}</button>`;
}
function syncSaved(){
  const badge=el('#saved small');badge.hidden=!bookmarks.size;badge.textContent=bookmarks.size;
  all('[data-pin]').forEach(b=>{
    const p=products[Number(b.dataset.pin)],on=bookmarks.has(p.key);
    b.setAttribute('aria-pressed',String(on));b.title=(on?'取消收藏':'收藏')+p.name;b.setAttribute('aria-label',b.title)
  });
}

function toggleSave(id){
  const p=products[id],was=bookmarks.has(p.key);
  if(was)bookmarks.delete(p.key);else bookmarks.add(p.key);
  const keep=writeValue(storageKey,JSON.stringify([...bookmarks]));
  syncSaved();
  feedback.textContent=keep?(was?'已取消收藏':'已收藏'):'仅当前页面有效';
  feedback.dataset.show='true';
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{feedback.dataset.show='false';feedback.textContent=''},1800);
}

function placeRail(){
  const tab=el('.groups [aria-selected=true]');
  el('#rail').style.width=tab.offsetWidth+'px';el('#rail').style.transform=`translateX(${tab.offsetLeft}px)`;
}
function card(p){
  const access=p.access;
  const link=p.planned?
    `<button class="launch-tool" data-example="${p.id}" aria-controls="lesson">看规划${icon('down')}</button>`:
    renderAction(p.key,'launch-tool')||`<a class="launch-tool" href="#product/${p.key}">查看介绍${icon('right')}</a>`;
  return `<article class="card" data-key="${p.key}" data-id="${p.id}" aria-labelledby="label-${p.key}">
      <div class="product-top">${logoIcon(p)}<div class="access">${access}${savedButton(p)}</div></div>
      <h2 id="label-${p.key}">${p.name}</h2><p>${S.items[p.key].navigation?.lines?.map(s=>'<span>'+esc(s)+'</span>').join('')||p.summary}</p>
      <div class="actions">${link}${p.planned?'':`<button class="example" data-example="${p.id}" aria-controls="lesson">看示例${icon('down')}</button>`}</div>
    </article>`;
}
function renderGroup(next,animate=true){
  closeLesson(false);pending=group(next).length?next:!next;
  const items=group(pending);
  all('[data-group]').forEach((t,i)=>{
    t.hidden=!group(Boolean(i)).length;
    t.querySelector('span').textContent=group(Boolean(i)).length;
    t.setAttribute('aria-selected',String(Boolean(i)===pending));t.tabIndex=Boolean(i)===pending?0:-1;
  });
  deck.setAttribute('aria-labelledby',pending?'pending':'live');
  deck.innerHTML=items.map(card).join('')||'<p>暂无可展示的产品。</p>';
  placeRail();syncExpanded();
  if(animate&&motionOK())all('.card').forEach((n,i)=>n.animate([
    {opacity:.25,transform:`translateX(${pending?18:-18}px)`},{opacity:1,transform:'translateX(0)'}
  ],{duration:270,delay:i*20,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'}));
}
function moveThrough(delta){
  if(!products.length)return;
  const current=document.activeElement.closest('.card');
  let i=current?Number(current.dataset.id)+delta:(pending?group(false).length:0)+(delta>0?0:group(pending).length-1);
  i=(i+products.length)%products.length;
  if(products[i].planned!==pending)renderGroup(!pending);
  const link=el('.card[data-id="'+i+'"] .launch-tool');
  link.focus({preventScroll:true});link.scrollIntoView({block:'nearest',behavior:'instant'});
}
let releaseExample=()=>{};
function planBody(key){
  const item=S.items[key];
  const [title,desc,...rows]=(item.navigation?.plan||[item.name,item.summary]).map(esc);
  return `<div class="walk"><div class="explain"><h2>${title}</h2><p>${desc}</p></div>
    <div class="sample">${rows.map((t,i)=>`<div class="plans-row"><span>${['准备','查看','下一步'][i]}</span><b>${t}</b></div>`).join('')}</div></div>`;
}
function toggleLesson(id,fromList=false){
  const same=lessonId===id;
  if(same&&!fromList){closeLesson(true);return}
  const p=products[id];
  if(p.planned!==pending)renderGroup(p.planned,false);
  lessonId=id;
  releaseExample();releaseExample=()=>{};
  if(lesson.hidden){
    const panel=el('.landing');
    panel.style.setProperty('--start-gap',Math.max(0,el('.hero').getBoundingClientRect().top-panel.getBoundingClientRect().top)+'px');
  }
  lesson.hidden=false;
  lesson.innerHTML=`<div class="lesson-head">${logoIcon(p)}<b>${p.name}</b><span>${p.planned?'待上线 · 产品规划':'虚构示例'}</span>
    <a class="action-link" data-result="${p.key}" href="#product/${p.key}">${p.planned?'了解完整规划':'查看产品介绍'}${icon('right')}</a>
    <button class="icon-button" id="hide-example" aria-label="收起${p.planned?'规划':'示例'}">${icon('close')}</button></div>
    ${p.planned?planBody(p.key):'<div class="practice"></div>'}`;
  lesson.setAttribute('aria-label',S.items[p.key].name+(p.planned?'规划':'示例'));
  syncExpanded();
  lesson.focus({preventScroll:true});
  const reveal=()=>requestAnimationFrame(()=>{
    if(lesson.isConnected&&lessonId===id&&lesson.contains(document.activeElement)){
      lesson.scrollIntoView({behavior:motionOK()?'smooth':'instant',block:'start'});
    }
  });
  if(p.planned)reveal();
  else releaseExample=mountPractice(lesson.querySelector('.practice'),p.key,reveal);
}
function syncExpanded(){
  all('.card').forEach(n=>{
    const p=products[+n.dataset.id],active=p.id===lessonId;
    n.dataset.expanded=String(active);
    const btn=n.querySelector('[data-example]');
    btn.setAttribute('aria-expanded',String(active));
    btn.setAttribute('aria-label',(active?'收起':'查看')+p.name+(p.planned?'规划':'示例'));
    btn.innerHTML=active?'收起'+icon('down'):(p.planned?'看规划':'看示例')+icon('down');
  });
}
function closeLesson(home){
  if(lessonId<0)return;
  const source=el('#deck [data-example="'+lessonId+'"]');
  releaseExample();releaseExample=()=>{};lessonId=-1;lesson.hidden=true;lesson.replaceChildren();syncExpanded();
  if(home){source?.focus({preventScroll:true});window.scrollTo({top:0,behavior:motionOK()?'smooth':'instant'})}
}
root.addEventListener('click',e=>{
  const target=e.target.closest('a,button');
  if(performance.now()<skipClick&&e.target.closest('#deck')){e.preventDefault();e.stopPropagation();return}
  if(!target)return;
  const data=target.dataset;
  if(target.matches('.brand')){e.preventDefault();e.stopPropagation();renderGroup(false);window.scrollTo({top:0,behavior:motionOK()?'smooth':'instant'});return}
  if(data.pin!==undefined){toggleSave(+data.pin);return}
  if(data.group){if(pending!==(data.group==='pending'))renderGroup(!pending);return}
  if(data.example!==undefined){

    toggleLesson(Number(data.example));return;
  }


  if(target.id==='saved')finder('saved');
  if(target.id==='directory')finder('directory');
  if(target.id==='user'){
    if(S.user)showAccount();
    else dialog('登录与申请','<div class="entry-actions">'+(S.connected?button('login','登录账户','primary'):'')+button('account','申请产品权限','text-link')+'</div>');
  }
  if(target.id==='hide-example')closeLesson(true);
},{signal});
function keys(e){
 if(sheet.open||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
 const k=e.key;
 if(k==='/'){e.preventDefault();el('#search').click();return}
  if(k==='Escape'&&lessonId>=0){e.preventDefault();closeLesson(true);return}

  if(!['ArrowLeft','ArrowRight'].includes(k))return;
  const delta=k==='ArrowRight'?1:-1;
  if(e.target.closest('[role=tablist]')){
    e.preventDefault();renderGroup(!pending);el('.groups [aria-selected=true]').focus();return
  }
  if(e.target.closest('#lesson'))return;
  e.preventDefault();moveThrough(delta)
}
document.addEventListener('keydown',keys,{signal});
// Do not let native link dragging cancel a horizontal product gesture.
deck.addEventListener('dragstart',e=>e.preventDefault());
deck.addEventListener('pointerdown',e=>{
  if(e.button===0&&!e.target.closest('.example,.save-one'))gesture={id:e.pointerId,x:e.clientX,y:e.clientY}
});
window.addEventListener('pointerup',e=>{
  if(!gesture||e.pointerId!==gesture.id)return;
  const x=e.clientX-gesture.x,y=e.clientY-gesture.y;gesture=null;
  if(Math.abs(x)>58&&Math.abs(x)>Math.abs(y)*1.6){skipClick=performance.now()+220;renderGroup(!pending)}
},{signal});
window.addEventListener('pointercancel',()=>gesture=null,{signal});
let lastWheel=-1000;
deck.addEventListener('wheel',e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)<Math.max(8,Math.abs(e.deltaY)*1.5))return;
  e.preventDefault();const now=performance.now();if(now-lastWheel>420)renderGroup(!pending);lastWheel=now;
},{passive:false});
function accent(node){document.body.style.setProperty('--hue',node?(S.items[products[+node.dataset.id].key].navigation?.hue??178):178)}
deck.addEventListener('pointermove',e=>{
  if(!motionOK())return;
  const n=e.target.closest('.card');if(!n)return;
  const r=n.getBoundingClientRect();n.style.setProperty('--x',e.clientX-r.left+'px');n.style.setProperty('--y',e.clientY-r.top+'px');accent(n)
},{passive:true});
deck.addEventListener('pointerleave',()=>accent(null));
deck.addEventListener('focusin',e=>accent(e.target.closest('.card')));
deck.addEventListener('focusout',()=>accent(null));

renderGroup(products.find(p=>p.key===history.state?.focusOn)?.planned||false,false);syncSaved();
const sizes=new ResizeObserver(placeRail);sizes.observe(el('.groups'));
const still=document.documentElement.dataset.appearance==='calm';
el('#nav-motion').hidden=still;
const stop=still?()=>{}:ambient(el('#light'),el('#nav-motion'),reduce);
S.leave=()=>{releaseExample();S.homeSearch=null;clearTimeout(noticeTimer);signalController.abort();sizes.disconnect();stop();document.body.style.removeProperty('--hue');document.body.classList.remove('navigator')};
}
