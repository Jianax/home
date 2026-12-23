import {$,S,root,sheet,icon,esc,dialog,closeSheet,button,tip} from './ui.js';
import {request,action,bind,form,safe,expire,time} from './client.js';
import {clearDrafts,requestAccount} from './account.js';
const password=(key,title,autocomplete='current-password')=>'<label>'+title+'<input required type="password" maxlength="256" id="'+key+'" autocomplete="'+autocomplete+'"></label>';
const note=text=>'<p class="form-help">'+text+'</p>';
const go=path=>{closeSheet();S.navigate(path)};
sheet.addEventListener('close',()=>{
  if(!sheet.open&&sheet.querySelector('#secure-form'))sheet.replaceChildren();
});
const privacy=()=>note('站长可见登录、权限、操作结果、最近活动和空间用量，无法通过后台查看私人正文。记录保留 '+S.retention+' 天。');

const address=(name='',emailOnly=true)=>'<label>邮箱<input id="username" type="'+(emailOnly?'email':'text')+'" inputmode="email" autocapitalize="none" spellcheck="false" autocomplete="username" maxlength="254" required value="'+esc(name)+'"></label>';
const error=message=>Object.assign(new Error(message),{status:400});
const minimum=()=>S.passwordMinimum?'密码至少需要 '+S.passwordMinimum+' 个字符。':'';
// Only held for this request. No account secret or derived key is persisted in the browser.
async function prepare(name,password){
  const email=name.trim().toLowerCase();
  if(!email.includes('@'))return undefined;
  if(!globalThis.crypto?.subtle)throw error('请在系统浏览器中打开正式站的安全链接。');
  const encode=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encode.encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,
    salt:encode.encode('jclaw.top:mail:v2:'+email)},key,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function checkNewPassword(next){
  if(next!==$('#again').value)throw error('两次输入的新密码不同');
  if(S.passwordMinimum&&[...next].length<S.passwordMinimum)throw error(minimum());
}
export function login(kind='normal',name=''){
  if(kind==='activate')return activate(name);
  const f=form('登录 jclaw',address(name,false)+
    '<div class="login-secret"><div class="login-meta"><label for="password">密码</label><button type="button" data-task="help">忘记密码</button></div>'+
    '<input id="password" type="password" autocomplete="current-password" required maxlength="256"></div>',
    '登录',action('switch','首次激活'));
  f.querySelector('button[type=submit]').classList.add('pass-enter');
  f.querySelector(name?'#password':'#username').focus();
  bind('switch',()=>activate($('#username').value));
  bind('help',()=>recovery($('#username').value));
  f.onsubmit=safe(async()=>{
    const username=$('#username').value.trim();
    const password=$('#password').value;
    const data=await request('login',{username,password,prepared:await prepare(username,password)});
    f.reset();
    if(data.changeRequired){S.user={name:username,changeRequired:true};return change(true)}
    expire();
  });
}
function activate(name){
  const f=form('首次激活',note('请打开账号邮箱中收到的设置链接，自行设置密码。已有链接也可以粘贴在下方。')+
    address(name,false)+'<div id="legacy" hidden>'+password('password','初始密码')+'</div>'+
    '<label><span id="proof-label">设置链接</span><input type="password" id="proof" required autocomplete="off" maxlength="240"></label>',
    '核验身份',action('switch','返回登录')+action('help','忘记密码'));
  const sync=()=>{
    const value=$('#username').value.trim(),legacy=!!value&&!value.includes('@');
    $('#legacy').hidden=!legacy;$('#password').disabled=!legacy;
    $('#proof-label').textContent=legacy?'独立激活凭证':'设置链接';
  };
  $('#username').onchange=sync;
  $('#username').addEventListener('input',sync);
  $('#username').onblur=sync;
  sync();$('#username').focus();
  bind('switch',()=>login('normal',$('#username').value));
  bind('help',()=>recovery($('#username').value));
  f.onsubmit=safe(async()=>{
    const username=$('#username').value.trim(),proof=$('#proof').value.trim();
    if(username.includes('@')){
      const link=/^https:\/\/www\.jclaw\.top\/#(setup|reset)\/([-\w]{43})$/.exec(proof);
      if(!link)throw error('请从邮件中完整复制本站的设置链接。');
      f.reset();return setPassword(link[1],link[2],username);
    }
    const data=await request('login',{username,password:$('#password').value,proof});
    f.reset();
    if(data.changeRequired){S.user={name:username,changeRequired:true};return change(true)}
    expire();
  });
}
function recovery(name=''){
  const f=form('找回密码',note('提交后由站长核实，并将重置链接发至账号邮箱。重置成功前，原密码仍可使用。')+
    address(name.includes('@')?name:''),'提交重置申请',action('switch','返回登录'));
  $('#username').focus();
  bind('switch',()=>login('normal',$('#username').value));
  f.onsubmit=safe(async()=>{
    const username=$('#username').value.trim();
    await request('reset-request',{username});
    dialog('已收到重置申请','<div class="portal-form">'+note('如果该邮箱对应可用账号，站长核实后会将链接发至该邮箱。请留意收件箱和垃圾邮件。')+
      '<div class="form-actions">'+action('back-login','返回登录',true)+'</div></div>');
    bind('back-login',()=>login('normal',username));
  });
}
export function setPassword(purpose,proof,name=''){
  if(!proof){
    dialog('链接不完整','<div class="portal-form">'+note('请从邮件中打开完整链接，或重新申请。')+action('help','找回密码')+'</div>');
    bind('help',()=>recovery());return;
  }
  const f=form(purpose==='setup'?'首次设置密码':'重置密码',
    note('请输入收到这封邮件的邮箱。'+minimum())+
    address(name)+password('next','新密码','new-password')+password('again','确认新密码','new-password'),
    '保存并返回登录',action('help','重新申请'));
  $('#username').focus();
  bind('help',()=>recovery($('#username').value));
  f.onsubmit=safe(async()=>{
    const username=$('#username').value.trim(),next=$('#next').value;
    checkNewPassword(next);
    await request('set-password',{username,next,purpose,proof,preparedNext:await prepare(username,next)});
    proof='';f.reset();clearDrafts();
    if(S.user){history.replaceState(null,'','/#login');expire();return}
    login('normal',username);
    $('#secure-form').insertAdjacentHTML('afterbegin',note('密码已保存，请用邮箱和新密码登录。'));
  });
}
export function change(first=false){
  const name=S.user?.name||'';
  const f=form(first?'设置个人密码':'修改密码',
    note(minimum()+'保存后所有旧会话失效，请用新密码重新登录。')+
    '<input hidden autocomplete="username" value="'+esc(name)+'">'+
    password('current',first?'初始密码':'当前密码')+password('next','个人新密码','new-password')+
    password('again','再次输入新密码','new-password'),'保存新密码',action('logout','退出'));
  bind('logout',logout);
  f.onsubmit=safe(async()=>{
    const next=$('#next').value;
    checkNewPassword(next);
    const current=$('#current').value;
    const [preparedCurrent,preparedNext]=await Promise.all([prepare(name,current),prepare(name,next)]);
    await request('password',{current,next,preparedCurrent,preparedNext});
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
    (canApply?action('apply',icon('mail')+(S.user.owner?' 预览申请表':' 增加权限')):'')+(S.user.owner?action('admin',icon('adjust')+' 站长后台'):'')+'</div>'+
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
