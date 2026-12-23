import {$,$$,S,esc,icon,art,button,dialog,closeSheet,tip,sheet} from './ui.js';
import {request} from './client.js';
const mailbox='hello@jclaw.top';
const drafts=new Map();
let lastEmail='';
const current=()=>S.items[S.current];
const eligible=()=>Object.values(S.items).filter(p=>p.status==='member'&&p.requestable);
const accountButton=()=>S.connected?button('login','已有账号，登录','text-link'):'';
const safeRef=()=>crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();
const fresh=()=>({purpose:'',scenario:'single',team:'',email:lastEmail,ref:'JC-'+safeRef(),custom:null,subject:null,attempt:null});
const secondary=(id,title,cls='')=>'<button type="button" class="text-link '+cls+'" id="'+id+'">'+title+'</button>';

export function showAccount(){
  if(S.user)return menu();
  requestAccount(current()?.requestable?S.current:undefined);
}
export function requestAccount(id){
  const list=eligible();
  const product=list.find(p=>p.id===id)||(!id?list[0]:null);
  if(!product){
    if(S.user)return menu();
    dialog('申请权限','<p class="explain">暂时没有需要申请的模块。</p>'+accountButton());return;
  }
  const k=product.id;
  const d=drafts.get(k)||fresh();
  if(d.sent)return confirmation(product,d);
  drafts.set(k,d);
  const owner=S.user?.owner===true;
  const logged=!!S.user?.name?.includes('@')&&!owner;
  const choices=list.map(p=>'<option value="'+esc(p.id)+'"'+(p.id===k?' selected':'')+'>'+esc(p.name)+'</option>').join('');
  const sample=product.prompt||'一句话说明你想完成的工作';
  const suggestions=product.applicationIdeas||[];
  const principal=logged?'<div class="apply-bound">'+icon('user')+'<span>'+esc(S.user.name)+'</span></div>':
    '<input id="apply-email" type="email" autocomplete="email" maxlength="254" inputmode="email" autocapitalize="none" spellcheck="false" value="'+esc(d.email)+'" placeholder="用于登录和接收审核结果" '+(S.connected?'required':'')+'>';
  dialog(owner?'预览申请表':'申请权限','<form id="application" class="portal-form apply-form">'+
    '<fieldset><label class="apply-product">'+art(k)+'<select id="which" aria-label="申请产品">'+choices+'</select>'+icon('chev')+'</label>'+
    '<div class="apply-identity"><label>账号邮箱'+principal+'</label>'+
    '<label>使用场景<select id="scenario"><option value="single">个人使用</option><option value="team">团队使用</option></select></label></div>'+
    '<label id="team-field" hidden>团队或部门<input id="team" placeholder="例如，临床研究部" maxlength="60" value="'+esc(d.team)+'"></label>'+
    '<div class="apply-purpose"><label for="purpose">申请用途</label>'+
    (suggestions.length?'<div class="apply-ideas" aria-label="快速填写用途">'+suggestions.map((x,i)=>'<button type="button" data-idea="'+i+'">'+esc(x)+'</button>').join('')+'</div>':'')+
    '<textarea id="purpose" rows="2" maxlength="480" required placeholder="'+esc(sample)+'">'+esc(d.purpose)+'</textarea></div>'+
    '<div class="apply-guidance">'+icon('shield')+'<span>'+(owner?'站长预览不会提交申请。':'仅站长可见，请勿填写项目机密或受试者信息。')+'</span></div>'+
    (k==='review'?'<small class="form-help apply-limit">本次申请审核意见空间，暂不含 Skill 下载。</small>':'')+
    '<div id="apply-error" role="alert" class="form-error" hidden></div>'+
    '<div class="form-actions">'+
      (owner?'<button type="button" class="primary" id="manage-inbox">查看收到的申请'+icon('right')+'</button>':
       S.connected?'<button type="submit" class="primary" id="send-application">提交申请'+icon('right')+'</button>':'')+
      (!owner?'<button type="button" id="use-mail" class="'+(S.connected?'text-link':'primary')+'" aria-label="预览申请邮件">'+icon('mail')+(S.connected?'改用邮件':'预览申请邮件')+'</button>':'')+
    '</div></fieldset>'+(!S.user&&S.connected?'<div class="apply-login">'+accountButton()+'</div>':'')+'</form>');
  const form=$('#application'),scenario=$('#scenario'),team=$('#team'),purpose=$('#purpose'),email=$('#apply-email');
  const error=$('#apply-error'),send=$('#send-application'),controls=form.querySelector('fieldset');
  scenario.value=d.scenario;
  function input(){
    if(d.scenario!==scenario.value&&d.custom!==null&&scenario.value!=='team'&&d.team){
      d.custom=d.custom.replace('团队或部门：'+d.team+'\n','');
    }
    d.scenario=scenario.value;d.team=team.value;d.purpose=purpose.value;
    d.email=logged?S.user.name:email.value.trim();
    if(!logged&&!owner)lastEmail=d.email;
    $('#team-field').hidden=d.scenario!=='team';
    team.required=d.scenario==='team';
    purpose.setCustomValidity('');team.setCustomValidity('');
    error.hidden=true;
    for(const b of $$('[data-idea]'))b.setAttribute('aria-pressed',String(d.purpose.split('、').includes(suggestions[Number(b.dataset.idea)])));
  }
  input();scenario.onchange=team.oninput=purpose.oninput=input;
  if(email)email.oninput=input;
  for(const b of $$('[data-idea]'))b.onclick=()=>{
    const idea=suggestions[Number(b.dataset.idea)];
    const current=purpose.value.trim()?purpose.value.split('、'):[];
    const next=(current.includes(idea)?current.filter(x=>x!==idea):current.concat(idea)).join('、');
    if(next.length>480){tip('用途最多 480 个字符。');return}
    purpose.value=next;input();
  };
  $('#which').onchange=e=>{
    input();const next=e.target.value;
    if(!drafts.has(next))drafts.set(next,{...fresh(),scenario:d.scenario,team:d.team});
    const nextDraft=drafts.get(next);
    if(!nextDraft.sent&&!logged)nextDraft.email=d.email;
    requestAccount(next);
  };
  const valid=()=>{
    input();
    if(!d.purpose.trim())purpose.setCustomValidity('请选择用途或写一句说明。');
    if(d.scenario==='team'&&!d.team.trim())team.setCustomValidity('请填写团队或部门。');
    return purpose.reportValidity()&&(d.scenario!=='team'||team.reportValidity());
  };
  if(owner)$('#manage-inbox').onclick=()=>{closeSheet();S.navigate('admin/requests')};
  else $('#use-mail').onclick=()=>{if(valid()&&(!email||!email.value||email.reportValidity()))compose(product,d)};
  form.onsubmit=async e=>{
    e.preventDefault();if(owner||controls.disabled||!valid())return;
    if(!send)return compose(product,d);
    const values={module:k,email:d.email.toLowerCase(),purpose:d.purpose.trim(),team:d.scenario==='team'?d.team.trim():''};
    const mark=JSON.stringify(values);
    if(d.attempt&&d.attempt!==mark)d.ref='JC-'+safeRef();
    d.attempt=mark;
    const ref=d.ref;
    controls.disabled=true;form.setAttribute('aria-busy','true');send.textContent='正在提交…';
    try{
      const result=await request('apply',{...values,ref});
      if(result.received!==true||result.ref!==ref)throw Error();
      if(drafts.get(k)!==d||d.ref!==ref)return;
      d.sent=true;d.purpose='';d.custom=null;d.team='';d.attempt=null;
      if(form.isConnected&&sheet.open)confirmation(product,d);
    }catch(err){
      if(!form.isConnected)return;
      error.textContent=err.status&&err.status<500?err.message:'暂未收到回执。内容已保留，可直接重试或改用邮件。';
      error.hidden=false;
      error.scrollIntoView({block:'nearest'});
    }finally{
      controls.disabled=false;form.removeAttribute('aria-busy');send.innerHTML='提交申请'+icon('right');
    }
  };
}
function confirmation(p,d){
  const another=eligible().find(item=>!drafts.get(item.id)?.sent&&item.id!==p.id);
  dialog('申请已提交','<div class="apply-success"><div class="apply-stamp">'+art(p.id)+'<div><b>'+esc(p.name)+'</b><span>'+icon('check')+'已送至站长审核</span></div></div>'+
    '<p>审核通过后，请留意 <b>'+esc(d.email)+'</b> 的邮件。</p>'+
    '<div class="apply-reference"><span>申请编号</span><code>'+esc(d.ref)+'</code><button type="button" id="copy-ref" aria-label="复制申请编号">'+icon('copy')+'</button></div>'+
    '<div role="status" id="ref-feedback"></div><div class="form-actions"><button type="button" class="primary" id="receipt-close">完成</button>'+
    (another?secondary('another-module','申请其他产品'):'')+'</div></div>');
  $('#receipt-close').onclick=closeSheet;
  if(another)$('#another-module').onclick=()=>requestAccount(another.id);
  $('#copy-ref').onclick=async()=>{
    try{await navigator.clipboard.writeText(d.ref);$('#ref-feedback').textContent='编号已复制。'}
    catch{$('#ref-feedback').textContent='请选中编号手动复制。'}
  };
}
function compose(p,d){
  const topic=d.subject??('jclaw 权限申请 · '+p.name+' · '+d.ref);
  const body=d.custom??('你好，我想申请使用 '+p.name+'。\n申请编号：'+d.ref+'\n'+
    (d.email?'账号邮箱：'+d.email+'\n':'')+(d.scenario==='team'?'团队或部门：'+d.team+'\n':'')+'用途：'+d.purpose.trim());
  dialog('预览申请邮件','<div class="portal-form"><div class="field-line">收件人 <b>'+mailbox+'</b></div>'+
    '<label>主题<input id="subject" maxlength="135" value="'+esc(topic)+'"></label>'+
    '<label>邮件正文<textarea rows="6" maxlength="900" id="draft">'+esc(body)+'</textarea></label>'+
    '<small class="form-help">请在邮箱中确认发送。站长收信登记后，申请才会进入审核。</small>'+
    '<div class="form-actions"><a class="primary" id="compose">'+icon('mail')+'打开邮箱</a>'+
    '<button class="text-link" id="copy-all">复制邮件</button><button class="text-link" id="edit-purpose">返回修改</button></div>'+
    '<p class="form-help" id="mail-result" role="status"></p><textarea id="manual" readonly hidden aria-label="完整邮件"></textarea></div>');
  const draft=$('#draft'),subject=$('#subject'),result=$('#mail-result'),open=$('#compose');
  function sync(){
    open.href='mailto:'+mailbox+'?subject='+encodeURIComponent(subject.value)+'&body='+encodeURIComponent(draft.value);
    result.textContent='';
  }
  draft.oninput=()=>{d.custom=draft.value;sync()};subject.oninput=()=>{d.subject=subject.value;sync()};
  sync();open.onclick=()=>{result.textContent='请在邮箱中确认发送。'};
  $('#copy-all').onclick=async()=>{
    const all='收件人：'+mailbox+'\n主题：'+subject.value+'\n\n'+draft.value;
    try{await navigator.clipboard.writeText(all);result.textContent='已复制收件人、主题和正文。请在邮箱中确认发送。'}
    catch{
      const manual=$('#manual');manual.value=all;manual.hidden=false;manual.select();
      result.textContent='未能自动复制，已保留内容。请手动复制后在邮箱中确认发送。';
    }
  };
  $('#edit-purpose').onclick=()=>requestAccount(p.id);
}
export function clearDrafts(){drafts.clear();lastEmail=''}
async function access(){
  return import('./access.js');
}
function menu(){return access().then(m=>m.menu())}
export function login(){return access().then(m=>m.login('normal',lastEmail))}
export function logout(){return access().then(m=>m.logout())}
export function work(action){return access().then(m=>m.work(action))}
export function accountRoute(page,id){return access().then(m=>m.accountRoute(page,id))}
