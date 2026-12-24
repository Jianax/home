// Synthetic paired observations [nominal hour, T, R]. Never extrapolate.
export const trace=[
 [[0,0,0],[.5,24,15],[1,48,39],[2,83,71],[3,67,70],[4,54,59],[6,33,37],[8,21,19],[12,8,9]],
 [[0,0,0],[.5,11,18],[1,31,35],[2,59,66],[3,77,59],[4,64,48],[6,38,32],[8,19,17],[12,9,7]],
 [[0,0,0],[.5,43,30],[1,91,52],[2,71,80],[3,56,68],[4,40,46],[6,23,31],[8,12,22],[12,5,10]],
 [[0,0,0],[.5,17,13],[1,40,30],[2,74,64],[3,71,69],[4,55,54],[6,34,35],[8,20,19],[12,10,8]]
];
export function series(k,id){
 const rows=id<0?trace:[trace[id]];
 return rows[0].map(([t],i)=>[t,rows.reduce((s,a)=>s+a[i][k],0)/rows.length]);
}
export function metrics(s){
 let peak=-Infinity,time=0,area=0;
 s.forEach(([t,v],i)=>{
  if(v>peak){peak=v;time=t}
  if(i)area+=(v+s[i-1][1])*(t-s[i-1][0])/2;
 });
 return {peak,time,area};
}
const num=v=>Number(v.toFixed(2)).toLocaleString('zh-CN');
const ids=['S01','S02','S03','S04'];
export function mount(host,{signal}){
 let who=-1,at=3;
 function draw(){
  const t=trace[0][at][0],lines=[series(1,who),series(2,who)],x=h=>44+h*45,y=v=>229-v*2;
  const controls=['均值',...ids].map((a,i)=>`<button data-who="${i-1}" aria-pressed="${who===i-1}">${a}</button>`).join('');
  host.innerHTML=`<div class="lab-title"><h2>药时曲线与原始记录</h2><div class="lab-buttons">${controls}</div></div>
  <div class="lab-grid kinetics"><div class="lab-surface">
    <div class="lab-title"><b>${ids[who]||'4 人算术均值'} · ng/mL</b><span><i class="key-t"></i>试验 T　<i class="key-r"></i>参比 R</span></div>
    <svg viewBox="0 0 610 260" aria-label="虚构浓度曲线，点选时点查看对应记录" role="img">
      ${[0,25,50,75,100].map(v=>`<path d="M44 ${y(v)}H584" stroke="var(--lab-rule)"/><text x="33" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}
      ${[0,2,4,6,8,10,12].map(h=>`<text x="${x(h)}" y="252" text-anchor="middle">${h} h</text>`).join('')}
      <path d="M${x(t)} 18V229" stroke="currentColor" opacity=".5"/>
      ${lines.map((s,i)=>`<g stroke="var(${i?'--lab-gold':'--lab-accent'})" fill="none"><polyline stroke-width="3.6" stroke-linejoin="round" stroke-dasharray="${i?'8 5':'none'}" points="${s.map(([h,v])=>[x(h),y(v)].join(',')).join(' ')}"/>
      ${s.map(([h,v],j)=>`<circle r="${j===at?6:3}" fill="var(--lab-bg)" stroke-width="2.7" cx="${x(h)}" cy="${y(v)}"/>`).join('')}</g>`).join('')}
    </svg>
    <div class="lab-buttons times">${trace[0].map(([h],i)=>`<button data-time="${i}" aria-pressed="${i===at}">${h} h</button>`).join('')}</div>
    <div class="lab-line" aria-live="polite"><b>${t} h</b>${lines.map((s,i)=>`<strong>${i?'R':'T'}　${num(s[at][1])} ng/mL</strong>`).join('')}</div>
  </div>
  <div><h3>${t} h · 记录追溯</h3><small>点选编号查看该受试者的整条曲线。</small>
    <table><thead><tr><th>编号</th><th>T</th><th>R</th><th>T − R</th></tr></thead><tbody>${trace.map((rows,i)=>`<tr class="${i===who?'highlight':''}"><td><button data-who="${i}">${ids[i]}</button></td><td>${rows[at][1]}</td><td>${rows[at][2]}</td><td>${rows[at][1]-rows[at][2]}</td></tr>`).join('')}</tbody></table>
    <h3>${ids[who]||'均值曲线'} · 描述统计</h3>
    <table><thead><tr><th>制剂</th><th>峰值</th><th>峰时 h</th><th>面积 0–12 h</th></tr></thead><tbody>${lines.map((s,i)=>{const m=metrics(s);return `<tr><td>${i?'R':'T'}</td><td>${num(m.peak)}</td><td>${m.time}</td><td>${num(m.area)}</td></tr>`}).join('')}</tbody></table>
    <small>面积用线性梯形法计算，单位 ng·h/mL。均值曲线的峰值不等于个体峰值的平均数。本例不判断生物等效性。</small>
  </div></div>`;
 }
 host.addEventListener('click',e=>{
  const b=e.target.closest('button'),chart=e.target.closest('svg');
  if(chart){
   const px=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse()).x;
   const distance=i=>Math.abs(44+trace[0][i][0]*45-px);
   at=trace[0].reduce((best,r,i)=>distance(i)<distance(best)?i:best,0);
  }else if(b?.dataset.who!==undefined)who=+b.dataset.who;
  else if(b?.dataset.time!==undefined)at=+b.dataset.time;
  else return;
  const sel=b?.dataset.who!==undefined?'[data-who="'+who+'"]':'[data-time="'+at+'"]';
  draw();if(e.detail===0)host.querySelector(sel).focus({preventScroll:true});
 },{signal});draw();
}
