import {$,S,esc,icon,button,dialog,closeSheet,tip} from './ui.js';
const mailbox='hello@jclaw.top';
const drafts=new Map();
const current=()=>S.items[S.current];
const eligible=()=>Object.values(S.items).filter(p=>p.status==='member'&&p.requestable);
const accountButton=()=>S.connected?button('login','已有账号，登录','text-link'):'<span class="form-help">已有账号？登录服务待接入。</span>';
const safeRef=()=>crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();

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
  const d=drafts.get(k)||{purpose:'',scenario:'single',team:'',ref:'JC-'+safeRef(),custom:null,subject:null};
  drafts.set(k,d);
  const title='申请使用 '+product.name;
  const choices=list.map(p=>'<option value="'+p.id+'"'+(p.id===k?' selected':'')+'>'+esc(p.name)+'</option>').join('');
  const description=product.application||'站长按模块审核。通过后，你将收到本人激活和使用指引。';
  dialog(title,'<form class="portal-form" id="application">'+
    '<p class="form-help">'+esc(description)+'</p>'+
    '<div class="field-pair"><label>申请产品<select id="which">'+choices+'</select></label>'+
    '<label>使用场景<select id="scenario"><option value="single">个人使用</option><option value="team">团队使用</option></select></label></div>'+
    '<label id="team-field" hidden>团队或部门<input id="team" maxlength="60" value="'+esc(d.team)+'" placeholder="仅填写审核需要的团队信息"></label>'+
    '<label>你准备怎样使用它？<textarea id="purpose" rows="3" maxlength="480" required placeholder="'+esc(product.prompt||'说明你想完成的一项工作。')+'">'+esc(d.purpose)+'</textarea></label>'+
    '<small class="form-help">请勿填写项目机密、受试者信息或密码。</small><div class="form-actions">'+
    '<button class="primary" type="submit">预览申请邮件'+icon('arrow')+'</button>'+(!S.user?accountButton():'')+'</div></form>');
  const scenario=$('#scenario'),team=$('#team'),purpose=$('#purpose');
  scenario.value=d.scenario;
  function input(){
    const switched=d.scenario!==scenario.value;
    if(switched&&d.custom!==null&&scenario.value!=='team'&&d.team){
      d.custom=d.custom.replace('团队或部门：'+d.team+'\n','');
    }
    d.scenario=scenario.value;d.team=team.value;d.purpose=purpose.value;
    $('#team-field').hidden=d.scenario!=='team';
    team.required=d.scenario==='team';
  }
  input();scenario.onchange=team.oninput=purpose.oninput=input;
  $('#which').onchange=e=>{
    const next=e.target.value;
    if(!drafts.has(next))drafts.set(next,{...d,ref:'JC-'+safeRef(),custom:null,subject:null});
    requestAccount(next);
  };
  $('#application').onsubmit=e=>{
    e.preventDefault();input();
    if(!d.purpose.trim()){purpose.focus();return}
    compose(product,d);
  };
}
function compose(p,d){
  const topic=d.subject??('jclaw 权限申请 · '+p.name+' · '+d.ref);
  const body=d.custom??('你好，我想申请使用 '+p.name+'。\n申请编号：'+d.ref+'\n'+
    (S.user?'账户：'+S.user.name+'\n':'')+(d.scenario==='team'?'团队或部门：'+d.team+'\n':'')+'用途：'+d.purpose.trim());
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
export function clearDrafts(){drafts.clear()}
async function access(){
  return import('./access.js');
}
function menu(){return access().then(m=>m.menu())}
export function login(){return access().then(m=>m.login())}
export function logout(){return access().then(m=>m.logout())}
export function work(action){return access().then(m=>m.work(action))}
export function accountRoute(page,id){return access().then(m=>m.accountRoute(page,id))}
