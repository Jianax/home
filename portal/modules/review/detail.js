import {icon,esc,renderAction,S,reduce,header} from '/v2/ui.js';
export function hero(){
 return '<div class="modelpaper"><div class="paper bodycopy"><span class="folio">虚构示例</span><h3>研究报告 · 正文</h3><h4>3　研究方法</h4><div class="doclines"></div><h4>3.2　样品采集</h4><p>计划采样时间见 <mark>表 3</mark>。</p><div class="doclines"></div></div>'+
 '<div class="paper tabcopy"><small>附表</small><h4><mark>表 4</mark>　计划采样时间</h4><table><thead><tr><th>序号</th><th>采样时间</th><th>样本类型</th></tr></thead><tbody>'+['给药前','给药后 0.25 h','给药后 0.5 h','给药后 1 h'].map((s,i)=>'<tr><td>0'+(i+1)+'</td><td>'+s+'</td><td>血浆</td></tr>').join('')+'</tbody></table></div>'+
 '<div class="advice"><b>'+icon('check')+'待核对 · 研究报告 3.2</b><p>正文指向表 3，附表标题为表 4。请核对引用和表号，确认后再修订。</p></div></div>'
}
export function body(item){
  const steps=item.steps.map(([name,explain],i)=>'<button data-part="'+i+'"><span>0'+(i+1)+'</span><b>'+esc(name)+'</b><small>'+esc(explain)+'</small></button>').join('');
  return '<section id="walk" class="reader"><div class="sticky"><div class="explainer">'+
    '<div class="eyebrow">虚构示例　 /　'+esc(item.edition)+'</div><h2>正文引用的表格，<br>找对了吗？</h2>'+
    '<div class="steps">'+steps+'</div><div class="actionbar">'+renderAction(item.id)+
    '<button data-do="jump:verification" class="text-link">查看意见'+icon('down')+'</button></div></div>'+hero()+'</div></section>'+
    '<section id="verification"><div><span class="eyebrow">人工复核　/　01</span><h2>一条意见，两处依据</h2></div>'+
    '<div><p>正文第 3.2 节引用<b>表 3</b>，附表标题为<b>表 4　计划采样时间</b>。请对照定稿目录，确认应修改正文引用还是附表编号。</p>'+
    '<div class="module-note">此例只定位差异。修改哪一处，由审核人员回到来源判断。</div>'+
    (item.authorized?'<button class="primary" data-do="work:review">保存为我的审核意见</button>':'')+
    '<details class="release"><summary>版本与获取方式</summary><p>'+esc(item.edition)+'。'+
    (item.canDownload?'可在授权范围内获取。':'安装包分发待接入，当前可阅读审核流程。')+'</p></details></div></section>';
}
export function mount(scope){
  const walk=scope.querySelector('#walk'),panel=walk.querySelector('.sticky'),paper=walk.querySelector('.modelpaper');
  const buttons=Array.from(walk.querySelectorAll('[data-part]'));
  const small=matchMedia('(max-width:900px),(max-height:630px),(prefers-reduced-motion:reduce)');
  const offset=()=>walk.getBoundingClientRect().top+scrollY-header.offsetHeight;
  const length=()=>Math.max(1,walk.offsetHeight-panel.offsetHeight);
  function paint(){
    const quiet=small.matches||S.still;
    walk.classList.toggle('quiet',quiet);
    const u=Math.min(1,Math.max(0,(scrollY-offset())/length()));
    const part=quiet?-1:u<.26?0:u<.7?1:2;
    walk.dataset.mode=quiet?'static':'scroll';
    buttons.forEach((b,i)=>{b.disabled=quiet;b.setAttribute('aria-current',String(i===part))});
    paper.style.setProperty('--s',quiet?1:Math.max(0,Math.min(1,(u-.08)/.32)));
    paper.style.setProperty('--c',quiet?1:Math.max(0,Math.min(1,(u-.58)/.27)));
  }
  buttons.forEach((b,i)=>b.onclick=()=>scrollTo({top:offset()+length()*[0,.48,.95][i],behavior:reduce.matches||S.still?'instant':'smooth'}));
  const dispose=new AbortController(),options={signal:dispose.signal,passive:true};
  window.addEventListener('scroll',paint,options);
  window.addEventListener('resize',paint,options);
  small.addEventListener('change',paint,options);
  const observer=new MutationObserver(paint);observer.observe(document.body,{attributeFilter:['class']});
  paint();
  return ()=>{dispose.abort();observer.disconnect()};
}
