import {$,$$,S,root,esc,icon,art,dialog,closeSheet,tip,sheet} from '/v2/ui.js';
import {request,form,bind,opt,action,safe,time,amount,alertBox} from '/v2/client.js';

const titles={requests:'申请审核',accounts:'成员与会话',activity:'活动记录',publish:'页面与媒体',storage:'存储核对'};
const words={pending:'待审核',more:'需补充',approved:'已核准',rejected:'已拒绝',active:'已激活',disabled:'已停用'};
let permissions=Object.create(null);
let sender=null,delivery=null;
const moduleName=k=>S.items[k]?.name||k;
const api=(task,value)=>request('admin/'+task,value);
const hint=msg=>'<p class="form-help">'+msg+'</p>';
const row=(key,item)=>'<div class="staff-row"><span>'+key+'</span><b>'+item+'</b></div>';
const btns=(...actions)=>'<div class="form-actions">'+actions.join('')+'</div>';
const adminBox=()=>$('#desk');
const proofWarning='仅显示一次，请私下交付给已核实的本人。请勿截图、转发或写入工作记录。';
const verified='<label class="check-line"><input type="checkbox" id="verified" required> 已核实申请人和账号归属</label>';
const initial='<label>初始密码<input id="initial" type="password" autocomplete="new-password" required maxlength="256"></label>';
let tab='requests',focusUser,people=[],allScopes=[],generation=0,productId;
export async function mount(id){
  if(!S.user?.owner)return;
  if(id==='requests'){tab='requests';productId=null}
  else if(id){tab='publish';productId=id}
  document.title='站长后台 · jclaw';
  root.innerHTML='<section class="shell account-page"><div class="staff-split"><h1>站长后台</h1>'+action('refresh',icon('log')+' 刷新')+'</div>'+
    '<nav aria-label="管理栏目" class="staff-tabs">'+Object.entries(titles).map(([k,v])=>'<button data-panel="'+k+'">'+v+'</button>').join('')+'</nav>'+
    alertBox+'<section id="desk" aria-live="polite"></section></section>';
  bind('refresh',()=>load());
  $$('.staff-tabs button').forEach(b=>b.onclick=safe(()=>load(b.dataset.panel)));
  S.leave=()=>{generation++;people=[];sender=null;clearProof()};
  await load();
}
async function load(next=tab){
  const seq=++generation;
  tab=next;
  $$('.staff-tabs button').forEach(b=>b.setAttribute('aria-current',b.dataset.panel===next?'page':'false'));
  adminBox().innerHTML=hint('读取中…');
  $('.account-page .form-error').hidden=true;
  if(next==='storage'){
    const d=await api('storage');if(seq!==generation||!adminBox())return;
    adminBox().innerHTML='<h2>门户存储</h2>'+hint('核对时间 '+time(d.checkedAt)+'（北京时间）。统计包含历史版本，不显示私人文件名或正文。')+
      row('个人空间',amount(d.personalBytes))+row('运营素材',amount(d.mediaBytes))+
      row('有效上传预留',amount(d.reservedBytes))+row('过期预留',d.expired+' 项')+
      row(d.complete?'私有桶合计':'已检查对象',amount(d.storedBytes)+' · '+d.count+' 项')+
      (d.complete?row('记录缺少对应文件',d.missing+' 项')+row('未关联的文件',d.unreferenced+' 项')+row('大小不一致',d.mismatches+' 项'):
       hint('本次最多核对 '+d.limit+' 项，未完成全量比对，不能据此判断缺件。'))+
      hint('仅统计当前门户，不能据此推算整个 Cloudflare 账户的剩余额度。发现差异需人工核对，不会自动删除。');
    return;
  }
  if(next==='publish'){
    const editor=await import('/api/portal/admin/editor.js');
    if(seq===generation)await editor.mount(adminBox(),productId);
    return;
  }
  const accounts=await api('accounts');
  if(seq!==generation||!adminBox())return;
  people=accounts.accounts;allScopes=accounts.scopes;permissions=accounts.scopeLabels;
  delivery=accounts.delivery;
  sender=/^[a-zA-Z0-9._+-]+@gmail\.com$/i.test(accounts.sender||'')?accounts.sender:null;
  if(next==='accounts')showPeople();
  if(next==='requests'){
    const data=await api('requests');
    if(seq===generation&&adminBox())showReceipts(data.requests);
  }
  if(next==='activity')await activity(seq);
}
function clearProof(){
 const el=$('#one-use');if(el){el.value='';el.remove()}
}
function gmailCompose(name='',subject=''){
  const route=sender?new URL('https://mail.google.com/mail/u/'):null;
  if(route)route.search=new URLSearchParams({authuser:sender,view:'cm',fs:'1',tf:'1',...(name?{to:name,su:'JCLAW｜'+subject}:{})});
  return route;
}
function composeNotice(name,subject,text,proof=null,expires=0){
  const route=gmailCompose(name,subject);
  const message=proof?text+'\n\n'+proof+'\n\n链接仅可使用一次，有效至 '+time(expires)+'（北京时间）。若非本人申请，请忽略。':text;
  dialog('发送'+subject,'<div class="portal-form">'+
    '<div class="notice-address">'+row('发件人',esc(sender||'暂未配置'))+row('收件人',esc(name))+'</div>'+
    (proof?hint('一次性链接有效至 '+time(expires)+'。请只交付给上方邮箱。')+
      '<label>设置链接<input readonly id="one-use" autocomplete="off" type="password"></label>':'')+
    (route?hint('系统会复制正文并打开指定 Gmail。请核对发件人，粘贴正文后确认发送。'):'')+
    '<p id="delivery-status" class="form-help" role="status"></p>'+
    btns(route?action('mail','复制正文并打开 Gmail',true):'',action('select','复制正文'),action('done','关闭'))+
    '<textarea hidden id="manual-notice" rows="5" readonly aria-label="手动复制邮件正文"></textarea></div>');
  const out=$('#one-use'),manual=$('#manual-notice'),status=$('#delivery-status');
  if(out)out.value=proof;
  // Never send a settings URL or a requester's free text as part of Gmail navigation.
  const copy=async()=>{
    try{
      await navigator.clipboard.writeText(message);
      status.textContent='正文已复制。请粘贴至邮件，发送后替换剪贴板内容。';
      return true;
    }catch{
      manual.value=message;manual.hidden=false;manual.select();
      status.textContent='浏览器限制了自动复制，请手动复制正文后再打开 Gmail。';
      return false;
    }
  };
  const clean=()=>{manual.value='';manual.hidden=true;clearProof()};
  bind('select',copy,sheet);
  bind('mail',async()=>{
    if(!route)return;
    if(manual.hidden&&!await copy()){
      sheet.querySelector('[data-task="mail"]').textContent='已复制，打开 Gmail';return;
    }
    if(!sheet.open||!manual.isConnected)return;
    manual.hidden=true;
    const a=document.createElement('a');
    a.href=route.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';a.click();
    status.textContent='请在 Gmail 中核对发件邮箱、粘贴正文并确认发送。若浏览器阻止弹窗，请允许本次打开。';
  },sheet);
  bind('done',closeSheet,sheet);
  sheet.addEventListener('close',clean,{once:true});
}
function deliver(reply,name,ticket=null){
  if(reply.queued){closeSheet();tip('已加入自动发信队列');return}
  if(reply.purpose&&reply.proof){
    const link='https://www.jclaw.top/#'+reply.purpose+'/'+reply.proof;
    const setup=reply.purpose==='setup';
    const intro=setup?(ticket?'你申请的「'+moduleName(ticket.module)+'」已通过审核。':'')+'请打开以下链接设置首次登录密码。':'请打开以下链接重置登录密码。';
    return composeNotice(name,setup?'首次设置密码':'重置密码',intro,link,reply.expires);
  }
  if(!reply.proof){
    if(ticket&&name.includes('@')&&!reply.repeated){
      const words={more:'请回复邮件补充申请用途，方便站长继续审核。',approved:'申请已通过，请用现有邮箱和密码登录 https://www.jclaw.top/ 。',rejected:'本次申请暂未通过。如有需要，请联系站长。'};
      return composeNotice(name,'审核结果','「'+moduleName(ticket.module)+'」 · '+ticket.ref+'\n\n'+words[reply.status]);
    }
    closeSheet();tip('已处理');return;
  }
  dialog('请私下交付独立凭证','<div class="portal-form">'+hint(esc(name)+'　·　有效至 '+time(reply.expires)+'（北京时间）')+
    hint(proofWarning)+'<label>一次性激活凭证<input readonly id="one-use" autocomplete="off" type="password"></label>'+
    btns(action('select','显示并选中'),action('done','已妥善交付',true))+'</div>');
  const out=$('#one-use');out.value=reply.proof;
  bind('select',()=>{out.type='text';out.select()});
  bind('done',closeSheet);
  sheet.addEventListener('close',clearProof,{once:true});
  document.addEventListener('visibilitychange',()=>{out.type='password'},{once:true});
}
function showReceipts(items){
  const open=t=>t.status==='pending'||t.status==='more';
  let filter=items.some(open)?'open':'all';
  const size=items.filter(open).length;
  const source=t=>t.source==='site'?(t.notes?.[0]?.member?'站内 · 已登录':'站内 · 访客'):'邮件登记';
  adminBox().innerHTML='<div class="staff-split inbox-title"><h2>收到的申请</h2>'+
    '<button type="button" class="text-link" data-task="new" aria-label="登记收到的申请">'+icon('mail')+'登记邮件申请</button></div>'+
    (sender?'<a class="sender-note" href="'+esc(gmailCompose().href)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">发件账号　'+esc(sender)+icon('exit')+'</a>':'')+
    (delivery?hint((delivery.lastSeen&&Date.now()-delivery.lastSeen<600000?'自动发信已连接':'正在等待发信服务')+' · 待发 '+delivery.waiting+' · 需核对 '+delivery.problems):hint('自动发信未连接，需手动发送。'))+
    '<div class="inbox-tools"><div class="inbox-switch"><button data-bucket="open">待处理 '+size+'</button>'+
    '<button data-bucket="all">全部 '+items.length+'</button></div>'+
    '<label class="inbox-search">'+icon('search')+'<input id="find-application" type="search" placeholder="邮箱、产品或编号" aria-label="筛选申请"></label></div>'+
    '<div id="application-list" aria-live="polite"></div>';
  bind('new',receive);
  const query=$('#find-application');
  const paint=()=>{
    const key=query.value.trim().toLowerCase();
    $$('[data-bucket]').forEach(el=>el.setAttribute('aria-pressed',String(filter===el.dataset.bucket)));
    const visible=items.filter(t=>(filter==='all'||open(t))&&
      (!key||[t.username,moduleName(t.module),t.ref,...(t.notes||[]).map(n=>n.ref)].some(v=>v.toLowerCase().includes(key))));
    $('#application-list').innerHTML=visible.length?visible.map((t,i)=>{
      const note=t.notes?.[0],summary=note?.purpose||'请核对收到的申请邮件';
      return '<div class="staff-row inbox-item">'+art(t.module)+'<div class="inbox-card"><div class="inbox-person">'+
       '<b>'+esc(t.username)+'</b><span>'+esc(moduleName(t.module))+'</span></div>'+
       '<p>'+esc(summary)+'</p><small>'+[source(t),note?.team,time(t.changed),t.ref,t.notes?.length>1?t.notes.length+' 条说明':''].filter(Boolean).map(v=>v===t.ref?'<span>'+esc(v)+'</span>':esc(v)).join('　·　')+
       '</small></div><div class="inbox-action"><span data-state="'+esc(t.status)+'">'+words[t.status]+'</span>'+
       (open(t)?action('decide'+i,'查看申请'):action('read'+i,'查看详情'))+'</div></div>';
    }).join(''):'<div class="inbox-empty">'+icon('mail')+'<b>'+(key?'没有匹配的申请':size||items.length?'暂无待处理申请':'暂未收到申请')+'</b>'+
      hint(key?'换个关键词，或查看全部。':'网站提交的申请会出现在这里。收到备用邮件时，可用右上角的入口登记。')+'</div>';
    visible.forEach((t,i)=>{
      bind('decide'+i,()=>decide(t));
      bind('read'+i,()=>dialog(words[t.status],'<div class="portal-form">'+ticketDetails(t)+'</div>'));
    });
  };
  $$('[data-bucket]').forEach(b=>b.onclick=()=>{filter=b.dataset.bucket;paint()});
  query.oninput=paint;paint();
}
function ticketDetails(ticket){
  const notes=ticket.notes||[];
  return '<div class="ticket-meta">'+row('账号邮箱',esc(ticket.username))+row('申请产品',esc(moduleName(ticket.module)))+'</div>'+
    (notes.length?notes.map((n,i)=>{
      const data='<small>'+esc([n.member?'已登录':'访客申请',n.team,time(n.submitted)].filter(Boolean).join(' · '))+' · <span>'+esc(n.ref)+'</span></small><p>'+esc(n.purpose)+'</p>';
      return i?'<details class="ticket-note"><summary>'+esc(n.ref)+' · 较早的说明</summary>'+data+'</details>':'<div class="ticket-note">'+data+'</div>';
    }).join(''):hint('邮件登记 · '+esc(ticket.ref)+' · '+time(ticket.received)));
}
function receive(){
  const f=form('登记收到的申请',hint('只登记必要信息，请勿粘贴邮件正文或项目资料。')+
    '<label>邮件申请编号<input id="ref" required maxlength="19" placeholder="JC-…" autocomplete="off"></label>'+
    '<label>账号邮箱<input id="target" required inputmode="email" type="'+(S.user.name.includes('@')?'email':'text')+'" autocomplete="off" autocapitalize="none" maxlength="254"></label>'+
    '<label>申请产品<select id="target-module">'+Object.values(S.items).filter(x=>x.status==='member').map(p=>opt(p.id,p.name)).join('')+'</select></label>',
    '登记待审核');
  f.onsubmit=safe(async()=>{
    await api('receive',{ref:$('#ref').value.trim().toUpperCase(),username:$('#target').value,module:$('#target-module').value});
    closeSheet();await load();tip('已登记，等待审核');
  });
}
function decide(ticket){
  const match=people.find(p=>p.username===ticket.username);
  const scope=allScopes.find(s=>s.startsWith(ticket.module+':'));
  const f=form('审核申请',ticketDetails(ticket)+
    '<label>处理方式<select id="decision" required><option value="" selected disabled>请选择处理方式</option>'+opt('approved','核准所选权限')+opt('more','需补充')+opt('rejected','拒绝')+'</select></label>'+
    '<fieldset id="approve" hidden disabled>'+verified+
    (match?'<label class="check-line"><input id="match" type="checkbox" required> 明确关联已有账号 '+esc(match.username)+'，不重置密码</label>':
      ticket.username.includes('@')?'':initial)+
    '<label class="check-line"><input type="checkbox" required id="permission"> 授权 '+esc(permissions[scope])+'</label>'+
    hint(ticket.module==='review'?'仅授权审核意见空间，不含 Skill 下载。':'仅开通当前模块的门户权限。')+'</fieldset>','保存审核结果');
  $('#decision').onchange=e=>{$('#approve').hidden=$('#approve').disabled=e.target.value!=='approved'};
  f.onsubmit=safe(async()=>{
    const state=$('#decision').value;
    const body={id:ticket.id,state,revision:ticket.revision};
    if(state==='approved')Object.assign(body,{verified:$('#verified').checked,scopes:$('#permission').checked?[scope]:[],
      ...(match?{match:match.id}:$('#initial')?{initial:$('#initial').value}:{})});
    const result=await api('decision',body);
    f.reset();deliver(result,ticket.username,ticket);await load();
  });
}
function showPeople(){
  const user=people.find(p=>p.id===focusUser)||people.find(p=>!p.owner)||people[0];
  if(!user)return;
  adminBox().innerHTML='<div class="staff-grid"><aside><h2>账户</h2>'+
    people.map((p,i)=>'<button class="member-option" data-person="'+i+'" aria-pressed="'+(p.id===user.id)+'"><b>'+esc(p.username)+'</b><small>'+
    (p.owner?'唯一站长':p.status==='pending'?'待激活':words[p.status])+'　'+(p.resetRequested?'申请重置密码':p.sessions+' 个有效会话')+'</small></button>').join('')+
    '</aside><section><h2>'+esc(user.username)+'</h2>'+
    (user.resetRequested?row('请求重置密码',time(user.resetRequested)):'')+
    row('有效会话',user.sessions+' 个')+row('最近登录',time(user.lastLogin))+row('最近活动',time(user.lastActive))+
    row('设备概况',esc(user.devices||'—'))+row('已用 / 配额',amount(user.used)+' / '+(user.quota?amount(user.quota):'未配置'))+row('同步预留',amount(user.reserved))+
    hint('有效会话不代表正在操作。此处只提供必要摘要，无法浏览成员的私人文件。')+
    (user.owner?hint('已保护唯一站长身份。'):btns(
      user.status==='active'?action('grant','调整授权',true):'',
      action('quota','设置配额'),
      user.status!=='disabled'?action('recover',user.username.includes('@')?(user.status==='pending'?'重发设置链接':'重置密码'):'凭证找回'):'',
      action('status',user.status==='disabled'?'恢复账号':'停用账号')))+'</section></div>';
  $$('[data-person]').forEach(b=>b.onclick=()=>{focusUser=people[Number(b.dataset.person)].id;showPeople()});
  for(const k of ['grant','quota','status','recover'])bind(k,()=>editUser(user,k));
}
function editUser(u,k){
  const state=u.status==='disabled';
  const labels={status:state?'恢复账号':'停用账号',grant:'调整授权',quota:'设置配额',recover:u.username.includes('@')?'生成设置链接':'重置激活凭证'};
  const fields={
    quota:'<label>个人配额（MiB）<input type="number" id="quota" min="0" max="1048576" step="1" required value="'+Math.ceil(u.quota/1048576)+'"></label>'+hint('含历史版本。零表示暂停新增，保留原数据。请先核实存储与费用。'),
    status:hint(state?'恢复后需重新授予模块权限。':'所有有效会话和模块授权将失效，保留已有文件。'),
    grant:'<label>模块权限<select id="scope">'+allScopes.map(s=>opt(s,(u.scopes.includes(s)?'撤销　':'授予　')+permissions[s])).join('')+'</select></label>'+hint('只改变所选权限，撤销后下一次受限请求会被拒绝。'),
    recover:verified+(u.username.includes('@')?hint('之前的设置链接将失效。本人完成重置后，旧密码和已登录的会话才失效。'):initial+hint('现有会话和旧密码将立即失效。新凭证需单独、私下交付。'))
  };
  const f=form(labels[k]+' · '+esc(u.username),fields[k],'确认'+labels[k]);
  f.onsubmit=safe(async()=>{
    const body={id:u.id,revision:u.revision};
    if(k==='quota')body.bytes=$('#quota').valueAsNumber*1048576;
    if(k==='grant'){body.scope=$('#scope').value;body.enabled=!u.scopes.includes(body.scope)}
    if(k==='status')body.enabled=state;
    if(k==='recover'){body.verified=$('#verified').checked;if($('#initial'))body.initial=$('#initial').value}
    const result=await api(k,body);f.reset();deliver(result,u.username);await load();
  });
}
const verbs={
  apply:'站内申请',
  'password-request':'申请重置密码','password-reset':'已重置密码','mail-link-issued':'生成设置链接',
  'film-import':'站长授权导入影片',
  login:'登录',logout:'退出',activation:'首次核验',activated:'完成激活','owner-enrollment':'站长登记','owner-recovery':'站长找回',
  'password-change':'修改密码','view-info':'阅读产品介绍',receive:'登记邮件',more:'需补充',approved:'核准',rejected:'拒绝',
  grant:'授予权限',revoke:'撤销权限',disable:'停用',restore:'恢复',recover:'重发凭证',quota:'设置配额',
  'account-query':'查询成员','receipt-query':'查询申请','activity-query':'查询活动','storage-query':'核对存储',
  sync:'同步',download:'下载附件',publish:'发布',rollback:'回退',preview:'预览',upload:'上传素材'
};
async function activity(seq){
 const ids=new Map(people.map(p=>[p.id,p.username]));
 const resultText={ok:'成功',denied:'未通过',conflict:'版本冲突',expired:'会话失效',quota:'配额不足',failed:'失败'};
 adminBox().innerHTML='<form id="filters-activity" class="staff-filters">'+
   '<label>账户<select name="user">'+opt('','全部')+people.map(p=>opt(p.id,p.username)).join('')+'</select></label>'+
   '<label>模块<select name="module">'+opt('','全部')+Object.values(S.items).map(p=>opt(p.id,p.name)).join('')+'</select></label>'+
   '<label>时间<select name="hours">'+opt('','保留期内')+opt('1','最近一小时')+opt('24','最近一天')+opt('168','最近七天')+'</select></label>'+
   '<label>结果<select name="result">'+opt('','全部')+Object.entries(resultText).map(([k,v])=>opt(k,v)).join('')+'</select></label>'+
   '<button type="submit" class="primary">筛选</button></form><div id="audit-results"></div>';
 const query=async()=>{
   const params=new URLSearchParams(new FormData($('#filters-activity')));
   if(params.get('hours'))params.set('from',String(Date.now()-Number(params.get('hours'))*3600000));
   params.delete('hours');
   const data=await api('activity?'+params.toString());
   if(generation!==seq||!$('#audit-results'))return;
   $('#audit-results').innerHTML=hint('北京时间，保留 '+data.retention+' 天。最多显示最近 200 项。仅记录服务端收到的操作。')+
    '<div class="staff-table"><table><thead><tr><th>时间</th><th>操作者</th><th>对象</th><th>模块</th><th>动作</th><th>结果</th><th>关联</th></tr></thead><tbody>'+
    data.events.map(e=>'<tr>'+[time(e.at),ids.get(e.actor)||'—',ids.get(e.subject)||'—',moduleName(e.module)||'—',verbs[e.action]||e.action,
      resultText[e.result]||e.result,e.ref?(permissions[e.ref]||e.ref.slice(0,8)):'—'].map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 };
 $('#filters-activity').onsubmit=safe(query);await query();
}
