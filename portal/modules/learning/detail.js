import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel academy"><div class="figure-top"><b>临床研究证据链</b><small>学习示例</small></div><div class="evidence">'+['原始记录','试验实施','一致性核查'].map((x,i)=>'<div><div class="academyArt a'+i+'">'+icon(['book','layers','check'][i])+'</div><strong>'+x+'</strong></div>').join('')+'</div></div>'
}


export function body(){
  return '<section class="lesson"><div class="eyebrow">课程片段　 /　模拟培训</div><h2>偏差记录写完，下一步看哪里？</h2>'+
    '<div class="lesson-grid"><div><p>你收到了一段关于原始记录的示例课程。本页只演示学习和回看，不会写入正式培训记录。</p>'+
    '<button class="primary" id="startLesson">查看片段 '+icon('right')+'</button></div>'+
    '<div class="task-surface" id="lessonBox" aria-live="polite"></div></div></section>';
}
export function mount(scope){
  const start=scope.querySelector('#startLesson'),box=scope.querySelector('#lessonBox');
  function view(n){
    const content=[
      ['收到课程','原始记录与复核 · 第一节','试着从一条事件记录中，找到判断是否偏离计划所需的依据。'],
      ['学习片段','场景 · 记录与计划不一致','先核对计划时间，再对照原始记录中的实际时间。保留差异与来源，交由负责人评估。'],
      ['本页回看','你刚刚查看了第一节','复核顺序　计划时间 → 实际记录 → 差异依据。正式考核与学习进度请进入培训平台查看。']
    ][n];
    box.innerHTML='<small>'+content[0]+'</small><h3>'+content[1]+'</h3><p>'+content[2]+'</p>';
    start.textContent=n===1?'查看回看记录':n===2?'重看片段':'查看片段';
    start.onclick=()=>view(n===1?2:1);
  }
  view(0);
}
