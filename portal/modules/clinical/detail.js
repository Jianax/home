import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel tool-index"><div class="figure-top"><b>工具索引</b><small>临床工具集</small></div><div class="tool-lines">'+['合同计算器','物资计算器','例数估算','高脂餐谱','CTCAE 查询','MedDRA 浏览','实用网站'].map((n,i)=>'<span><em>0'+(i+1)+'</em>'+n+'</span>').join('')+'</div></div>';
}

export function body(){
  return '<section class="module-chapter stock"><div><span class="eyebrow">物资计算　 /　模拟项目</span>'+
    '<h2>每周期多采一次血，要多备几支管？</h2>'+
    '<p>32 人参加两个周期，每次采血使用一支管。示例假设每人完成两个周期，不含备用耗材。</p></div>'+
    '<div class="task-surface"><label for="counts">每周期采血点数 <strong id="point"></strong></label>'+
    '<input id="counts" type="range" min="12" max="28" value="20" step="1">'+
    '<div class="lab-tubes" aria-hidden="true">'+Array.from({length:28},()=>'<i></i>').join('')+'</div>'+
    '<output id="answer" for="counts"></output><div class="task-output" id="change" aria-live="polite"></div></div></section>';
}
export function mount(scope){
  const range=scope.querySelector('#counts');
  function update(){
    const n=range.valueAsNumber,diff=n-20;
    scope.querySelector('#point').textContent=n;
    scope.querySelector('#answer').textContent='32 × 2 × '+n+' = '+(64*n).toLocaleString('zh-CN')+' 支';
    scope.querySelector('#change').textContent=diff?'比每周期 20 个点'+(diff>0?'多 ':'少 ')+64*Math.abs(diff)+' 支。':'基准用量 1,280 支。每增加一个点，多备 64 支。';
    scope.querySelectorAll('.lab-tubes i').forEach((node,i)=>node.dataset.fill=i>=n?'off':i>=20?'added':'base');
  }
  range.oninput=update;update();
}
