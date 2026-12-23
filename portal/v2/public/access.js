import {$,S,root,icon,esc,dialog,closeSheet,button,tip} from './ui.js';
import {request,action,bind,form,safe,expire,time} from './client.js';
import {clearDrafts,requestAccount} from './account.js';
const password=(key,title,autocomplete='current-password')=>'<label>'+title+'<input required type="password" maxlength="256" id="'+key+'" autocomplete="'+autocomplete+'"></label>';
const note=text=>'<p class="form-help">'+text+'</p>';
const go=path=>{closeSheet();S.navigate(path)};
const privacy=()=>note('站长可见登录、权限、操作结果、最近活动和空间用量，无法通过后台查看私人正文。记录保留 '+S.retention+' 天。');

export function login(kind='normal',name=''){
  const first=kind==='activate';
  const f=form(first?'首次激活或找回':'登录 jclaw',
    '<label>用户名<input id="username" value="'+esc(name)+'" autocomplete="username" maxlength="40" required></label>'+
    password('password',first?'初始密码':'个人密码')+
    (first?'<label>独立激活凭证<input type="password" required id="proof" autocomplete="one-time-code" maxlength="48"></label>'+
    note('请使用站长私下交付的一次性凭证。验证后需要设置自己的密码。'):privacy()),first?'核验身份':'登录',
    action('switch',first?'使用个人密码':'首次激活')+action('help','忘记密码'));
  f.querySelector('input').focus();
  bind('switch',()=>login(first?'normal':'activate',$('#username').value));
  bind('help',recovery);
  f.onsubmit=safe(async()=>{
    const username=$('#username').value.trim();
    const body={username,password:$('#password').value};
    if(first)body.proof=$('#proof').value.trim();
    const data=await request('login',body);
    f.reset();clearDrafts();
    if(data.changeRequired){S.user={name:username,changeRequired:true};return change(true)}
    expire();
  });
}
function recovery(){
  const mail='mailto:hello@jclaw.top?subject='+encodeURIComponent('jclaw 账户找回')+'&body='+encodeURIComponent('你好，我需要找回 jclaw 账户。请联系我核实身份。');
  dialog('找回账户','<div class="portal-form">'+note('联系站长核实本人身份。核实后，站长会通过独立渠道交付新凭证。请勿通过邮件发送密码或验证码。')+
    '<div class="form-actions"><a class="primary" href="'+mail+'">打开邮箱</a>'+action('activate','已收到凭证')+'</div>'+note('收件人 hello@jclaw.top。请在邮箱中确认发送。')+'</div>');
  bind('activate',()=>login('activate'));
}
export function change(first=false){
  const name=S.user?.name||'';
  const f=form(first?'设置个人密码':'修改密码',
    note('至少 15 个字符，建议使用易记的长句。完成后所有旧会话失效，请用新密码重新登录。')+
    '<input hidden autocomplete="username" value="'+esc(name)+'">'+
    password('current',first?'初始密码':'当前密码')+password('next','个人新密码','new-password')+
    password('again','再次输入新密码','new-password'),'保存新密码',action('logout','退出'));
  bind('logout',logout);
  f.onsubmit=safe(async()=>{
    const next=$('#next').value;
    if(next!==$('#again').value)throw Object.assign(Error('两次输入的新密码不同'),{status:400});
    await request('password',{current:$('#current').value,next});
    f.reset();clearDrafts();S.user=null;
    $('#mast .apply').textContent='申请';
    login('normal',name);
    $('#secure-form').insertAdjacentHTML('afterbegin',note('已更新密码，请用新密码登录。'));
  });
}
export async function logout(){await request('logout',{});clearDrafts();expire()}
export function menu(){
  if(!S.user)return login();
  if(S.user.changeRequired)return change(true);
  const spaces=Object.values(S.items).filter(p=>p.authorized&&p.workspace);
  const canApply=Object.values(S.items).some(x=>x.requestable);
  dialog(esc(S.user.name),'<div class="portal-form">'+
    '<div class="user-actions">'+
    spaces.map(p=>action('space-'+p.id,icon('box')+' 个人空间'+(spaces.length>1?' · '+esc(p.name):''))).join('')+action('profile',icon('user')+' 账户与权限')+
    (canApply?action('apply',icon('mail')+' 增加权限'):'')+(S.user.owner?action('admin',icon('adjust')+' 站长后台'):'')+'</div>'+
    privacy()+'<div class="form-actions">'+action('password','修改密码')+action('logout','退出登录')+'</div></div>');
  for(const key of ['profile','admin'])bind(key,()=>go(key));
  for(const p of spaces)bind('space-'+p.id,()=>go('space/'+p.id));
  bind('apply',()=>requestAccount(S.items[S.current]?.requestable?S.current:undefined));
  bind('password',()=>change(false));bind('logout',logout);
}
export function work(id){
  if(!S.user)return login();
  if(id.startsWith('edit-')&&S.user.owner)return go('admin/'+id.slice(5));
  if(S.items[id]?.authorized&&S.items[id].workspace)return go('space/'+id);
  tip('该模块尚未接通');
}
export async function accountRoute(page,id){
  if(!S.user||S.user.changeRequired){go('home/'+S.current);if(S.user)change(true);return}
  root.innerHTML='<section class="shell account-page"><div class="initial" role="status">正在读取…</div></section>';
  try{
    if(page==='admin'&&S.user.owner){
      const admin=await import('/api/portal/admin/panel.js');
      if(document.body.classList.contains('view-admin'))await admin.mount(id);
      return;
    }
    if(page==='space'&&!id)id='review';
    if(page==='space'&&S.items[id]?.authorized&&S.items[id].workspace){
      const workspace=await import('./space.js');
      if(document.body.classList.contains('view-space'))await workspace.mount(id);
      return;
    }
    if(page==='profile'){
      root.innerHTML='<section class="shell account-page"><h1>'+esc(S.user.name)+'</h1>'+
        note('本次会话有效至 '+time(S.user.expires)+'，北京时间。')+
        Object.values(S.items).filter(x=>x.status==='member').map(p=>'<div class="staff-row"><b>'+esc(p.name)+'</b><span>'+(p.authorized?'已授权':'尚未开通')+'</span></div>').join('')+
        privacy()+'<div class="form-actions">'+action('change','修改密码')+action('logout','退出登录')+'</div></section>';
      bind('change',()=>change(false));bind('logout',logout);
      return;
    }
    throw Error();
  }catch{
    root.innerHTML='<section class="shell account-page"><h1>当前内容不可用</h1>'+note('请检查连接与模块权限。')+'<a href="/">返回首页</a></section>';
  }
}
