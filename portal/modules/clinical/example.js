export function supplies({people,periods,points,loss,reserve,pack}){
  const attendance=Array.from({length:periods},(_,i)=>Math.max(0,people-loss*i));
  const base=attendance.reduce((sum,n)=>sum+n*points,0);
  const spare=Math.ceil(base*reserve/100);
  const boxes=Math.ceil((base+spare)/pack);
  return {attendance,base,spare,boxes,stock:boxes*pack};
}
const fmt=n=>n.toLocaleString('zh-CN');
const fields=[
 ['people','首周期人数',12,80,2,'人'],['periods','周期数',2,4,1,'期'],
 ['points','每人每周期采血点',10,32,1,'个'],['loss','每次换周期减少',0,4,1,'人'],
 ['reserve','额外备用',0,20,1,'%'],['pack','每盒规格',20,100,10,'支']
];
const defaults={people:32,periods:2,points:20,loss:0,reserve:5,pack:50};
export function mount(host,{signal}){
 const cfg={...defaults};let ref={...cfg};
 host.innerHTML=`<div class="lab-title"><h2>试验物资预算</h2><button data-reset>恢复初始值</button></div>
 <div class="lab-grid"><div><h3>调整模拟项目</h3>
 ${fields.map(([key,title,min,max,step,unit])=>`<label class="setting"><span>${title}</span><b data-value="${key}"></b><input type="range" aria-label="${title}" min="${min}" max="${max}" step="${step}" data-field="${key}" value="${cfg[key]}"></label>`).join('')}
 <small>每个采血点使用一支管。备用量按项目向上取整，再按整盒备货。</small></div>
 <div class="lab-surface"><div class="lab-title"><h3>各周期用量</h3><button data-add>增加一个采血点</button></div>
 <div data-report aria-live="polite"></div><div class="lab-buttons"><button data-save>设为比较基准</button><button data-switch>试算四周期</button></div></div></div>`;
 function update(){
  const data=supplies(cfg),original=supplies(ref),difference=data.boxes-original.boxes;
  for(const [key,,min,max,step,unit] of fields){
    host.querySelector('[data-field="'+key+'"]').value=cfg[key];
    host.querySelector('[data-value="'+key+'"]').textContent=cfg[key]+' '+unit;
  }
  host.querySelector('[data-add]').disabled=cfg.points>=32;
  host.querySelector('[data-report]').innerHTML=data.attendance.map((n,i)=>`<div class="period"><span>第 ${i+1} 期</span><div><i style="width:${100*n/cfg.people}%"></i></div><span>${n} 人 × ${cfg.points} = <b>${fmt(n*cfg.points)}</b> 支</span></div>`).join('')+
   `<div class="lab-line">基础用量 <output>${fmt(data.base)} 支</output></div>
    <div class="lab-line">另备 ${cfg.reserve}% <b>+ ${fmt(data.spare)} 支</b></div>
    <div class="lab-line">整盒备货 <strong>${fmt(data.boxes)} 盒 · ${fmt(data.stock)} 支</strong></div>
    <small>满足 ${fmt(data.base+data.spare)} 支后，余 ${data.stock-data.base-data.spare} 支。</small>
    <div class="comparison">基准 ${original.boxes} 盒，每盒 ${ref.pack} 支<br>${ref.pack!==cfg.pack?'规格已变，按支数比较':difference===0?'整盒数不变':(difference>0?'多备 ':'少备 ')+Math.abs(difference)+' 盒'} · 总支数变化 ${data.stock>original.stock?'+':''}${fmt(data.stock-original.stock)}</div>`;
 }
 host.addEventListener('input',e=>{if(e.target.dataset.field){cfg[e.target.dataset.field]=e.target.valueAsNumber;update()}},{signal});
 host.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-reset')){Object.assign(cfg,defaults);ref={...cfg}}
   if(b.hasAttribute('data-add'))cfg.points=Math.min(32,cfg.points+1);
   if(b.hasAttribute('data-save'))ref={...cfg};
   if(b.hasAttribute('data-switch'))Object.assign(cfg,{periods:4,loss:2});
   update();
 },{signal});update();
}
