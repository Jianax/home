import {$ as el,$$ as all,S,root,header,icon,esc,art,ids,label,assetQuery,renderAction,button,dialog,sheet,theme,reduce,readValue,writeValue} from './ui.js';
import {showAccount} from './account.js';
import {ambient} from './light.js';
import {match} from './directory.js';

const plans={
  matrix:['检索药品信息','从药品名称出发，集中查看监管信息、公开资料和文献线索，保留可追溯的原始出处。','药品名称','监管资料与文献线索','回到原始来源核对'],
  ezctd:['定位申报文件','在同一个工作区查阅申报 PDF、定位待处理的问题，并复核处理后的副本。','申报资料 PDF','目录、页码与问题位置','核对修订副本'],
  linxu:['跟进项目交付','把项目的计划、责任分工和待验收事项放在一起，方便团队查看进度和下一项任务。','项目计划','里程碑与责任分工','跟进交付与验收'],
  writing:['起草临床分册','依据核准来源和既有定稿整理临床分册草稿，由专业人员复核数据、引用和版式。','已核准的来源资料','临床分册草稿','逐项核对数据与引用']
};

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
 const colors={clinical:176,workbench:192,review:167,learning:44,matrix:205,ezctd:209,linxu:221,writing:34};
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
const illustratedCopy={
  clinical:['估算样本量与试验物资','查询医学术语'],workbench:['查看药时曲线','开展药代与 BE 分析'],
  review:['核对正文与附表','整理有依据的审核意见'],learning:['学习团队课程、参加考核','回看个人培训记录'],
  matrix:['检索药品与文献','追溯原始资料'],ezctd:['定位申报文件中的问题','复核修订后的副本'],
  linxu:['查看项目进度与分工','跟进交付和验收'],writing:['起草临床申报分册','核对数据、引用与版式']
};
function placeRail(){
  const tab=el('.groups [aria-selected=true]');
  el('#rail').style.width=tab.offsetWidth+'px';el('#rail').style.transform=`translateX(${tab.offsetLeft}px)`;
}
function card(p){
  const access=p.access;
  const link=p.planned?
    `<button class="launch-tool" data-example="${p.id}" aria-controls="lesson">看规划${icon('down')}</button>`:
    renderAction(p.key,'launch-tool')||`<a class="launch-tool" href="#home/${p.key}">查看介绍${icon('right')}</a>`;
  return `<article class="card" data-id="${p.id}" aria-labelledby="label-${p.key}">
      <div class="product-top">${logoIcon(p)}<div class="access">${access}${savedButton(p)}</div></div>
      <h2 id="label-${p.key}">${p.name}</h2><p>${illustratedCopy[p.key]?.map(s=>'<span>'+esc(s)+'</span>').join('')||p.summary}</p>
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
const simulation={clinical:20,workbench:2,review:1,learning:0};
const walkText=[
 ['每周期多采一次血，要多备几支管？','模拟 32 人、两个周期，每个采血点用一支管。假设所有人完成两个周期，不含备用耗材。'],
 ['曲线上的点，来自哪一行记录？','选择采样时间，对照两组虚构的血药浓度。这些数据只演示如何查看记录，不用于判断生物等效性。'],
 ['正文引用的表格，找对了吗？','对照虚构报告中的引用位置和附表标题，看看一条待复核意见是怎样形成的。'],
 ['计划时间和原始记录，差了多久？','在模拟课程中核对同一事件的计划时间和实际记录。这里的操作不计入正式培训或考核记录。']
];
const concentrations=[[0,0,0],[1,42,35],[2,78,70],[4,54,59],[6,33,37],[8,21,19],[12,8,9]];
function choices(id,list){
  return `<div class="sample-choices">${list.map((t,i)=>`<button data-pick="${i}" aria-pressed="${simulation[id]===i}">${t}</button>`).join('')}</div>`;
}
function walkBody(p){
  const n=simulation[p.key];
  if(p.planned)return plans[p.key].slice(2).map((t,i)=>`<div class="plans-row"><span>${['准备','查看','下一步'][i]}</span><b>${t}</b></div>`).join('');
  if(p.key==='clinical'){
    const delta=n-20;
    return `<div class="sample-head"><b>每周期采血点数</b><div class="stepper"><button data-delta="-1" aria-label="减少一个采血点" ${n===12?'disabled':''}>−</button><span>${n}</span><button data-delta="1" aria-label="增加一个采血点" ${n===28?'disabled':''}>+</button></div></div>
     <div class="tubes" aria-hidden="true">${Array.from({length:28},(_,i)=>`<i class="${i>=n?'ghost':i>=20?'extra':''}"></i>`).join('')}</div>
     <div class="sample-pair"><span>32 × 2 × ${n}</span><output>${(n*64).toLocaleString('zh-CN')} 支</output></div>
     <p class="quiet">${delta?'比每周期 20 个点'+(delta>0?'多 ':'少 ')+(Math.abs(delta)*64).toLocaleString('zh-CN')+' 支。':'每周期增加一个点，共多备 64 支。'}</p>`;
  }
  if(p.key==='workbench'){
    const record=concentrations[n],x=r=>12+r[0]*42,y=(r,k)=>171-r[k]*1.92;
    return `<svg class="plot" viewBox="0 0 530 182" role="img" aria-label="两组虚构浓度曲线"><path d="M12 20H518M12 70H518M12 120H518M12 171H518" fill="none" stroke="var(--line)"/><line x1="${x(record)}" x2="${x(record)}" y1="10" y2="171" stroke="var(--sub)"/>
     ${[1,2].map(k=>`<g stroke="var(--${k===1?'brand':'gold'})" stroke-width="3.2"><polyline points="${concentrations.map(r=>x(r)+','+y(r,k)).join(' ')}" fill="none" ${k===2?'stroke-dasharray="8 5"':''}/><circle r="5.2" cx="${x(record)}" cy="${y(record,k)}" fill="var(--solid)"/></g>`).join('')}</svg>
     ${choices(p.key,concentrations.map(r=>r[0]+' h'))}<div class="sample-pair plot-out"><strong>实线 · 试验制剂　${record[1]}</strong><b>虚线 · 参比制剂　${record[2]}</b><span>ng/mL</span></div>`;
  }
  if(p.key==='review'){
    return choices(p.key,['定位引用','比对表题','查看意见'])+'<div class="sample-pair"><h3>研究报告 · 3.2 样品采集</h3></div><p>计划采样时间见 <mark>表 3</mark>。</p>'+
    (n>0?'<h3><mark>表 4</mark>　计划采样时间</h3>':'')+
    '<p class="quiet">'+['先记录正文位置和引用表号。','正文指向表 3，附表标题是表 4。','待人工复核。请对照定稿目录及表格内容，确认应修改正文引用还是附表编号。'][n]+'</p>';
  }
  return choices(p.key,['查看计划','对照记录','回看要点'])+
    '<div class="sample-pair">计划时间 <strong>09:00</strong></div>'+
    (n?'<div class="sample-pair">实际时间 <strong>09:08</strong></div>':'')+
    (n===2?'<p>相差 <mark>8 分钟</mark>。保留差异与来源，交由负责人评估。</p>':'');
}
function toggleLesson(id,fromList=false){
  const same=lessonId===id;
  if(same&&!fromList){closeLesson(true);return}
  const p=products[id];
  if(p.planned!==pending)renderGroup(p.planned,false);
  lessonId=id;
  const [title,desc]=p.planned?plans[p.key]:walkText[["clinical","workbench","review","learning"].indexOf(p.key)];
  const heading=title.split(/(?<=，)/u).map(line=>'<span>'+line+'</span>').join('');
  if(lesson.hidden){
    const panel=el('.landing');
    panel.style.setProperty('--start-gap',Math.max(0,el('.hero').getBoundingClientRect().top-panel.getBoundingClientRect().top)+'px');
  }
  lesson.hidden=false;
  lesson.innerHTML=`<div class="lesson-head">${logoIcon(p)}<b>${p.name}</b><span>${p.planned?'待上线 · 产品规划':'互动示例'}</span><button class="icon-button" id="hide-example" aria-label="收起${p.planned?'规划':'示例'}">${icon('close')}</button></div>
    <div class="walk"><div class="explain"><h2>${heading}</h2><p>${desc}</p>
    <a class="action-link" href="#home/${p.key}">${p.planned?'了解完整规划':'查看产品介绍'}${icon('right')}</a>
    </div><div class="sample" aria-live="polite">${walkBody(p)}</div></div>`;
  lesson.setAttribute('aria-label',p.name+(p.planned?'规划':'示例'));
  syncExpanded();
  lesson.focus({preventScroll:true});
  requestAnimationFrame(()=>lesson.scrollIntoView({behavior:motionOK()?'smooth':'instant',block:'nearest'}));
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
  lessonId=-1;lesson.hidden=true;lesson.replaceChildren();syncExpanded();
  if(home){source?.focus({preventScroll:true});window.scrollTo({top:0,behavior:motionOK()?'smooth':'instant'})}
}
function refreshSample(button){
  const p=products[lessonId];if(!p||p.planned)return;
  const d=button.dataset;
  const selector=d.pick!==undefined?'[data-pick="'+d.pick+'"]':'[data-delta="'+d.delta+'"]';
  simulation[p.key]=d.pick!==undefined?Number(d.pick):Math.max(12,Math.min(28,simulation.clinical+Number(d.delta)));
  const sample=lesson.querySelector('.sample');
  sample.innerHTML=walkBody(p);
  const target=sample.querySelector(selector);
  (target.disabled?sample.querySelector('button:not(:disabled)'):target)?.focus({preventScroll:true});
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
  if(data.pick!==undefined||data.delta!==undefined){refreshSample(target);return}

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
  if(e.target.closest('#lesson')){
    const picks=all('.sample-choices [data-pick]');if(!picks.length)return;
    e.preventDefault();picks[(simulation[products[lessonId].key]+delta+picks.length)%picks.length].click();return;
  }
  e.preventDefault();moveThrough(delta)
}
document.addEventListener('keydown',keys,{signal});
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
function accent(node){document.body.style.setProperty('--hue',node?colors[products[+node.dataset.id].key]:178)}
deck.addEventListener('pointermove',e=>{
  if(!motionOK())return;
  const n=e.target.closest('.card');if(!n)return;
  const r=n.getBoundingClientRect();n.style.setProperty('--x',e.clientX-r.left+'px');n.style.setProperty('--y',e.clientY-r.top+'px');accent(n)
},{passive:true});
deck.addEventListener('pointerleave',()=>accent(null));
deck.addEventListener('focusin',e=>accent(e.target.closest('.card')));
deck.addEventListener('focusout',()=>accent(null));

renderGroup(false,false);syncSaved();
const sizes=new ResizeObserver(placeRail);sizes.observe(el('.groups'));
const still=document.documentElement.dataset.appearance==='calm';
el('#nav-motion').hidden=still;
const stop=still?()=>{}:ambient(el('#light'),el('#nav-motion'),reduce);
S.leave=()=>{S.homeSearch=null;clearTimeout(noticeTimer);signalController.abort();sizes.disconnect();stop();document.body.style.removeProperty('--hue');document.body.classList.remove('navigator')};
}
