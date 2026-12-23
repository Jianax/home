import {$,$$,S,sheet,root,exists,ids,icon,loadCatalog,mast,theme,writeValue,pauseFilm,closeSheet,reduce,tip} from './ui.js';
import {overview,step,selectItem} from './catalog.js';
import {detail} from './story.js';
import {search,directory} from './directory.js';
import {showAccount,requestAccount,copyDraft} from './account.js';

let ready=false,epoch=0;
function leave(){
  pauseFilm();S.leave();S.leave=()=>{};S.themeHook=()=>{};closeSheet();
}
function go(target,origin=null,replace=false){
  if(!ready)return;
  const state={};
  if(origin){
    const m=origin.dataset.result;
    history.replaceState({...history.state,focusOn:m||S.current,y:scrollY},'');
    if(document.body.classList.contains('view-catalog'))state.source='catalog';
  }
  history[replace?'replaceState':'pushState'](state,'','/#'+target);route();
}
function route(){
  if(!ready)return;
  leave();
  const hash=location.hash.slice(1);
  const [page,id]=hash.split('?')[0].split('/');
  if(exists(id))S.current=id;
  if(!exists(S.current))S.current=ids()[0]||'clinical';
  let view=page==='admin'&&S.user?.owner&&S.staff?'admin':page==='catalog'?'catalog':page==='intro'?'detail':'home';
  if(page==='intro'&&!exists(id))view='missing';
  document.body.className=view==='home'?'':'inside view-'+view;
  document.body.classList.toggle('still',S.still||reduce.matches);
  document.body.dataset.product=S.current;
  if(view==='catalog')directory();
  else if(view==='detail')detail(id);
  else if(view==='admin')S.staff.render();
  else if(view==='missing'){
    mast('missing');root.innerHTML='<section class="shell directory"><h1>未找到此产品</h1><a class="primary" href="#catalog">查看全部产品</a></section>';
  }else overview();
  scrollTo(0,history.state?.y||0);
  const focus=history.state?.focusOn;
  const selected=focus?$$('[data-result],.choices [data-slide]').find(n=>n.dataset.result===focus||n.dataset.slide===focus):null;
  (selected||root).focus({preventScroll:true});
}
const commands={
  close:closeSheet,
  back:()=>{if(history.state?.source==='catalog')history.back();else {const returnTo=S.current;go('home/'+returnTo,null,true);$('.choices [aria-pressed=true]')?.focus({preventScroll:true})}},
  directory:()=>go('catalog'),
  search,account:showAccount,apply:requestAccount,copy:copyDraft,
  theme:()=>{S.night=!S.night;writeValue('jclaw.theme',S.night?'dark':'light');theme()},
  jump:id=>{const section=document.getElementById(id);if(section){section.setAttribute('tabindex','-1');section.focus({preventScroll:true});section.scrollIntoView({behavior:S.still||reduce.matches?'instant':'smooth'})}},
  retry:()=>boot(),
  admin:()=>{if(S.user?.owner&&S.staff)go('admin')},
  download:id=>{if(S.items[id]?.canDownload&&S.local)S.local.download(id)},
  logout:()=>S.local?.logout()
};
document.addEventListener('click',e=>{
  const t=e.target.closest('button,a');if(!t||t.disabled)return;
  if(t.dataset.slide){const all=ids();selectItem(t.dataset.slide,all.indexOf(t.dataset.slide)>all.indexOf(S.current)?1:-1);return}
  if(t.dataset.step){step(Number(t.dataset.step));return}
  if(t.dataset.do){
    const [op,id]=t.dataset.do.split(':');
    if(Object.hasOwn(commands,op))commands[op](id);
    return;
  }
  const href=t.getAttribute('href');
  if(href?.startsWith('#')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
    e.preventDefault();go(href.slice(1),t);
  }else if(t.target)pauseFilm();
});
sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeSheet()}});
document.addEventListener('keydown',e=>{
  if(!ready||e.isComposing||e.altKey)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!sheet.open)search();return}
  if(sheet.open){
    const choices=$$('#results .result');
    if(e.target.id==='query'&&e.key==='Enter'&&choices.length){e.preventDefault();choices[0].click();return}
    if(choices.length&&['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();const n=choices.indexOf(document.activeElement)+(e.key==='ArrowDown'?1:-1);
      (choices[n]||$('#query')).focus();
    }
    return;
  }
  if(document.body.classList.contains('inside')||e.ctrlKey||e.metaKey||e.target.closest('video,input,textarea,select,[contenteditable=true]'))return;
  if(['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();step(e.key==='ArrowRight'?1:-1);
    if(e.target.matches('[data-slide]'))$('.choices [data-slide="'+S.current+'"]')?.focus({preventScroll:true});
  }
});
window.addEventListener('popstate',route);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseFilm()});
window.addEventListener('pagehide',()=>{ready=false;epoch++;leave();root.replaceChildren()});
window.addEventListener('pageshow',e=>{if(e.persisted)boot()});
history.scrollRestoration='manual';
async function boot(){
  const version=++epoch;
  try{
    const response=await fetch('/api/portal/catalog',{cache:'no-store'});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(epoch!==version)return;
    loadCatalog(data);
    S.user=data.viewer||null;
    if(location.pathname==='/catalog')history.replaceState(null,'','/#catalog'+location.search);
    if(location.pathname.startsWith('/modules/'))history.replaceState(null,'','/#intro/'+location.pathname.split('/')[2]);
    ready=true;route();
  }catch(error){
    if(epoch!==version)return;
    ready=false;
    root.innerHTML='<div class="initial"><p>产品目录暂时无法读取。</p><button class="primary" data-do="retry">重试</button> <a href="/tv/">JCLAW TV</a></div>';
    console.error('加载产品目录失败',error);
  }
}
theme();boot();
