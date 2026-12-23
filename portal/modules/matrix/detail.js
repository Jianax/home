import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel discovery"><div class="figure-top"><b>药品信息检索</b><small>规划示意</small></div><div class="query-visual">'+icon('search')+'通用名　／　剂型　／　地区</div><div class="sources">'+['监管文件','说明书','公开文献'].map((n,i)=>'<div>'+icon(['layers','book','copy'][i])+n+'</div>').join('')+'</div></div>';
}

const records=[['公开说明书','适应范围与用法','以文件的批准版本为准'],['审评材料','研究背景与证据','核对文件发布日期和适用对象'],['登记信息','试验目的与状态','登记不代表结果已公布']];
export function body(){
  return '<section class="source-map"><span class="eyebrow">检索来源　 /　待上线</span><h2>同一条药品信息，要追溯到哪份材料？</h2>'+
   '<p class="module-note">以下仅是“示例药物 A”的来源索引规划，不连接药品数据库。</p>'+
   '<dl>'+records.map(([type,scope,note])=>'<div><dt>'+type+'</dt><dd>'+scope+'</dd><dd>'+note+'</dd></div>').join('')+'</dl></section>';
}
