export const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
export const root=$('#main'), header=$('#mast'), sheet=$('#modal');
const glyphs={
 bookmark:'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-4.9Z',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 box:'M4 4h16v16H4zM4 10h16M10 10v10', adjust:'M3 7h6m4 0h8M3 17h9m4 0h5M13 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 log:'M3 5v6h6M4 10a8.4 8.4 0 1 1 2 8M12 7v5l3 2',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',chev:'m7 10 5 5 5-5',shield:'M12 2l8 3v6c0 6-8 11-8 11S4 17 4 11V5zM8 11l3 3 5-6',
 photo:'M3 4h18v16H3zM3 17l6-7 4 5 3-3 5 6M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',

 right:'M4 12H20M13 5l7 7-7 7',left:'M20 12H4M11 5l-7 7 7 7',exit:'M5 19 19 5M6 5h13v13',
 arrow:'m9 5 7 7-7 7',book:'M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2ZM12 6v15',
 play:'M8 5.5v13l10-6.5z',pause:'M8 5v14M16 5v14',close:'M6 6l12 12M6 18 18 6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',down:'M12 3v17m-6-6 6 6 6-6',
 tv:'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM8 2l4 5 4-5m-6 9v5l5-2.5z',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c0-5 3-7 8-7s8 2 8 7',
 layers:'M3 7l9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',mail:'M2 5h20v14H2zM2 6l10 7 10-7',
 check:'M4 13l5 5L20 6',copy:'M9 8h12v13H9zM4 16H3V3h12v1',
};
export function icon(n){return '<svg class="glyph g-'+n+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[n]+'"/></svg>'}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));


export const reduce=matchMedia('(prefers-reduced-motion:reduce)');
export function readValue(key){try{return localStorage.getItem(key)}catch{return null}}
export function writeValue(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
export const S={
  current:'',items:Object.create(null),order:[],night:document.documentElement.dataset.theme!=='light',
  still:readValue('jclaw.motion')==='off',leave:()=>{},themeHook:()=>{},user:null,connected:false,clearModule:()=>{},catalog:[],refresh:()=>{}
};
export const config={contact:'hello@jclaw.top',tv:'/tv/'};
export function loadCatalog(data){
  if(Number.isSafeInteger(data.minimumPasswordLength))S.passwordMinimum=data.minimumPasswordLength;
  S.items=Object.fromEntries(data.items.map(item=>[item.id,item]));
  S.order=(data.order||Object.keys(S.items)).filter(k=>Object.hasOwn(S.items,k));
}
export const exists=id=>Object.hasOwn(S.items,id);
export const ids=()=>S.order;
export const label=id=>{
  const p=S.items[id];
  return p.status==='planned'?'待上线':p.status==='open'?'访客可用':p.authorized?'已授权':p.id==='review'?'需授权':'授权使用';
};
export const assetQuery=new URL(import.meta.url).search;
export const art=id=>'<img class="product-icon" src="/v2/assets/'+encodeURIComponent(id)+'.svg'+assetQuery+'" alt="">';
export const ext=(url,title,cls='')=>'<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+icon('exit')+'</a>';
export const button=(op,txt,cls='')=>'<button type="button" class="'+cls+'" data-do="'+esc(op)+'">'+txt+'</button>';
export const shortLogo='<img class="logotype" src="/v2/assets/wordmark.png'+assetQuery+'" alt="jclaw"><span class="endorsement">powered by <b>pharmaxi</b></span>';
export const seconds=n=>[Math.floor(n/60),Math.floor(n%60)].map(v=>String(v).padStart(2,'0')).join(':');
let noticeTimer;
export function tip(s){const t=$('#toast');t.textContent=s;t.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.hidden=true,3400)}
export function pauseFilm(){document.querySelectorAll('video').forEach(v=>v.pause())}
export function dialog(title,content,large=false){
  const same=sheet.open;
  pauseFilm();
  sheet.className=large?'wide':'';
  sheet.innerHTML='<div class="sheet-top"><h2 id="dialogTitle">'+esc(title)+'</h2><div class="sheet-tools"><button type="button" id="dialogTheme" data-do="theme"></button><button type="button" class="close" aria-label="关闭" data-do="close">'+icon('close')+'</button></div></div>'+content;
  theme();
  if(!same)sheet.showModal();
  else sheet.querySelector('.close').focus();
  sheet.scrollTop=0;
}
export function closeSheet(){if(sheet.open)sheet.close()}
export function theme(){
  const value=S.night?'dark':'light';
  document.documentElement.dataset.theme=value;
  document.documentElement.style.colorScheme=value;
  $('meta[name=theme-color]').content=S.night?'#07121b':'#faf9f5';
  for(const b of $$('#theme,#dialogTheme')){
    b.innerHTML=icon(S.night?'sun':'moon');
    b.title=S.night?'切换浅色模式':'切换深色模式';
    b.setAttribute('aria-label',b.title);
  }
  S.themeHook();
}
export function mast(kind){
  const home=kind==='home',back=history.state?.source==='catalog'?'返回目录':'返回首页';
  header.innerHTML='<div class="shell head-inner"><a class="logo" href="#home/'+S.current+'" aria-label="jclaw 首页">'+shortLogo+'</a>'+
  button('back',icon('left')+'<span>'+back+'</span>','head-return')+
  '<nav aria-label="主导航"><button type="button" class="search" data-do="search" aria-label="搜索产品">'+icon('search')+'<span>搜索产品</span><kbd>Ctrl K</kbd></button>'+
  '<a href="/tv/" class="tv" aria-label="JCLAW TV">'+icon('tv')+'</a>'+
  '<button id="theme" aria-label="切换主题" data-do="theme"></button>'+
  (S.connected&&!S.user?'<button type="button" class="head-login" aria-label="登录账户" data-do="login">登录</button>':'')+
  '<button type="button" data-do="account" class="apply" title="'+esc(S.user?.name||'申请')+'">'+(S.user?icon('user'):'')+'<span>'+esc(S.user?.name?.split('@')[0]||'申请')+'</span></button></nav></div>';
  header.classList.toggle('interior',!home);theme();
}
export function renderAction(id,cls='primary',format=null){
  const p=S.items[id];
  if(!p||p.status==='planned')return '';
  const content=(title,glyph)=>format?format(esc(title),icon(glyph)):esc(title)+icon(glyph);
  if(p.url)return '<a class="'+cls+'" href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+content(p.action,'exit')+'</a>';
  if(p.authorized&&p.capability)return button('work:'+id,content(p.capability,'right'),cls);
  if(p.requestable)return button('apply:'+id,content(S.user?.owner?'预览申请':'申请使用','arrow'),cls);
  return '';
}
