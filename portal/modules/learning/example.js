export const quiz=[
 {title:'核对事件',ask:'哪条记录能与计划中的事件直接比对？',options:['S07 · 第二周期 · 09:08','S07 · 第一周期 · 09:00','S17 · 第二周期 · 09:01'],answer:0,why:'先对照受试者编号、周期和事件。旁边两条时间更接近，但周期或编号不匹配。'},
 {title:'区分时间',ask:'按原始记录，实际执行较计划晚多久？',options:['15 分钟','8 分钟','7 分钟'],answer:1,why:'实际执行为 09:08，计划为 09:00。09:15 是录入时间，不能代替执行时间。'},
 {title:'整理交接',ask:'现有材料没有提供允许时间窗。哪条交接记录最合适？',options:['将原始记录时间改为 09:00','直接判为方案偏离','保留两处时间和出处，补查时间窗后交由负责人评估'],answer:2,why:'现有材料只能确认 8 分钟的差异。还需要对应版本的方案依据，不能据此直接作出结论。'}
];
export function mount(host,{signal}){
 let i=0,answers=[];
 function draw(){
  const q=quiz[i],score=answers.filter((a,j)=>a===quiz[j].answer).length;
  const answered=answers[i]!==undefined,ok=answered&&answers[i]===q?.answer;
  host.innerHTML=`<div class="lab-title"><h2>原始记录复核实训</h2><button data-restart>重新练习</button></div>
  <div class="track">${quiz.map((p,j)=>`<div class="${j===i?'current':answers[j]===undefined?'':'complete'}">0${j+1}　${p.title}</div>`).join('')}</div>
  ${q?`<div class="lab-grid"><div class="lab-surface records"><h3>案例材料 · S07</h3>
    <div class="lab-line"><b>计划单 §2</b><span>第二周期 · 访视 A</span></div>
    <div class="event"><strong>09:00</strong><span>计划执行</span></div>
    <div class="lab-line"><b>原始记录 · 第 6 页</b></div>
    <div class="event"><strong>09:08</strong><span>S07 · 第二周期 · 访视 A</span></div>
    <div class="event"><strong>09:15</strong><span>同一事件录入系统</span></div>
    <small>仅有计划单和原始记录节选，未附时间窗说明。</small></div>
    <div><small>第 ${i+1} / 3 题 · 单选</small><h3>${q.ask}</h3>
    <div class="options">${q.options.map((o,j)=>`<button data-answer="${j}" aria-pressed="${answers[i]===j}" ${answered?'disabled':''}><b>${'ABC'[j]}</b>${o}</button>`).join('')}</div>
    <div aria-live="polite">${answered?`<p><strong>${ok?'回答正确':'再对照一下材料 · 参考答案 '+ 'ABC'[q.answer]}</strong>　${q.why}</p><button data-next class="go">${i===2?'查看回顾':'下一题'} →</button>`:''}</div></div></div>`:
    `<div class="lab-surface"><h3>本次回顾 · 答对 ${score} / 3 题</h3>${quiz.map((item,j)=>`<div class="lab-line"><b>0${j+1}　${item.title}</b><span>你的选择 ${'ABC'[answers[j]]} · 参考答案 ${'ABC'[item.answer]}</span></div><p>${item.why}</p>`).join('')}</div>`}
   <small>模拟课程 · 练习只在本页进行，不计入正式培训记录。</small>`;
 }
 host.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-restart')){i=0;answers=[]}
  else if(b.hasAttribute('data-next')&&answers[i]!==undefined)i++;
  else if(b.dataset.answer!==undefined&&answers[i]===undefined)answers[i]=+b.dataset.answer;
  draw();
  if(!e.detail)host.querySelector('[data-next],[data-answer]')?.focus({preventScroll:true});
 },{signal});draw();
}
