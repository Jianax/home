import {$,$$,S,root,header,icon,art,esc,button,mast,ids as liveIds,label,renderAction,reduce,pauseFilm} from './ui.js';
import {showProduct,clearProduct} from './story.js';
import {ambient} from './light.js';

export function overview(){
 const ids=liveIds();if(!ids.includes(S.current))S.current=ids[0]||'';
 document.title='jclaw · powered by pharmaxi';
 mast('home');
 root.innerHTML='<div class="shell launch"><section class="exhibit" aria-label="产品展示" aria-roledescription="轮播" tabindex="0"><div id="stage"></div></section>'+
 '<div class="rack"><div class="racktop">'+button('directory',icon('layers')+'全部产品','all')+'<div class="jump-groups" aria-label="快速定位产品组">'+['live','planned'].map(group=>{const planned=group==='planned',set=ids.filter(k=>(S.items[k].status==='planned')===planned);return set.length?'<button data-group="'+group+'" data-slide="'+set[0]+'">'+(planned?'待上线':'已开放')+' '+set.length+'</button>':''}).join('')+'</div><span class="rule"></span><div class="advance"><span id="pages"></span>'+
 '<button data-step="-1" aria-label="上一项">'+icon('left')+'</button><button data-step="1" aria-label="下一项">'+icon('right')+'</button></div></div>'+
 '<nav class="choices" aria-label="选择产品">'+ids.map(id=>'<button data-slide="'+id+'">'+art(id)+'<span><strong>'+esc(S.items[id].name)+'</strong><small>'+(S.items[id].status==='planned'?'待上线 · ':'')+S.items[id].short+'</small></span></button>').join('')+'</nav></div></div>'+
 '<section id="more" class="shell detail" aria-label="产品详情" tabindex="-1"></section><button id="motion"></button><div class="sr" role="status" id="spoken"></div>';
 const tidy=document.documentElement.dataset.appearance==='calm'?()=>{}:ambient($('#light'),$('#motion'),reduce);
 const media=$('#more');
 const onScroll=()=>{
   document.body.classList.toggle('scrolled',scrollY>1);
   const read=media.getBoundingClientRect().top<=header.offsetHeight+65;
   if(read!==document.body.classList.contains('reading')){
     document.body.classList.toggle('reading',read);
     if(read)pauseFilm();
     document.dispatchEvent(new Event('portal-scene'));
   }
 };
 window.addEventListener('scroll',onScroll,{passive:true});
 if(ids.length<2)$('.advance').hidden=true;
 if(!ids.length){$('#stage').innerHTML='<h1>暂无可展示的产品</h1><p>可稍后重试，或访问 JCLAW TV。</p>';S.leave=()=>{tidy();window.removeEventListener('scroll',onScroll)};return}
 const zone=$('.exhibit');
 let start=null;
 zone.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,video,input')||e.button!==0)return;start=[e.clientX,e.clientY];zone.setPointerCapture(e.pointerId)});
 zone.addEventListener('pointermove',e=>{
  if(!start||reduce.matches||S.still)return;
  const d=e.clientX-start[0],element=$('.slide');
  if(element&&Math.abs(d)>Math.abs(e.clientY-start[1])) {element.style.transform='translateX('+(Math.tanh(d/390)*125)+'px)';element.style.opacity=1-Math.min(.4,Math.abs(d)/600)}
 });
 function end(e,abort=false){
  if(!start)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
  if(!abort&&ids.length>1&&Math.abs(dx)>52&&Math.abs(dy)<Math.abs(dx)*.72){step(dx<0?1:-1);return}
  const slide=$('.slide');if(slide){slide.style.transition='transform .23s,opacity .23s';slide.style.transform='';slide.style.opacity=''}
 }
 zone.addEventListener('pointerup',e=>end(e));zone.addEventListener('pointercancel',e=>end(e,true));zone.addEventListener('lostpointercapture',e=>end(e,true));
 let last=-1000;
 zone.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)*1.5&&Math.abs(e.deltaX)>6){e.preventDefault();if(performance.now()-last>520)step(e.deltaX>0?1:-1);last=performance.now()}},{passive:false});
 const ro=new ResizeObserver(()=>highlight(false));ro.observe($('.choices'));
 S.leave=()=>{ro.disconnect();tidy();window.removeEventListener('scroll',onScroll);clearProduct()};
 S.selection=selectItem(S.current,0);
}
function highlight(animate=true){
 const nav=$('.choices');if(!nav)return;
 const b=nav.querySelector('[data-slide="'+S.current+'"]');if(!b)return;
 const x=b.offsetLeft,max=nav.clientWidth;
 if(x<nav.scrollLeft||x+b.offsetWidth>max+nav.scrollLeft+1){
  const n=Math.max(1,Math.round(max/(b.offsetWidth+12))),idx=liveIds().indexOf(S.current);
  const first=nav.children[Math.floor(idx/n)*n];
  nav.scrollTo({left:first.offsetLeft,behavior:animate&&!reduce.matches&&!S.still?'smooth':'instant'})
 }
}
export function step(dir){
 const ids=liveIds();if(!ids.length)return;
 const idx=(ids.indexOf(S.current)+dir+ids.length)%ids.length;
 selectItem(ids[idx],dir);
}
export async function selectItem(id,dir){
 if(!liveIds().includes(id)||dir&&id===S.current)return;
 S.current=id;const p=S.items[id],ids=liveIds();
 pauseFilm();document.body.dataset.product=id;
 const stage=$('#stage');
 function closePrevious(){clearProduct();$('#more').replaceChildren();delete $('#more').dataset.loaded}
 $('.logo').href='#home/'+id;
 closePrevious();const pending=p.status==='planned',info=p.edition||label(id);
 stage.innerHTML='<article class="slide"><div class="description"><div class="type">'+art(id)+'<span>'+esc(p.kind)+'</span><i></i><span class="'+(pending?'pending':'')+'">'+esc(info)+'</span></div>'+
 '<h1>'+esc(p.name)+'</h1><p>'+esc(p.summary)+'</p><div class="actionbar">'+
 renderAction(id)+'<a class="'+(pending?'primary':'text-link')+'" href="#intro/'+id+'">'+(pending?'了解规划':'了解详情')+icon(pending?'right':'down')+'</a>'+
 '</div></div><div class="visual"><div aria-hidden="true" class="skeleton"></div></div></article>';
 S.themeHook();
 if(dir&&!reduce.matches&&!S.still)stage.firstElementChild.animate([{opacity:.15,transform:'translateX('+dir*66+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:390,easing:'cubic-bezier(.22,.72,.2,1)'});
 $('#pages').innerHTML='<b>'+String(ids.indexOf(id)+1).padStart(2,'0')+'</b><em>/</em>'+String(ids.length).padStart(2,'0');
 $$('.choices [data-slide]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.slide===id)));
 $$('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===(pending?'planned':'live'))));
 highlight(!!dir);
 if(dir){
   try{history.replaceState({current:id},'','/#home/'+id)}catch{if(location.hash!=='#home/'+id)location.hash='home/'+id}
   $('#spoken').textContent=p.name+'，'+info
 }
 return showProduct(id);
}
