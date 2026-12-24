import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel tool-index"><div class="figure-top"><b>工具索引</b><small>临床工具集</small></div><div class="tool-lines">'+['合同计算器','物资计算器','例数估算','高脂餐谱','CTCAE 查询','MedDRA 浏览','实用网站'].map((n,i)=>'<span><em>0'+(i+1)+'</em>'+n+'</span>').join('')+'</div></div>';
}
