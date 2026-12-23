import {$,$$,S,root,esc,icon,tip,closeSheet,dialog} from './ui.js';
import {request,action,bind,safe,time,amount,alertBox,verify,expire} from './client.js';
import {queueFor} from './outbox.js';

const example='正文第 3.2 节引用表 3，附表标题为“表 4　计划采样时间”。请对照定稿目录，确认应修改正文引用还是附表编号。';
const uuid=()=>crypto.randomUUID();
const stamp=()=>Date.now();
const decode=bytes=>new TextDecoder().decode(bytes);
const help=text=>'<p class="form-help">'+text+'</p>';
const row=(...parts)=>'<div class="form-actions">'+parts.join('')+'</div>';
const statusNames={fresh:'已同步',pending:'待同步',busy:'同步中',failed:'同步失败',conflict:'版本冲突',local:'未保存'};
const blank=()=>({id:uuid(),revision:0,name:'',text:'',kind:'opinion'});

export async function mount(module){
 const product=S.items[module],api='modules/'+encodeURIComponent(module)+'/space/';
 const kinds=product?.workspace?.kinds;
 if(!product?.authorized||!Array.isArray(kinds)||!kinds.length)throw Error('Module unavailable');
 const owner=S.user.id,abort=new AbortController(),options={signal:abort.signal};
 let queue,active=blank(),pending=null,dirty=false,busy=false,stopped=false,items=[],retrying=false,latest=0;
 const valid=()=>!stopped&&S.user?.id===owner&&document.body.classList.contains('view-space');
 const stop=()=>{stopped=true;abort.abort();pending=null;queue=null;items=[];active=blank()};
 S.leave=stop;
 document.addEventListener('portal-private-close',stop,options);
 document.title='个人空间 · '+product.name;
 root.innerHTML='<section class="shell account-page space-page">'+
   '<div class="staff-split"><div><span class="eyebrow">'+esc(product.name)+'</span><h1>个人空间</h1></div>'+action('refresh-space',icon('log')+' 检查更新')+'</div>'+
   '<div class="storage-line" id="meter"></div>'+alertBox+
   '<div class="space-grid"><aside>'+row(action('new','新建意见',true),action('attach','保存附件'))+
   '<label class="space-search">'+icon('search')+'<input id="space-filter" type="search" placeholder="查找记录与附件" aria-label="查找记录与附件"></label>'+
   '<div id="space-list"></div></aside><section class="space-editor">'+
   '<div class="staff-split"><h2>复核意见</h2><span id="sync-state" aria-live="polite"></span></div>'+
   '<div id="sync-info" role="status"></div><section id="conflict" hidden></section>'+
   '<form class="portal-form" id="opinion"><label>标题<input required id="title" maxlength="100" placeholder="给这条意见命名"></label>'+
   '<label>正文<textarea required id="note" rows="8" maxlength="12000" placeholder="写下原文位置、发现的差异和待核实原因。"></textarea></label>'+
   '<small class="form-help">只保存你在这里明确选择的内容。请勿上传受试者信息、敏感项目资料或临床原件。</small>'+
   row('<button type="submit" class="primary">保存并同步</button>',action('history','历史版本'),action('example','填入虚构示例'))+'</form></section></div>'+
   '<div id="file-status" aria-live="polite"></div></section>';
 const meter=$('#meter'),title=$('#title'),note=$('#note'),list=$('#space-list'),filter=$('#space-filter'),msg=$('#sync-info'),state=$('#sync-state'),diff=$('#conflict');
 const editing=$('#opinion');
 editing.hidden=!kinds.includes('opinion');
 $('[data-task="new"]').hidden=editing.hidden;
 $('[data-task="attach"]').hidden=!kinds.includes('file');
 const mark=(name,reason='')=>{
   if(!valid())return;
   state.dataset.sync=name;state.textContent=statusNames[name];
   msg.textContent=reason;
   msg.hidden=!reason;
 };
 const fill=value=>{
   if(!valid())return;
   active=value;title.value=value.name||'';note.value=value.text||'';dirty=false;pending=null;
   diff.hidden=true;diff.replaceChildren();editing.querySelector('button[type=submit]').disabled=false;
   const history=$('[data-task="history"]');history.hidden=!value.revision;
   $('[data-task="example"]').hidden=module!=='review'||!!value.revision;
   mark(value.revision?'fresh':'local',value.revision?'第 '+value.revision+' 版 · '+time(value.modified):'');
   paintList();
 };
 function paintList(){
   const q=filter.value.trim().toLowerCase();
   const shown=items.filter(x=>x.name.toLowerCase().includes(q));
   list.innerHTML=shown.length?shown.map((x,i)=>{
     const inner='<b>'+esc(x.name)+'</b><small>'+(x.kind==='file'?'附件 · '+amount(x.bytes):'第 '+x.revision+' 版')+'　'+time(x.modified)+'</small>';
     return x.kind==='file'?'<a class="member-option" href="/api/portal/'+api+x.id+'" download>'+inner+'</a>':
       '<button class="member-option" aria-pressed="'+(active.id===x.id)+'" data-file="'+i+'">'+inner+'</button>';
   }).join(''):help(q?'没有匹配的记录。':'暂无记录。');
   $$('[data-file]').forEach(b=>b.onclick=safe(async()=>{
     if(dirty||pending){mark('pending','请先保存当前修改，或处理版本冲突。');return}
     const doc=await request(api+shown[Number(b.dataset.file)].id);
     if(valid()&&!dirty)fill(doc);
   }));
 }
 filter.oninput=paintList;
 async function refresh(select=false){
   const tick=++latest;
   const data=await request(api+'list');
   if(!valid()||tick!==latest)return;
   items=data.items;
   meter.innerHTML='<span>已用 <b>'+amount(data.used)+'</b></span><span>可用 <b>'+amount(data.remaining)+'</b></span>'+
     (data.reserved?'<span>预留 <b>'+amount(data.reserved)+'</b></span>':'')+'<span>最近同步　'+time(data.synced)+'</span>'+
     (data.quota?'':'<span>尚未配置容量，请联系站长。</span>');
   paintList();
   if(!dirty&&!pending&&!busy){
     const item=items.find(x=>x.id===active.id)||(select&&items.find(x=>x.kind==='opinion'));
     if(item&&item.revision!==active.revision){
       const doc=await request(api+item.id);
       if(valid()&&!dirty&&!pending&&tick===latest)fill(doc);
     }
   }
 }
 function changed(){
   dirty=true;mark('pending',navigator.onLine?'修改尚未保存。':'已离线。点击保存，可在恢复连接后继续。');
 }
 title.oninput=note.oninput=changed;
 bind('new',()=>{if(dirty||pending){tip('请先保存当前修改');return}fill(blank());title.focus()});
 bind('example',()=>{
   if(title.value||note.value){tip('请先保存当前内容，再新建示例');return}
   title.value='虚构示例 · 正文与附表的编号';note.value=example;changed();note.focus();
 });
 function editJob(){
   return {id:active.id,base:active.revision,kind:'opinion',name:title.value.trim(),owner,module,change:uuid(),at:stamp(),bytes:new TextEncoder().encode(note.value)};
 }
 function retain(job){
   pending=job;dirty=true;active={...active,id:job.id,revision:job.base};
   title.value=job.name;note.value=decode(job.bytes);
 }
 async function compare(job){
   const cloud=await request(api+job.id);
   if(!valid())return;
   retain(job);diff.hidden=false;
   mark('conflict','你的修改仍在编辑区。请核对后保留两份，或明确采用服务器版本。');
   diff.innerHTML='<div class="merge-columns"><div><h3>服务器版本 · '+cloud.revision+'</h3><b>'+esc(cloud.name)+'</b><pre>'+esc(cloud.text)+'</pre></div>'+
     '<div><h3>本机修改</h3><b>'+esc(job.name)+'</b><pre>'+esc(decode(job.bytes))+'</pre></div></div>'+
     row(action('save-copy','保留我的副本',true),action('accept','采用服务器版本'));
   bind('accept',()=>{
     dialog('采用服务器版本',help('确认后当前设备未同步的这条修改将被替换。')+row(action('cancel','继续比较'),action('yes','确认采用',true)));
     bind('cancel',closeSheet);
     bind('yes',async()=>{await queue.forget(job.change);closeSheet();fill(cloud);await refresh()});
   });
   bind('save-copy',async()=>{
     const current=editJob();
     const copy={...current,id:uuid(),base:0,name:current.name.slice(0,93)+'（副本）'};
     await queue.save(copy);await queue.forget(job.change);diff.hidden=true;pending=copy;
     await transmit(copy);
   });
 }
 const lock=flag=>{
   busy=flag;editing.querySelectorAll('input,textarea,button').forEach(el=>{el.disabled=flag});
   if(!flag&&!diff.hidden)editing.querySelector('button[type=submit]').disabled=true;
 };
 async function transmit(job){
   if(!valid()||busy||job.owner!==owner||job.module!==module)return false;
   const file=job.kind==='file';
   if(!navigator.onLine){mark('pending','修改已暂存在此设备。恢复网络后重试。');return false}
   lock(true);mark('busy',file?'正在传输已选附件…':'');
   try{
     const receipt=await request(api+job.id,undefined,{
       method:'PUT',body:job.bytes,signal:abort.signal,
       headers:{'Content-Type':'application/octet-stream','X-Title':encodeURIComponent(job.name),
         'X-Base-Revision':String(job.base),'X-Change-Id':job.change,'X-Workspace-Id':owner,'X-Kind':job.kind,'X-Consent':'save'}});
     if(!valid()||!receipt.revision||receipt.id!==job.id)return false;
     await queue.forget(job.change);
     if(!file)fill({...receipt,text:decode(job.bytes)});
     else{$('#file-status').textContent='附件已同步。';mark('fresh','附件已保存。')}
     await refresh();
     return true;
   }catch(error){
     if(!valid())return false;
     if(error.status===409&&error.data.revision&&!file){await compare(job);return false}
     if(error.status===401||error.status===403){await verify();return false}
     mark(error.status?'failed':'pending',error.status?error.message+' 修改仍保留在此设备，可重试。':'连接中断，恢复网络后将重试。');
     return false;
   }finally{if(valid())lock(false)}
 }
 async function save(){
   if(!diff.hidden||busy)return;
   const job=editJob();
   if(!job.name||!note.value.trim()){mark('failed','请补充标题和意见正文。');return}
   if(!queue){mark('failed','无法打开此账号的本机队列，输入仍保留，请检查浏览器存储权限。');return}
   const old=pending;
   try{
    if(old&&old.name===job.name&&decode(old.bytes)===note.value)job.change=old.change;
    await queue.save(job);
    if(old&&old.change!==job.change)await queue.forget(old.change);
   }catch{mark('failed','本机暂存失败，内容仍留在编辑区。请检查可用空间。');return}
   pending=job;await transmit(job);
 }
 editing.onsubmit=safe(save);
 async function resume(){
   if(!queue||!valid()||retrying||busy||!diff.hidden)return;
   retrying=true;
   try{
    for(const job of await queue.pending()){
     if(!valid())return;
     if(job.kind==='opinion'){
       if(dirty&&(!pending||pending.change!==job.change||note.value!==decode(job.bytes)||title.value!==job.name))continue;
       retain(job);
     }
     if(!await transmit(job))return;
    }
    if(valid()&&navigator.onLine)await refresh();
   }catch{if(valid())mark('failed','暂时无法恢复修改，请检查连接，原暂存仍保留。')}
   finally{retrying=false}
 }
 bind('refresh-space',resume);
 bind('attach',()=>{
   if(dirty||pending){tip('请先处理未保存的意见');return}
   dialog('保存到个人空间','<form id="attach" class="portal-form"><label>选择一个附件<input id="attachment" type="file" required></label>'+
     help('每次最多 8 MiB。同名文件会分别保存。请勿选择受试者信息、临床原件或敏感项目资料。')+
     '<label class="check-line"><input type="checkbox" required> 已核对文件，确认保存至本账户</label>'+alertBox+
     '<button class="primary" type="submit">确认保存附件</button></form>');
   $('#attach').onsubmit=safe(async()=>{
     const file=$('#attachment').files[0];
     if(!file||file.size<1||file.size>8*1024*1024||file.name.length>100)
       throw Object.assign(Error('请选择有效的非空文件，名称不超过 100 个字符。'),{status:400});
     const job={kind:'file',name:file.name,bytes:new Uint8Array(await file.arrayBuffer()),id:uuid(),change:uuid(),owner,module,at:stamp(),base:0};
     await queue.save(job);closeSheet();await transmit(job);
   });
 });
 bind('history',async()=>{
   const h=await request(api+active.id+'/history');
   dialog('历史版本','<div class="portal-form">'+h.items.map((p,i)=>'<div class="staff-row"><b>第 '+p.revision+' 版</b><small>'+time(p.modified)+'</small>'+action('read-v'+i,'查看此版')+'</div>').join('')+'</div>');
   h.items.forEach((p,i)=>bind('read-v'+i,async()=>{
     const old=await request(api+p.id+'/v/'+p.revision);
     dialog('第 '+p.revision+' 版','<pre class="saved-text">'+esc(old.text)+'</pre>'+row(action('restore-version','另存为副本',true)));
     bind('restore-version',async()=>{
       if(dirty||pending){tip('请先处理当前修改');return}
       const job={kind:'opinion',name:p.name.slice(0,90)+'（历史副本）',bytes:new TextEncoder().encode(old.text),id:uuid(),change:uuid(),owner,module,at:stamp(),base:0};
       await queue.save(job);closeSheet();retain(job);await transmit(job);
     });
   }));
 });
 window.addEventListener('offline',()=>{if(valid())mark('pending','设备离线。点击保存可保留修改，恢复后自动重试。')},options);
 window.addEventListener('online',resume,options);
 window.addEventListener('beforeunload',event=>{if(dirty&&(!pending||decode(pending.bytes)!==note.value||pending.name!==title.value)){event.preventDefault();event.returnValue=true}},options);
 window.addEventListener('focus',()=>{if(!dirty&&!busy&&!pending&&navigator.onLine)refresh().catch(()=>{})},options);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dirty&&navigator.onLine)resume()},options);
 fill(blank());
 try{
   queue=await queueFor(owner,module);
   await refresh(true);
   await resume();
 }catch(error){
   if(valid()){mark('failed',error.status?error.message:'无法读取暂存或账户状态，请重新加载。');lock(true)}
 }
}
