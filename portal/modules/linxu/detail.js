import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel timeline"><div class="figure-top"><b>项目进度计划</b><small>规划示意</small></div><div class="gantt">'+['项目启动','现场执行','数据核查','交付验收'].map((x,i)=>'<div><span>'+x+'</span><div><b style="left:'+i*22+'%;width:'+([24,42,30,31][i])+'%"></b></div></div>').join('')+'</div></div>';
}

export function body(){
  return '<section class="milestone"><span class="eyebrow">协作节点　 /　待上线</span><h2>一次移交，怎样才算完成？</h2>'+
    '<p class="module-note">计划把任务、完成条件和交接依据连起来。这里展示虚构节点，不反映任何项目的实际进度。</p>'+
    '<ol>'+[['准备材料','整理交付清单和版本。'],['复核','记录缺件和待确认的差异。'],['验收','核对回执与最终交接结果。']].map(([name,note],i)=>'<li><small>0'+(i+1)+'</small><h3>'+name+'</h3><p>'+note+'</p></li>').join('')+'</ol></section>';
}
