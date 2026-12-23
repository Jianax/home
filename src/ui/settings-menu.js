import { CHANNELS, PROGRAMMES } from "../animations/registry.js";

function createSettingsMenu({state,config,settings,managed,cabinet,notify,updateChrome,wake,screen,esc}){
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const menu=$('#menu'),mBody=$('#mBody');
let session=0,result='',resultError=false,conflict=false;
const blocked=()=>!!state.pending;
function focusInitial(){(mBody.querySelector('input,button,a,select')||$('.m-box')).focus();}
function showResult(message,isError=false){result=message;resultError=isError;const out=$('#menuResult');if(out){out.className='menu-result'+(isError?' error':'');out.textContent=message;}}
function busy(kind){state.pending=kind;mBody.setAttribute('aria-busy',String(!!kind));
 menu.querySelectorAll('button,input,select,a').forEach(el=>{if(el.matches('[data-action=close-menu]'))el.disabled=kind==='save'||kind==='refresh';else if(el.tagName!=='A')el.disabled=!!kind;});
 const button=mBody.querySelector(kind==='login'?'button[type=submit]':kind==='refresh'?'[data-refresh]':'[data-save]');
 if(button&&kind)button.textContent=kind==='login'?'正在解锁…':kind==='refresh'?'正在读取…':'正在保存…';
}
function dirty(){return settings.changed(state.draft)}
function confirmDiscard(after){if(blocked()||state.confirming)return;state.confirming=true;$$('.m-tabs button').forEach(b=>b.disabled=true);mBody.innerHTML=`<div class="unsaved-box">接入地址有未保存的修改。<div><button data-confirm="keep">继续编辑</button><button data-confirm="discard">放弃修改</button></div></div>`;mBody.querySelector('[data-confirm=keep]').onclick=()=>{state.confirming=false;renderMenu();focusInitial();};mBody.querySelector('[data-confirm=discard]').onclick=()=>{state.draft=settings.draft();state.confirming=false;result='';conflict=false;after()};mBody.querySelector('button').focus();}
function openMenu(tab='guide'){if(blocked()||state.confirming)return;if(!state.menu){session++;result='';conflict=false;state.returnFocus=document.activeElement;state.draft=settings.draft();state.menu=true;cabinet.setMenuOpen(true);menu.hidden=false;menu.classList.add('show');}state.tab=tab;state.last=performance.now();updateChrome();renderMenu();wake();focusInitial();}
function closeMenu(force=false){if(!state.menu)return;if(state.pending==='save'||state.pending==='refresh'){notify('请求处理中，请稍候再关闭设置。');return}if(!force&&dirty()){confirmDiscard(()=>closeMenu(true));return}session++;busy('');state.menu=false;managed.logout();cabinet.setMenuOpen(false);state.confirming=false;menu.hidden=true;menu.classList.remove('show');state.last=performance.now();updateChrome();wake();if(state.returnFocus?.isConnected&&state.returnFocus.getClientRects().length)state.returnFocus.focus();else screen.focus();}
function selectTab(tab){if(blocked()||state.confirming||managed.managed()&&!managed.authenticated())return;state.tab=tab;renderMenu();}
function renderGuide(){const q=state.search.trim().toLowerCase();const list=CHANNELS.filter(c=>(c.name+' '+c.id+' '+c.desc).toLowerCase().includes(q));return `<input type="search" id="guideSearch" value="${esc(state.search)}" aria-label="搜索频道" placeholder="查找频道或节目…"><div id="guideRows">${guideRows(list)}</div><p class="menu-note">编号用于换台；“打开”直接进入工具。频道画面均为本地示意，启用状态不是在线监测。</p>`;}
function guideRows(list){return list.length?list.map(c=>{const l=config.links[c.n-1],available=l.url&&l.enabled;return `<div class="m-guide ${c.n===state.ch?'current':''}"><button class="number" data-tune="${c.n}" ${state.power?'':'disabled'} aria-label="切换到 ${esc(c.name)}" ${c.n===state.ch?'aria-current="true"':''}>${String(c.n).padStart(2,'0')}</button><div><strong>${esc(c.name)}</strong><small>${esc(c.desc)}</small></div>${available?`<a href="${esc(l.url)}" data-open-ch="${c.n}" aria-label="打开 ${esc(c.name)}" target="_blank" rel="noopener noreferrer">打开 ↗</a>`:`<button class="guide-connect" data-connect-ch="${c.n}" aria-label="设置 ${esc(c.name)} 接入">接入</button>`}</div>`}).join(''):'<p class="menu-note" role="status">没有匹配频道。</p>'}
function renderMenu(){if(!state.menu||blocked()||state.confirming)return;const active=document.activeElement,focusId=mBody.contains(active)?active.id:'',focusKey=mBody.contains(active)?active.getAttribute('data-pic'):null;const locked=managed.managed()&&!managed.authenticated();$$('.m-tabs button').forEach(b=>{b.hidden=locked;b.disabled=false;const yes=b.dataset.tab===state.tab;b.classList.toggle('on',yes);b.setAttribute('aria-selected',String(yes));b.tabIndex=yes?0:-1});mBody.setAttribute('aria-labelledby',locked?'menuTitle':'tab-'+state.tab);
 if(locked){mBody.innerHTML='<form id="adminLogin"><p class="menu-note">全站设置由管理员统一管理。请输入管理员密码。</p><label for="adminPassword">管理员密码</label><input id="adminPassword" type="password" autocomplete="current-password" required><div class="m-act"><button type="submit">解锁设置</button></div><p class="menu-result" id="menuResult" role="status"></p></form>';showResult(result,resultError);return}
 const p=config.pic;
 if(state.tab==='guide')mBody.innerHTML=renderGuide();
 else if(state.tab==='link')mBody.innerHTML=`<p class="menu-note">${managed.managed()?'接入配置对所有访客生效，仅支持 HTTPS 地址。':'接入配置保存在当前浏览器，支持 HTTPS 或本机 HTTP 地址。'}未接入频道显示无信号。</p>${CHANNELS.map((ch,i)=>{const l=state.draft[i];return `<div class="m-row"><i style="background:${ch.color}"></i><span class="m-ch">${ch.n}</span><label class="m-nm" for="link-${ch.n}">${esc(ch.name)}</label><input id="link-${ch.n}" data-link-index="${i}" value="${esc(l.url)}" spellcheck="false" autocomplete="off" inputmode="url" maxlength="2048" placeholder="${managed.managed()?'https://…':'https://… 或本机 HTTP 地址'}"><button class="m-tg ${l.enabled?'on':''}" data-enable="${i}" aria-label="${esc(ch.name)} 接入" aria-pressed="${l.enabled}">${l.enabled?'已启用':'未启用'}</button></div>`}).join('')}<div class="m-act"><button id="menuSave" data-save>保存接入配置</button><button id="menuReset" data-reset>填入参考默认</button></div><p class="menu-result" id="menuResult" role="status"></p>${conflict?'<button class="config-refresh" data-refresh>读取最新配置，保留草稿</button>':''}`;
 else if(state.tab==='pic')mBody.innerHTML=`<div class="m-pic">节目播放<button class="m-tg ${!state.paused?'on':''}" id="menuPlay" data-action="play">${state.paused?'播放':'暂停'}</button></div><div class="m-pic">分幕自动轮播<button class="m-tg ${p.autoplay?'on':''}" data-pic="autoplay">${p.autoplay?'开':'关'}</button></div><div class="m-pic">播放速度<select id="speed" aria-label="播放速度">${[.5,.75,1,1.25].map(v=>`<option value="${v}" ${p.speed===v?'selected':''}>${v} ×</option>`).join('')}</select></div><div class="m-pic">扫描线<button class="m-tg ${p.scan?'on':''}" data-pic="scan">${p.scan?'开':'关'}</button></div><div class="m-pic">柔和暗角<button class="m-tg ${p.vig?'on':''}" data-pic="vig">${p.vig?'开':'关'}</button></div><div class="m-pic">亮度<div class="controls"><input id="brightness" type="range" min="70" max="125" value="${Math.round(p.bri*100)}" aria-label="亮度"><output id="brightnessValue">${Math.round(p.bri*100)}%</output></div></div><div class="m-pic">沉浸观看<button class="m-tg ${p.immersive?'on':''}" data-pic="immersive">${p.immersive?'开':'关'}</button></div><div class="m-act"><button id="menuFullscreen" data-action="fullscreen">${document.fullscreenElement?'退出全屏':'进入全屏'}</button><button id="menuReplay" data-action="replay">本幕从头播放</button></div><p class="menu-note">菜单打开时节目停表；关闭后恢复原状态。空格或机身播放键可暂停、继续；上下键切换分幕。</p>`;
 else mBody.innerHTML=`<p class="menu-note">独立 HTML 预览：七频道已内置，未接入频道显示无信号。工具跳转需要网络；未配置的入口可在“接入”中设置。</p><p class="menu-note">本文件未打包历史页面和参考合集。</p><p class="menu-note">当前频道分幕</p><div class="program-buttons">${PROGRAMMES[state.ch].map((s,i)=>`<button data-preview="${i}" class="${i===state.scene?'selected':''}">${esc(s.label)}</button>`).join('')}</div><p class="menu-note">本版节目使用 Canvas 2D。画面仅作工具介绍，不代表真实业务状态、课程进度或统计结果。</p>`;
 if(state.tab==='pic'){
   mBody.querySelector('[data-action=play]').disabled=!state.power;
   mBody.querySelector('[data-action=replay]').disabled=!state.power;
   mBody.querySelector('[data-action=play]').setAttribute('aria-pressed',String(!state.paused&&state.power));
   for(const button of mBody.querySelectorAll('[data-pic]')){button.setAttribute('aria-pressed',String(p[button.dataset.pic]));button.setAttribute('aria-label',button.parentElement.firstChild.textContent.trim());}
 }
 showResult(result,resultError);
 const replacement=focusId?document.getElementById(focusId):focusKey?mBody.querySelector(`[data-pic="${focusKey}"]`):null;
 if(replacement&&mBody.contains(replacement))replacement.focus();
}
async function saveDraft(){if(blocked())return;const currentSession=session;busy('save');
 try{state.draft=await managed.save(state.draft);conflict=false;result=managed.managed()?'已保存为全站配置。':'已保存到当前浏览器。';resultError=false;updateChrome();}
 catch(e){result=e.message||'保存失败';resultError=true;conflict=e.status===409;}
 finally{if(currentSession===session&&state.menu){busy('');renderMenu();(mBody.querySelector('[data-save]')||mBody.querySelector('input'))?.focus();}}
}
async function refreshConfig(){if(blocked())return;const currentSession=session;busy('refresh');
 try{await managed.load();conflict=false;result='已读取最新配置；草稿已保留，请核对后再保存。';resultError=false;updateChrome();}
 catch(e){result=e.message;resultError=true;}
 finally{if(currentSession===session&&state.menu){busy('');renderMenu();focusInitial();}}
}
async function login(value){if(blocked())return;const currentSession=session;busy('login');
 try{await managed.login(value);if(currentSession===session){result='';resultError=false;}}
 catch(e){if(currentSession===session){result=e.message||'验证失败';resultError=true;}}
 finally{if(currentSession===session&&state.menu){busy('');renderMenu();focusInitial();}}
}
return {dirty,blocked,confirmDiscard,openMenu,closeMenu,selectTab,renderMenu,guideRows,saveDraft,refreshConfig,login};
}
export { createSettingsMenu };
