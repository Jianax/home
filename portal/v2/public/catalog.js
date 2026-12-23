import {$,$$,S,root,header,icon,art,esc,button,mast,ids as liveIds,label,renderAction,reduce,pauseFilm} from './ui.js';
import {slot,visual,wirePlayer} from './media.js';
import {ambient} from './light.js';
function plot(){
 const grid=Array.from({length:5},(_,i)=>'<path d="M40 '+(25+52*i)+'H568"/>').join('');
 return '<div class="plot demo-panel"><div class="figure-top"><b>药时曲线</b><small>模拟数据</small></div><svg viewBox="0 0 600 275" role="img" aria-label="两条模拟浓度随时间先升后降的曲线"><g stroke="#d9e4e8" stroke-dasharray="3 5">'+grid+'</g><path d="M40 233 C71 230 76 33 132 33 S209 198 565 220 L565 233Z" fill="url(#area)"/><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#179594" stop-opacity=".27"/><stop offset="1" stop-color="#179594" stop-opacity=".01"/></linearGradient></defs><g fill="none" stroke-width="4.2" stroke-linecap="round" class="traces"><path stroke="#087b79" d="M40 233 C71 230 76 33 132 33 S209 198 565 220"/><path stroke="#c85b27" d="M40 233C65 233 84 60 151 60S254 182 565 215"/></g><g font-size="14" fill="#506b79" text-anchor="middle">'+Array.from({length:7},(_,i)=>'<text x="'+(40+i*87.5)+'" y="259">'+i*4+' h</text>').join('')+'</g></svg><div class="legend"><span>试验制剂</span><span>参比制剂</span></div></div>';
}
function academy(){
 return '<div class="demo-panel academy"><div class="figure-top"><b>临床研究证据链</b><small>学习示例</small></div><div class="evidence">'+['原始记录','试验实施','一致性核查'].map((x,i)=>'<div><div class="academyArt a'+i+'">'+icon(['book','layers','check'][i])+'</div><strong>'+x+'</strong></div>').join('')+'</div></div>'
}
export function example(){
 return '<div class="modelpaper"><div class="paper bodycopy"><span class="folio">虚构示例</span><h3>研究报告 · 正文</h3><h4>3　研究方法</h4><div class="doclines"></div><h4>3.2　样品采集</h4><p>计划采样时间见 <mark>表 3</mark>。</p><div class="doclines"></div></div>'+
 '<div class="paper tabcopy"><small>附表</small><h4><mark>表 4</mark>　计划采样时间</h4><table><thead><tr><th>序号</th><th>采样时间</th><th>样本类型</th></tr></thead><tbody>'+['给药前','给药后 0.25 h','给药后 0.5 h','给药后 1 h'].map((s,i)=>'<tr><td>0'+(i+1)+'</td><td>'+s+'</td><td>血浆</td></tr>').join('')+'</tbody></table></div>'+
 '<div class="advice"><b>'+icon('check')+'待核对 · 研究报告 3.2</b><p>正文指向表 3，附表标题为表 4。请核对引用和表号，确认后再修订。</p></div></div>'
}
export function exhibit(id){
 if(id==='workbench')return plot();
 if(id==='review')return example();
 if(id==='learning')return academy();
 if(id==='linxu')return '<div class="demo-panel timeline"><div class="figure-top"><b>项目进度计划</b><small>规划示意</small></div><div class="gantt">'+['项目启动','现场执行','数据核查','交付验收'].map((x,i)=>'<div><span>'+x+'</span><div><b style="left:'+i*22+'%;width:'+([24,42,30,31][i])+'%"></b></div></div>').join('')+'</div></div>';
 if(id==='writing')return '<div class="demo-panel manuscript"><div class="figure-top"><b>临床申报分册</b><small>规划示意</small></div><div class="compose"><div><small>来源</small><b>研究方案</b><b>总结报告</b><b>既往定稿</b></div>'+icon('right')+'<div><small>临床部分</small><strong>2.7.1</strong><span>生物药剂学研究总结</span><i></i></div></div></div>';
 if(id==='ezctd')return '<div class="demo-panel binder"><div class="figure-top"><b>申报资料</b><small>规划示意</small></div><div class="binder-inner"><div><b>2.5　临床概述</b><b>2.7　临床总结</b><b>5　　 临床研究报告</b></div><div class="sample-pdf"><b>2.7　临床总结</b><i></i><i></i><i></i><em>PDF</em></div></div></div>';
 if(id==='matrix')return '<div class="demo-panel discovery"><div class="figure-top"><b>药品信息检索</b><small>规划示意</small></div><div class="query-visual">'+icon('search')+'通用名　／　剂型　／　地区</div><div class="sources">'+['监管文件','说明书','公开文献'].map((n,i)=>'<div>'+icon(['layers','book','copy'][i])+n+'</div>').join('')+'</div></div>';
 return '<div class="demo-panel tool-index"><div class="figure-top"><b>工具索引</b><small>临床工具集</small></div><div class="tool-lines">'+['合同计算器','物资计算器','例数估算','高脂餐谱','CTCAE 查询','MedDRA 浏览','实用网站'].map((n,i)=>'<span><em>0'+(i+1)+'</em>'+n+'</span>').join('')+'</div></div>';
}
export function overview(){
 const ids=liveIds();if(!ids.includes(S.current))S.current=ids[0]||'clinical';
 document.title='jclaw · powered by pharmaxi';
 mast('home');
 root.innerHTML='<div class="shell launch"><section class="exhibit" aria-label="产品展示" aria-roledescription="轮播" tabindex="0"><div id="stage"></div></section>'+
 '<div class="rack"><div class="racktop">'+button('directory',icon('layers')+'全部产品','all')+'<div class="jump-groups" aria-label="快速定位产品组">'+['live','planned'].map(group=>{const planned=group==='planned',set=ids.filter(k=>(S.items[k].status==='planned')===planned);return set.length?'<button data-group="'+group+'" data-slide="'+set[0]+'">'+(planned?'待上线':'已开放')+' '+set.length+'</button>':''}).join('')+'</div><span class="rule"></span><div class="advance"><span id="pages"></span>'+
 '<button data-step="-1" aria-label="上一项">'+icon('left')+'</button><button data-step="1" aria-label="下一项">'+icon('right')+'</button></div></div>'+
 '<nav class="choices" aria-label="选择产品">'+ids.map(id=>'<button data-slide="'+id+'">'+art(id)+'<span><strong>'+S.items[id].name+'</strong><small>'+(S.items[id].status==='planned'?'待上线 · ':'')+S.items[id].short+'</small></span></button>').join('')+'</nav></div></div>'+
 '<button id="motion"></button><div class="sr" role="status" id="spoken"></div>';
 const tidy=ambient($('#light'),$('#motion'),reduce);
 if(ids.length<2)$('.advance').hidden=true;
 if(!ids.length){$('#stage').innerHTML='<h1>暂无可展示的产品</h1><p>可稍后重试，或访问 JCLAW TV。</p>';S.leave=tidy;return}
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
 S.leave=()=>{ro.disconnect();tidy()};
 selectItem(S.current,0);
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
export function selectItem(id,dir){
 if(!liveIds().includes(id)||dir&&id===S.current)return;
 S.current=id;const p=S.items[id],ids=liveIds();
 pauseFilm();document.body.dataset.product=id;
 const stage=$('#stage');
 $('.logo').href='#home/'+id;
 const pending=p.status==='planned',info=p.edition||label(id);
 stage.innerHTML='<article class="slide"><div class="description"><div class="type">'+art(id)+'<span>'+esc(p.kind)+'</span><i></i><span class="'+(pending?'pending':'')+'">'+info+'</span></div>'+
 '<h1>'+p.name+'</h1><p>'+esc(p.summary)+'</p><div class="actionbar">'+
 (id==='review'?'<a href="#intro/review" class="primary">查看审核示例'+icon('right')+'</a>'+button(p.canDownload?'download:review':'apply:review',(p.canDownload?'下载与更新':'申请试用')+icon('arrow'),'text-link'):renderAction(id)+'<a class="'+(pending?'primary':'text-link')+'" href="#intro/'+id+'">'+(pending?'了解规划':'了解详情')+icon(pending?'right':'arrow')+'</a>')+
 '</div></div><div class="visual">'+visual(id,exhibit)+'</div></article>';
 wirePlayer(stage,exhibit);S.themeHook();
 if(dir&&!reduce.matches&&!S.still)stage.firstElementChild.animate([{opacity:.15,transform:'translateX('+dir*66+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:390,easing:'cubic-bezier(.22,.72,.2,1)'});
 $('#pages').innerHTML='<b>'+String(ids.indexOf(id)+1).padStart(2,'0')+'</b><em>/</em>'+String(ids.length).padStart(2,'0');
 $$('.choices [data-slide]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.slide===id)));
 $$('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===(pending?'planned':'live'))));
 highlight(!!dir);
 if(dir){
   try{history.replaceState({current:id},'','/#home/'+id)}catch{if(location.hash!=='#home/'+id)location.hash='home/'+id}
   $('#spoken').textContent=p.name+'，'+info
 }
}
