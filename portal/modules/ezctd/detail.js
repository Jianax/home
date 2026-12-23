import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel binder"><div class="figure-top"><b>申报资料</b><small>规划示意</small></div><div class="binder-inner"><div><b>2.5　临床概述</b><b>2.7　临床总结</b><b>5　　 临床研究报告</b></div><div class="sample-pdf"><b>2.7　临床总结</b><i></i><i></i><i></i><em>PDF</em></div></div></div>';
}

export function body(){
  return '<section class="module-chapter dossier"><div><span class="eyebrow">申报资料目录　 /　待上线</span><h2>从一条目录项，找到对应的资料页</h2>'+
   '<p>拟把目录、PDF 原页和复核位置放在同一个视图。以下为虚构文档结构，未加载真实申报资料。</p></div>'+
   '<div class="task-surface"><ol><li>01　研究方案</li><li>02　研究报告<ol><li>2.1　研究设计</li><li aria-current="location">2.2　采集安排</li></ol></li><li>03　附录</li></ol>'+
   '<div class="doc-example"><small>示例文件　/　P. 12</small><h3>2.2　采集安排</h3><p>采样时间参见附表。</p><i></i><i></i><i></i></div></div></section>';
}
