import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel manuscript"><div class="figure-top"><b>临床申报分册</b><small>规划示意</small></div><div class="compose"><div><small>来源</small><b>研究方案</b><b>总结报告</b><b>既往定稿</b></div>'+icon('right')+'<div><small>临床部分</small><strong>2.7.1</strong><span>生物药剂学研究总结</span><i></i></div></div></div>';
}

export function body(){
  return '<section class="module-chapter writing-example"><div><span class="eyebrow">撰写依据　 /　待上线</span><h2>写下一句话，怎样保留它的依据？</h2>'+
   '<p>规划先核对来源，再起草分册。这里展示原文与草稿的对应方式，未提供成稿下载或实际撰写服务。</p></div>'+
   '<div class="task-surface"><div class="source-quotes"><small>虚构方案 · 第 4 页</small><p>本研究计划设置两个周期。</p></div>'+
   '<div class="source-quotes"><small>示例草稿</small><p>研究计划包括<mark>两个周期</mark>。<sup>〔1〕</sup></p></div>'+
   '<div class="task-output">〔1〕回看方案第 4 页。实施情况仍需报告支持。</div></div></section>';
}
