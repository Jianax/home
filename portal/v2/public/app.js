import {$,$$,S,sheet,root,exists,ids,loadCatalog,mast,theme,writeValue,pauseFilm,closeSheet,reduce,tip} from './ui.js';
import {overview,step,selectItem} from './catalog.js';
import {showProduct,clearProduct} from './story.js';
import {search,directory} from './directory.js';
import {showAccount,requestAccount,login,work,logout,accountRoute} from './account.js';
import {navigation} from './home.js';
import {monitor} from './client.js';

// Keep a setup link out of the URL, history and catalog routes. No GET ever consumes an invitation.
function takeLink(){
  const link=/^#(setup|reset)(?:\/(.*))?$/.exec(location.hash);
  if(!link)return null;
  history.replaceState(null,'','/');
  return {purpose:link[1],proof:/^[-\w]{43}$/.test(link[2]||'')?link[2]:''};
}
let entry=takeLink();
let ready=false,epoch=0,scene=0;
function leave(){
  pauseFilm();S.leave();S.leave=()=>{};S.themeHook=()=>{};closeSheet();
}
function go(target,origin=null,replace=false){
  if(!ready)return;
  const state={};
  if(origin){
    history.replaceState({...history.state,focusOn:origin.dataset.result||S.current,y:scrollY},'');
    if(document.body.classList.contains('view-catalog'))state.source='catalog';
  }
  history[replace?'replaceState':'pushState'](state,'','/#'+target);
  route();
}
function focusMore(){
  const part=$('#more');if(!part)return;
  document.body.classList.add('reading');pauseFilm();
  part.scrollIntoView({block:'start',behavior:'instant'});
  part.focus({preventScroll:true});document.dispatchEvent(new Event('portal-scene'));
}
async function route(){
  if(!ready)return;
  const generation=++scene;
  const link=entry||takeLink();
  entry=null;
  const [page,id]=location.hash.slice(1).split('?')[0].split('/');
  const intro=page==='intro'&&exists(id);
  const same=intro&&S.current===id&&$('#more')?.dataset.loaded===id;
  closeSheet();
  if(same){focusMore();return}
  if((!page||page==='home')&&$('#more')&&id===S.current&&ids().includes(id)){
    pauseFilm();document.body.classList.remove('reading');scrollTo(0,0);document.dispatchEvent(new Event('portal-scene'));
    $('.choices [aria-pressed=true]')?.focus({preventScroll:true});return;
  }
  leave();
  if(exists(id))S.current=id;
  if(!exists(S.current))S.current=ids()[0]||'';
  let view=page==='catalog'?'catalog':page==='intro'&&!intro?'missing':
    ['admin','space','profile'].includes(page)&&S.user?page:'home';
  document.body.className=view==='home'?'':'inside view-'+view;
  document.body.classList.toggle('still',S.still||reduce.matches);
  document.body.dataset.product=S.current;
  if(view==='catalog')directory();
  else if(view==='missing'){
    mast('missing');root.innerHTML='<section class="shell directory"><h1>未找到此产品</h1><a class="primary" href="#catalog">查看全部产品</a></section>';
  }else if(view!=='home'){
    mast(view);await accountRoute(view,id);
  }else if(intro&&!ids().includes(id)){
    document.body.className='inside view-detail';
    mast('detail');
    root.innerHTML='<section id="more" class="shell detail standalone" tabindex="-1"></section>';
    S.leave=clearProduct;await showProduct(id,true);
    if(scene!==generation)return;
  }else if(!intro&&!(page==='home'&&exists(id))){
    navigation();
  }else{
    overview();
    if(intro){
      await S.selection;
      if(scene!==generation||S.current!==id)return;
      focusMore();return;
    }
  }
  if(generation!==scene)return;
  scrollTo(0,history.state?.y||0);
  const key=history.state?.focusOn;
  const focus=key?$$('[data-result],.choices [data-slide]').find(el=>el.dataset.result===key||el.dataset.slide===key):null;
  (focus||root).focus({preventScroll:true});
  if(S.connected&&link){
    const access=await import('./access.js');
    if(scene===generation)access.setPassword(link.purpose,link.proof);
  }else if(page==='apply'){
    history.replaceState(null,'','/#home/'+S.current);
    if(!id||S.items[id]?.requestable)requestAccount(id);
    else tip('当前产品无需申请或尚未开放。');
  }else if(S.connected&&page==='login'){
    history.replaceState(null,'','/');
    if(S.user)showAccount();else login();
  }
}
const commands={
  close:closeSheet,
  back:()=>{if(document.body.classList.contains('view-catalog'))go('',null,true);else if(history.state?.source==='catalog')history.back();else go('home/'+S.current,null,true)},
  directory:()=>go('catalog'),search,account:showAccount,apply:requestAccount,login,work,logout,
  theme:()=>{S.night=!S.night;writeValue('jclaw.theme',S.night?'dark':'light');theme()},
  jump:id=>document.getElementById(id)?.scrollIntoView({block:'start',behavior:reduce.matches||S.still?'instant':'smooth'}),
  retry:()=>boot(),reloadModule:()=>{clearProduct();S.selection=showProduct(S.current,!!$('.standalone'))}
};
document.addEventListener('click',e=>{
  const t=e.target.closest('button,a');if(!t||t.disabled)return;
  if(t.dataset.slide){const all=ids();S.selection=selectItem(t.dataset.slide,all.indexOf(t.dataset.slide)>all.indexOf(S.current)?1:-1);return}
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
  if(e.defaultPrevented||!ready||e.isComposing||e.altKey)return;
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
  if(document.body.matches('.navigator,.inside,.reading')||e.ctrlKey||e.metaKey||e.target.closest('video,input,textarea,select,[contenteditable=true]'))return;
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
    if(!response.ok)throw Error('catalog');
    const data=await response.json();
    if(epoch!==version)return;
    loadCatalog(data);
    document.documentElement.dataset.appearance=data.style||'standard';
    S.connected=!!data.connected;S.user=data.viewer||null;S.current=ids()[0]||'';
    S.retention=data.retention;
    monitor();
    if(location.pathname==='/catalog')history.replaceState(null,'','/#catalog'+location.search);
    if(location.pathname.startsWith('/modules/'))history.replaceState(null,'','/#intro/'+location.pathname.split('/')[2]);
    ready=true;await route();
  }catch{
    if(epoch!==version)return;
    ready=false;
    root.innerHTML='<div class="initial"><p>产品目录暂时无法读取。</p><button class="primary" data-do="retry">重试</button> <a href="/tv/">JCLAW TV</a></div>';
  }
}
S.refresh=boot;S.navigate=go;theme();boot();
