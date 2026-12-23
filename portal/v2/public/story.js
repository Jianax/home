import {$,$$,S,root,header,icon,art,esc,button,mast,ids as liveIds,label,renderAction,reduce,pauseFilm} from './ui.js';
import {slot,visual,wirePlayer} from './media.js';
import {example,exhibit} from './catalog.js';
function supplies(){
 return '<section class="read-foot materials"><div><h2>核算物资</h2><p>在这个模拟项目中，32 人参加两个周期，每个采血点每人使用一支采血管。</p><label for="counts">每周期采血点数　<strong id="point"></strong></label><input type="range" id="counts" value="20" min="12" max="28" step="1"><output id="answer" for="counts"></output></div><div class="tube-viz"><div class="tube-count" aria-hidden="true">'+Array.from({length:28},(_,i)=>'<i style="--n:'+i+'"></i>').join('')+'</div><small>每个标记代表两个周期合计 64 支</small></div></section>'
}

export function detail(id){
 const item=S.items[id],plan=item.status==='planned',review=id==='review',slotInfo=slot(id);
 document.title=item.name+' · jclaw';document.body.dataset.product=id;mast('detail');
 const first='<div class="type">'+art(id)+'<span>'+item.kind+'</span><i></i><span class="'+(plan?'pending':'')+'">'+(item.edition||label(id))+'</span></div>';
 const cta=renderAction(id);
 const artTop=visual(id,exhibit),visualBox='<div class="visual">'+artTop+'</div>';
 const steps=item.steps.map(([t,d],i)=>'<button data-part="'+i+'"><span>0'+(i+1)+'</span><b>'+t+'</b><small>'+d+'</small></button>').join('');
 const guide='<div class="guideHeading">'+first+'<h1>'+item.name+'</h1><p>'+esc(item.summary)+'</p></div>';
 const hero=review?'':'<section class="intro"><div class="description">'+guide+'<div class="actionbar">'+cta+'<button class="text-link" data-do="jump:walk">'+(plan?'查看规划':'查看流程')+icon('down')+'</button></div></div>'+visualBox+'</section>';
 const tag=review?guide:'<div class="subheading"><span>'+item.name+'</span><h2>'+(plan?'规划流程':'使用流程')+'</h2></div>';
 const walk='<section id="walk" class="reader"><div class="sticky"><div class="explainer">'+tag+'<div class="steps">'+steps+'</div><div class="actionbar">'+(review?cta:'')+'<button data-do="jump:usage" class="text-link">'+(review?'版本与说明':'使用说明')+icon('down')+'</button></div></div>'+
 (review?example():'<div class="story-object" data-phase="0">'+exhibit(id)+'<div class="cap" aria-live="polite"></div></div>')+'</div></section>';
 let extra='';
 if(review&&(slotInfo.image||slotInfo.video))extra='<section class="intro"><h2>产品介绍</h2>'+visualBox+'</section>';
 if(slotInfo.image&&slotInfo.video)extra+='<section class="extra-img"><img src="'+esc(slotInfo.image)+'" alt="'+esc(slotInfo.alt||item.name+'介绍图')+'"><p>'+esc(slotInfo.alt)+'</p></section>';
 const version=review?'<details class="release"><summary>更新记录</summary><p>v3.3.58　预览版 · 2026-12-20</p><p>修复审核意见中负向数值的误识别。此处展示历史版本说明，不提供公开安装包。</p><p>v3.3.50　历史预览版 · 2026-12-03</p></details>':'';
 const end='<section class="read-foot" id="usage"><div><h2>'+(review?'使用与更新':plan?'规划范围':'使用说明')+'</h2><p>'+item.limit+'</p>'+cta+'</div><div class="io">'+
 '<div><span>'+(plan?'预计输入':'准备')+'</span><b>'+item.input+'</b></div><div><span>'+(plan?'预计输出':'获得')+'</span><b>'+item.output+'</b></div>'+version+'</div></section>';
 const ids=Object.keys(S.items),next=ids[(ids.indexOf(id)+1)%ids.length];
 root.innerHTML='<div class="shell detail">'+hero+walk+extra+(id==='clinical'?supplies():'')+end+'<footer>'+button('back',icon('left')+(history.state?.source==='catalog'?'返回目录':'返回首页'),'text-link')+(next&&next!==id?'<a class="text-link" href="#intro/'+next+'">下一项　'+S.items[next].name+icon('right')+'</a>':'')+'</footer></div>';
 wirePlayer(root,exhibit);
 if($('#counts')){
  const range=$('#counts');range.oninput=()=>{const n=Number(range.value);$('#point').textContent=n;$('#answer').textContent='32 × 2 × '+n+' = '+(64*n).toLocaleString('zh-CN')+' 支';$$('.tube-count i').forEach((b,i)=>b.classList.toggle('on',i<n))};range.oninput()
 }
 const zone=$('.reader'),pinned=$('.sticky'),paper=$('.reader .modelpaper'),stepsUI=$$('.steps button'),artwork=$('.story-object');
 const small=matchMedia('(max-width:900px),(max-height:630px),(prefers-reduced-motion:reduce)');
 const offset=()=>zone.getBoundingClientRect().top+scrollY-header.offsetHeight;
 const height=()=>Math.max(1,zone.offsetHeight-pinned.offsetHeight);
 let chosen=-1;
 function paint(){
  const u=Math.min(1,Math.max(0,(scrollY-offset())/height()));
  const part=small.matches||S.still?-1:u<.27?0:u<.7?1:2;
  if(chosen!==part||!zone.dataset.mode){
   zone.dataset.mode=part<0?'static':'scroll';chosen=part;
   stepsUI.forEach((b,i)=>{b.disabled=part<0;b.setAttribute('aria-current',String(i===part))});
   if(artwork){
    artwork.dataset.phase=part;
    artwork.querySelector('.cap').textContent=part<0?item.stage:'0'+(part+1)+'　'+item.steps[part][0];
    const content=[...artwork.querySelectorAll('.evidence>div,.gantt>div,.sources>div,.binder-inner>div:first-child b,.compose>div:first-child b,.tool-lines span')];
    content.forEach((el,n)=>el.classList.toggle('inactive',part>=0&&Math.floor(3*n/content.length)!==part));
   }
  }
  if(paper){paper.style.setProperty('--s',part<0?1:Math.max(0,Math.min(1,(u-.08)/.32)));paper.style.setProperty('--c',part<0?1:Math.max(0,Math.min(1,(u-.58)/.27)))}
  if(artwork)artwork.style.setProperty('--progress',part<0?1:u);
 }
 function updateMode(){zone.classList.toggle('quiet',small.matches||S.still);paint()}
 stepsUI.forEach((b,i)=>b.onclick=()=>window.scrollTo({top:offset()+height()*[0,.48,.95][i],behavior:reduce.matches||S.still?'instant':'smooth'}));
 small.addEventListener('change',updateMode);window.addEventListener('resize',updateMode);window.addEventListener('scroll',paint,{passive:true});updateMode();let frame=requestAnimationFrame(updateMode);
 S.leave=()=>{cancelAnimationFrame(frame);small.removeEventListener('change',updateMode);window.removeEventListener('resize',updateMode);window.removeEventListener('scroll',paint)}
}
