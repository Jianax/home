import {$,$$,S,button,art,icon,config,dialog,esc,exists,label,tip} from './ui.js';

export function showAccount(){
  const hasEligible=Object.values(S.items).some(p=>p.requestable);
  const row=Object.values(S.items).filter(p=>p.status!=='planned').map(p=>
    '<div class="right-item">'+art(p.id)+'<b>'+esc(p.name)+'</b><span>'+label(p.id)+'</span></div>').join('');
  const hints=S.user?'已登录 · '+esc(S.user.name):'可浏览产品介绍，使用受限功能需获得对应权限。';
  dialog('账户与权限','<p class="explain">'+hints+'</p>'+row+
    (!S.user?'<p class="explain">主站账号尚未接通。工作台与培训平台自行核验访问资格。</p>':'')+
    '<div class="send">'+(S.user?button('logout','退出','text-link'):'')+
    (hasEligible?button('apply','申请权限'+icon('arrow'),'primary'):'')+
    (S.user?.owner?button('admin','管理后台'+icon('arrow'),'primary'):'')+'</div>');
}

export function requestAccount(id){
  const opts=Object.values(S.items).filter(p=>p.status==='member'&&p.requestable);
  if(id&&!opts.some(p=>p.id===id)||!opts.length){tip('此项当前不可申请');return}
  dialog('申请权限','<p class="explain">收件人　<b>'+config.contact+'</b><br>选择所需产品，编辑邮件后自行发送。站长审核后按项开通。</p>'+
    '<div class="options">'+opts.map(p=>'<label><input type="checkbox" value="'+p.id+'" '+(id===p.id?'checked':'')+'>'+esc(p.name)+'</label>').join('')+'</div>'+
    '<label for="draft">邮件草稿</label><textarea id="draft" rows="5" maxlength="850"></textarea>'+
    '<small class="explain">请勿填写项目机密或受试者信息。若未打开邮件应用，可复制正文和收件人。</small>'+
    '<div class="send">'+button('copy',icon('copy')+'复制草稿','text-link')+
    '<a id="compose" class="primary">'+icon('mail')+'打开邮箱</a></div><div id="copyResult" role="status"></div>');
  let last='';
  const field=$('#draft');
  const names=()=>$$('.options input:checked').map(node=>S.items[node.value].name).join('、');
  function link(){
    $('#compose').href='mailto:'+config.contact+'?subject='+encodeURIComponent('jclaw 权限申请'+(names()?' · '+names():''))+'&body='+encodeURIComponent(field.value);
    $('#copyResult').textContent='';
  }
  function sync(){
    const first=names()?'你好，我想申请使用 '+names()+'。':'你好，我想申请 jclaw 账号。';
    if(!last)field.value=first+'\n\n工作用途：';
    else if(field.value.startsWith(last))field.value=first+field.value.slice(last.length);
    last=first;link();
  }
  $$('.options input').forEach(node=>node.onchange=sync);field.oninput=link;sync();
}
export async function copyDraft(){
  const field=$('#draft'),result=$('#copyResult');
  field.select();
  try{await navigator.clipboard.writeText(field.value);result.textContent='已复制草稿，请在邮箱中确认发送。'}
  catch{result.textContent='已选中正文，请按 Ctrl+C 复制。'}
}
