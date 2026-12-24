const findings=[
 {title:'附表引用',loc:'正文 §3.2',text:'各周期计划采样时间详见 <mark>表 3</mark>。',source:'定稿目录 · 附表索引',evidence:'表 3　试验流程<br><mark>表 4　计划采样时间</mark>',note:'正文引用表 3，定稿目录将计划采样时间列为表 4。复核表题与编号。',owner:'医学撰写'},
 {title:'例数核对',loc:'正文 §10.1',text:'随机入组 32 人，其中 <mark>31 人</mark>完成两周期。',source:'受试者处置表 · 第 1 页',evidence:'随机入组 32 人<br>完成两周期 <mark>30 人</mark>，提前退出 2 人',note:'完成两周期人数分别为 31 和 30，需核实处置清单与统计口径。',owner:'统计复核'},
 {title:'分析集口径',loc:'摘要 · 受试者',text:'共有 <mark>32 人</mark>随机入组。',source:'统计报告 §5 · 分析集',evidence:'随机入组 32 人<br>纳入药代参数分析集 <mark>30 人</mark>',note:'随机入组人数与分析集人数口径不同。对应的入组人数均为 32。',owner:'医学复核'},
 {title:'版本依据',loc:'正文 §6.1',text:'执行方案为 <mark>V2.0</mark>。',source:'资料清单 · 方案文件',evidence:'方案 V1.0　归档版<br>方案 V2.0　<mark>签批页未提供</mark>',note:'清单缺少 V2.0 签批页，需补充依据后再判断实际执行版本。',owner:'项目负责人'}
];
const statuses=['修改','建议','优化','无需修改','待复核'];
export function buildNotes(picks){
 return findings.map((f,i)=>`${i+1}. ${picks[i]||'未处理'} · ${f.title} · ${f.owner}\n${f.loc} ↔ ${f.source}\n${f.note}`).join('\n\n');
}
export function mount(host,{signal}){
 let pos=0,picks=[];
 function render(){
  const f=findings[pos],n=picks.filter(Boolean).length;
  host.innerHTML=`<div class="lab-title"><h2>报告与来源核对</h2><span>已标记 ${n} / 4　<button data-reset>重新审核</button></span></div>
   <div class="lab-grid compare"><div class="queue">${findings.map((item,i)=>`<button data-index="${i}" aria-pressed="${i===pos}"><b>0${i+1}　${item.title}</b><span>${picks[i]||'未处理'}</span></button>`).join('')}
    <button data-index="4" aria-pressed="${pos===4}">汇总意见 · ${n}</button></div>
   <div>${f?`<div class="sheets"><section><small>报告原文</small><h3>${f.loc}</h3><p>${f.text}</p></section>
   <section><small>支持资料</small><h3>${f.source}</h3><p>${f.evidence}</p></section></div>
   <div class="lab-line"><b>复核人 · ${f.owner}</b><span>${picks[pos]?'当前标记 · '+picks[pos]:'请选择处理方式'}</span></div>
   <div class="lab-buttons">${statuses.map((v,i)=>`<button data-decision="${i}" aria-pressed="${picks[pos]===v}">${v}</button>`).join('')}</div>
   <p class="note" aria-live="polite">${picks[pos]?f.note:'对照原文和依据，区分真实差异、不同口径与资料缺失。每项只保留一个标记。'}</p>
   <div class="lab-title"><button data-index="${pos-1}" ${pos===0?'disabled':''}>上一项</button><button class="go" data-index="${pos+1}">${pos===3?'汇总意见':'下一项'} →</button></div>`:
   `<div class="lab-surface"><h3>虚构示例 · 复核清单</h3><p>${statuses.map(k=>k+' '+picks.filter(v=>v===k).length).join('　')}　未处理 ${4-n}</p><pre>${buildNotes(picks)}</pre><button data-export>导出示例清单</button></div>`}</div></div>
   <small>仅用于演练，不修改报告，不写入账户，不构成审核结论。</small>`;
 }
 host.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-export')){
    const url=URL.createObjectURL(new Blob(['\uFEFF虚构示例 · 非正式审核意见\n\n',buildNotes(picks)],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='虚构示例-报告复核清单.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);return;
  }
  if(b.hasAttribute('data-reset')){pos=0;picks=[]}
  if(b.dataset.index!==undefined)pos=+b.dataset.index;
  if(b.dataset.decision!==undefined)picks[pos]=statuses[+b.dataset.decision];
  render();
  if(e.detail===0)host.querySelector(b.dataset.decision!==undefined?'[data-decision="'+b.dataset.decision+'"]':'[data-index="'+pos+'"]')?.focus({preventScroll:true});
 },{signal});render();
}
