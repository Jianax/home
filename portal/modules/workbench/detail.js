import {icon,esc} from '/v2/ui.js';
export function hero(){
 const grid=Array.from({length:5},(_,i)=>'<path d="M40 '+(25+52*i)+'H568"/>').join('');
 return '<div class="plot demo-panel"><div class="figure-top"><b>药时曲线</b><small>模拟数据</small></div><svg viewBox="0 0 600 275" role="img" aria-label="两条模拟浓度随时间先升后降的曲线"><g stroke="#d9e4e8" stroke-dasharray="3 5">'+grid+'</g><path d="M40 233 C71 230 76 33 132 33 S209 198 565 220 L565 233Z" fill="url(#area)"/><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#179594" stop-opacity=".27"/><stop offset="1" stop-color="#179594" stop-opacity=".01"/></linearGradient></defs><g fill="none" stroke-width="4.2" stroke-linecap="round" class="traces"><path stroke="#087b79" d="M40 233 C71 230 76 33 132 33 S209 198 565 220"/><path stroke="#c85b27" d="M40 233C65 233 84 60 151 60S254 182 565 215"/></g><g font-size="14" fill="#506b79" text-anchor="middle">'+Array.from({length:7},(_,i)=>'<text x="'+(40+i*87.5)+'" y="259">'+i*4+' h</text>').join('')+'</g></svg><div class="legend"><span>试验制剂</span><span>参比制剂</span></div></div>';
}


const points=[[0,0,0],[1,42,35],[2,78,70],[4,54,59],[6,33,37],[8,21,19],[12,8,9]];
const xy=(r,k)=>[30+r[0]*42,194-r[k]*2];
const dataset=k=>points.map(row=>xy(row,k).join(',')).join(' ');
export function body(){
  const graph='<svg viewBox="0 0 570 220" role="img" aria-label="模拟血药浓度随时间变化，实线为试验制剂，虚线为参比制剂">'+
    [34,74,114,154,194].map(y=>'<path d="M30 '+y+'h504" stroke="var(--fine)"/>').join('')+
    [1,2].map(k=>'<polyline class="group-'+k+'" points="'+dataset(k)+'" fill="none" stroke-width="3.5"/>').join('')+
    '<line id="cross" y1="20" y2="198" stroke="var(--muted)"/>'+[1,2].map(k=>'<circle class="group-'+k+'" r="6" fill="var(--paper,#fff)" stroke-width="4"/>').join('')+
    points.map(row=>'<text x="'+xy(row,1)[0]+'" y="213" text-anchor="middle" fill="var(--muted)" font-size="13">'+row[0]+' h</text>').join('')+'</svg>';
  return '<section class="module-chapter kinetics"><div><span class="eyebrow">浓度记录　 /　虚构数据</span><h2>曲线上的点，来自哪一行记录？</h2>'+
    '<p>选择一个采样时间，同时核对两组浓度。这里比较的是示例记录，不用于判断生物等效性。</p></div><div class="task-surface">'+graph+
    '<div class="task-tabs">'+points.map(([t],i)=>'<button data-time="'+i+'">'+t+' h</button>').join('')+'</div>'+
    '<div class="task-output" aria-live="polite"></div></div></section>';
}
export function mount(scope){
  const buttons=Array.from(scope.querySelectorAll('[data-time]'));
  function pick(i){
    const row=points[i],x=xy(row,1)[0],line=scope.querySelector('#cross');
    line.setAttribute('x1',x);line.setAttribute('x2',x);
    scope.querySelectorAll('circle').forEach((c,j)=>{c.setAttribute('cx',x);c.setAttribute('cy',xy(row,j+1)[1])});
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    scope.querySelector('.task-output').innerHTML='<strong>'+row[0]+' h</strong><span>试验制剂　'+row[1]+' ng/mL</span><span>参比制剂　'+row[2]+' ng/mL</span>';
  }
  buttons.forEach((b,i)=>b.onclick=()=>pick(i));pick(2);
}
