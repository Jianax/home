import {$,$$,S,esc,dialog,closeSheet,icon,tip,loadCatalog,sheet} from '/v2/ui.js';
import {captionButton,connectCaptions,trackMarkup} from '/v2/media.js';
import {action,bind,form,safe,request,alertBox,opt,amount,time} from '/v2/client.js';

const parts={copy:'编辑页面',picture:'介绍图',film:'视频',order:'首页编排',style:'首页外观',listing:'展示状态'};
const blockName={task:'任务示例',picture:'介绍图',media:'视频',note:'补充段落',instructions:'使用说明'};
const styles={standard:'标准',calm:'纯色静态',editorial:'宋体标题'};
const txt=s=>'<p class="form-help">'+esc(s)+'</p>';
const input=(id,name,value,max,optional=false)=>'<label>'+name+'<input id="'+id+'" maxlength="'+max+'" value="'+esc(value)+'" '+(optional?'':'required')+'></label>';
const area=(id,name,value,max,rows=3)=>'<label>'+name+'<textarea id="'+id+'" rows="'+rows+'" maxlength="'+max+'">'+esc(value)+'</textarea></label>';
const api=(op,b)=>request('admin/'+op,b);
const submit=name=>'<button type="submit" class="primary">'+name+'</button>';
const bar=(...v)=>'<div class="form-actions">'+v.join('')+'</div>';
let box,info,chosen,serial=0,kind='copy';
const name=id=>info.modules.find(p=>p.id===id)?.name||id;
const label=key=>Object.entries(parts).find(([k])=>info[k]?.key===key)?.[1]||'更新';
export async function mount(node,id){
  box=node;chosen=id||chosen||S.current||Object.keys(S.items)[0];
  if(id)kind='copy';
  await load();
}
async function load(){
  const mark=++serial;
  const response=await api('content/'+chosen);
  if(serial!==mark||!box.isConnected)return;
  info=response;
  box.innerHTML='<div class="staff-split"><label class="module-pick">选择产品<select id="editor-product">'+
    info.modules.map(m=>opt(m.id,m.name+(m.listed?'':' · 已撤下'),m.id===chosen)).join('')+'</select></label>'+
    (info.listing.value?'<a class="text-link" href="#intro/'+chosen+'">查看当前页面 '+icon('right')+'</a>':'')+'</div>'+
    '<div class="editor-layout"><aside>'+Object.keys(parts).map(k=>'<button class="member-option" data-mode="'+k+'">'+parts[k]+'</button>').join('')+'</aside><section id="fields"></section></div>';
  $('#editor-product').onchange=safe(async e=>{chosen=e.target.value;await load()});
  $$('[data-mode]').forEach(b=>b.onclick=()=>{kind=b.dataset.mode;paint()});
  paint();
}
function moveList(target,ids,naming,all=null){
  const keys=ids.slice();
  function draw(){
    const rest=all?.filter(k=>!keys.includes(k))||[];
    target.innerHTML=keys.map((k,i)=>'<div class="staff-row"><b>'+esc(naming(k))+'</b><div class="move-buttons">'+
      '<button type="button" data-index="'+i+'" data-step-move="-1" aria-label="上移'+esc(naming(k))+'" '+(!i?'disabled':'')+'>↑</button>'+
      '<button type="button" data-index="'+i+'" data-step-move="1" aria-label="下移'+esc(naming(k))+'" '+(i===keys.length-1?'disabled':'')+'>↓</button>'+
      (all?'<button type="button" data-index="'+i+'" data-step-move="0">移出</button>':'')+'</div></div>').join('')+
      (keys.length?'':txt('未选择项目，目录仍可访问。'))+
      (rest.length?'<div class="staff-split"><select id="add-item" aria-label="待添加的产品">'+rest.map(k=>opt(k,naming(k))).join('')+'</select>'+action('add','加入首页')+'</div>':'');
    target.querySelectorAll('[data-step-move]').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.index),step=Number(b.dataset.stepMove),[key]=keys.splice(i,1);
      if(step)keys.splice(i+step,0,key);draw();
    });
    bind('add',()=>{keys.push($('#add-item').value);draw()},target);
  }
  draw();return keys;
}
function history(){
  const entry=info[kind],past=info.history[entry.key].filter(row=>row.revision<entry.revision);
  if(!past.length)return '';
  return '<details class="cms-history"><summary>查看历史与回退</summary>'+past.map(p=>'<div class="staff-row"><span>'+
    (p.revision?'第 '+p.revision+' 版　'+time(p.at):'初始版本')+'</span>'+action('revert-'+p.revision,'预览回退')+'</div>').join('')+'</details>';
}
function paint(){
  $$('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(kind===b.dataset.mode)));
  const item=info[kind],v=item.value;
  const fields=$('#fields');
  fields.innerHTML='<div class="staff-split"><h2>'+parts[kind]+'</h2><span>'+(item.revision?'第 '+item.revision+' 版':'初始版本')+'</span></div>'+
    '<form id="cms" class="portal-form"></form>'+history();
  const f=$('#cms');
  let payload;
  if(kind==='copy'){
    f.innerHTML=area('summary','首页摘要',v.summary,160)+area('input','需要准备',v.input,260,2)+area('output','可以获得',v.output,260,2)+
      area('limit','使用边界',v.limit,360,2)+
      '<details><summary>补充段落、区块与业务入口</summary><div class="portal-form">'+
      input('extra-title','补充段落标题',v.title,42,true)+area('extra-body','正文',v.body,1600,5)+
      (info.hasLink?input('link-name','业务按钮',v.action,18)+'<label class="check-line"><input type="checkbox" id="enable" '+(v.enableLink?'checked':'')+'> 显示已核准的业务入口</label>':'')+
      '<div id="content-order"></div></div></details>';
    const order=moveList($('#content-order'),v.blocks,k=>blockName[k]);
    payload=()=>({summary:$('#summary').value,input:$('#input').value,output:$('#output').value,limit:$('#limit').value,
      title:$('#extra-title').value,body:$('#extra-body').value,enableLink:$('#enable')?.checked??true,action:$('#link-name')?.value||'',blocks:order});
  }else if(kind==='listing'){
    f.innerHTML=txt(v?'撤下后，首页、目录和直链会同步隐藏此产品。保留发布记录和用户权限。':'恢复时沿用原页面、排序和访问条件。');
    payload=()=>!v;
  }else if(kind==='style'){
    f.innerHTML=txt('仅改变首页外观。用户的深浅选择、排序和模块内容保持不变。')+
      '<label>样式<select id="appearance">'+Object.entries(styles).map(([k,title])=>opt(k,title,v===k)).join('')+'</select></label>';
    payload=()=>$('#appearance').value;
  }else if(kind==='order'){
    f.innerHTML=txt('目录独立保留全部已展示产品。移出首页不会撤下介绍页。')+'<div id="order"></div>';
    const order=moveList($('#order'),v,name,info.modules.map(m=>m.id));
    payload=()=>order;
  }else{
    if(info.previewOnly&&kind==='film'){
      f.innerHTML=txt('待上线，仅展示已获准的介绍片。业务入口、申请和下载保持关闭。')+
        (v?txt(v.label)+bar(action('withdraw','只撤下影片')):txt('当前未展示影片。'));
      bind('withdraw',()=>prepare(null));
      for(const r of info.history[item.key])bind('revert-'+r.revision,()=>prepare(undefined,r.revision));
      return;
    }
    if(info.planned||!info.mediaEnabled){
      f.innerHTML=txt(info.planned?'该模块待上线，未开放素材上传。':'尚未配置素材存储或传输上限，前台保留已有内容。');return;
    }
    const film=kind==='film';
    const pick=(id,title,accept)=>'<label>'+title+'<input type="file" id="'+id+'" accept="'+accept+'" required></label>';
    const imageTypes='image/jpeg,image/png,image/webp';
    f.innerHTML=(film&&v?.mode==='historical'?txt(v.label):'')+
      (info.incompatible&&film?'<p class="form-error">片源适用版本不符。已回退到图文，请重新核对。</p>':'')+
      txt((v?'已选用 · ':'未选用 · ')+info.name+' · '+(film?'适用版本 '+info.edition+' · ':'')+'单个文件不超过 '+amount(info.mediaLimit))+
      (film?pick('video','介绍片','video/mp4,video/webm')+pick('poster','视频封面',imageTypes)+pick('captions','中文字幕（WebVTT）','.vtt,text/vtt'):
        pick('image','介绍图',imageTypes)+input('alt','替代说明',v?.alt||'',120))+
      (film?'<label>片中版本号（如有）<input id="source-edition" inputmode="decimal" maxlength="14" placeholder="仅填写片中确实显示的版本号"></label>'+
        '<label class="check-line"><input type="checkbox" id="captions-default" '+(v?.captionsDefault===false?'':'checked')+'> 默认显示外挂中文字幕</label>'+
        txt('原片已有字幕时建议关闭。仍会加载中文字幕供核对，可在播放时手动开启。')+
        bar(action('local','仅本机试播'))+'<span id="local-warning" class="form-help" role="status"></span>':'')+
      '<label>可见范围<select id="visibility">'+opt('public','公开')+(info.restricted?opt('members','仅该模块授权成员',v?.scope==='members'):'')+'</select></label>'+
      '<label class="check-line"><input required id="licensed" type="checkbox"> 已核对展示许可、适用范围及隐私信息</label>'+
      '<progress id="upload-progress" hidden max="1"></progress><span id="upload-notice" role="status"></span>'+
      (v?bar(action('withdraw',film?'只撤下影片':'只撤下介绍图')):'');
    bind('withdraw',()=>prepare(null));
    payload=()=>collect(film);
  }
  f.insertAdjacentHTML('beforeend',alertBox+bar(submit(kind==='listing'?v?'预览撤下':'预览恢复':kind==='film'?'上传并试播':kind==='picture'?'上传并预览':'预览变更')));
  if(kind==='film'){
    const check=()=>{
      const issue=fileCheck();
      $('#local-warning').textContent=issue||'试播只在当前浏览器读取文件。发布前仍需按展示范围核验。';
      f.querySelector('button[type=submit]').disabled=!!issue;
    };
    for(const key of ['video','poster','captions','source-edition'])$('#'+key).addEventListener('input',check);
    bind('local',localTrial,f);check();
  }
  f.onsubmit=safe(async()=>prepare(await payload()));
  for(const r of info.history[item.key])bind('revert-'+r.revision,()=>prepare(undefined,r.revision));
}
function sourceEdition(){return $('#source-edition').value.trim().replace(/^v/i,'')}
function fileCheck(){
  const source=sourceEdition();
  if(source&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(source))return '请核对片中版本号。';
  if(source&&!info.edition.startsWith('page-')&&source!==info.edition)return '片中版本与当前版本不一致，仅可本机试播。';
  if(['video','poster','captions'].some(k=>$('#'+k).files[0]?.size>info.mediaLimit))return '文件超过单次上传上限，仍可本机试播。';
  return '';
}
function localTrial(){
  const files=['video','poster','captions'].map(k=>$('#'+k).files[0]);
  if(files.some(x=>!x))throw Object.assign(Error('请选择影片、封面和中文字幕。'),{status:400});
  const [src,cover,subs]=[files[0],files[1],new Blob([files[2]],{type:'text/vtt'})].map(file=>URL.createObjectURL(file));
  const on=$('#captions-default').checked;
  const source=sourceEdition(),issue=fileCheck();
  dialog('仅本机试播','<div class="editor-preview">'+txt(info.name+(source?' · 片中 v'+source:'')+' · 未上传')+
    (issue?'<p class="form-error">'+esc(issue)+'</p>':'')+
    '<video controls playsinline class="inspect-media" id="local-trial" preload="metadata" poster="'+cover+'" src="'+src+'">'+trackMarkup(subs,on)+'</video>'+
    captionButton()+'<p id="local-status" class="form-help" role="status">请播放片段并核对封面、声音和字幕。</p>'+
    bar(action('cancel','返回编辑'))+'</div>',true);
  const video=$('#local-trial'),status=$('#local-status'),tag=video.querySelector('track'),poster=new Image();
  let played=false,failed=false;
  const fail=()=>{failed=true;status.textContent='部分文件无法读取，请返回编辑重新选择。'};
  const update=()=>{
    if(!video.isConnected||failed)return;
    if(tag.readyState===2&&!tag.track.cues?.length){fail();return}
    if(!played||!poster.naturalWidth||tag.readyState!==2||!video.videoWidth)return;
    const cues=tag.track.cues;
    if(!cues?.length||cues[cues.length-1].endTime>video.duration+.1){fail();return}
    status.textContent='本机试播通过 · '+Math.round(video.duration)+' 秒 · '+cues.length+' 条字幕。尚未上传或发布。';
  };
  video.ontimeupdate=()=>{if(video.played.length&&video.played.end(0)-video.played.start(0)>.2)played=true;update()};
  tag.onload=poster.onload=update;video.onerror=poster.onerror=tag.onerror=fail;
  connectCaptions(video,sheet.querySelector('.clip-cc'));
  poster.src=cover;
  bind('cancel',closeSheet,sheet);
  sheet.addEventListener('close',()=>{
    video.pause();video.remove();video.removeAttribute('src');video.load();
    for(const ref of [src,cover,subs])URL.revokeObjectURL(ref);
  },{once:true});
}
function upload(file,part,scope,onProgress){
  return new Promise((ok,no)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('PUT','/api/portal/admin/assets/'+chosen+'/'+part);
    xhr.setRequestHeader('content-type',part==='captions'?'text/vtt':file.type);
    xhr.setRequestHeader('x-public-approval',scope==='public'?'yes':'members');
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(e.loaded/e.total)};
    xhr.responseType='json';
    xhr.onerror=xhr.onabort=()=>no(Object.assign(Error('上传中断，所选文件仍保留，请重试。'),{status:503}));
    xhr.onload=()=>xhr.status===200?ok(xhr.response.id):no(Object.assign(Error(xhr.response?.error||'上传未完成，请重试'),{status:xhr.status||503}));
    xhr.send(file);
  });
}
async function duration(file){
  const url=URL.createObjectURL(file);
  const v=document.createElement('video');v.preload='metadata';
  try{return await new Promise((ok,no)=>{
    v.onloadedmetadata=()=>ok(v.duration);
    v.onerror=()=>no(Object.assign(Error('无法读取影片时长'),{status:422}));v.src=url;
  })}finally{v.removeAttribute('src');URL.revokeObjectURL(url)}
}
const completed=new WeakMap();
async function collect(film){
  if(film&&fileCheck())throw Object.assign(Error(fileCheck()),{status:422});
  const scope=$('#visibility').value,p=$('#upload-progress'),message=$('#upload-notice');
  const names=film?['video','poster','captions']:['image'];
  const files=names.map(id=>$('#'+id).files[0]);
  const result=film?{scope,appliesTo:info.edition,captionsDefault:$('#captions-default').checked,
    sourceEdition:sourceEdition(),duration:await duration(files[0])}:{scope,alt:$('#alt').value};
  p.hidden=false;p.value=0;
  for(const [i,file] of files.entries()){
    const part=names[i],match=completed.get(file);
    if(match&&match.scope===scope&&match.module===chosen&&match.part===part){result[part]=match.id;continue}
    message.textContent='上传 '+(i+1)+' / '+names.length;
    result[part]=await upload(file,part,scope,fraction=>{p.value=(i+fraction)/names.length});
    completed.set(file,{id:result[part],scope,module:chosen,part});
  }
  p.value=1;message.textContent='上传完成，等待预览。';return result;
}
function snapshot(key,v){
  if(v==null)return txt('未选用素材');
  if(key==='copy')return '<dl>'+[['摘要',v.summary],['准备',v.input],['获得',v.output],['边界',v.limit],['补充',v.title+' '+v.body],
    ['业务入口',v.action?(v.enableLink?v.action:'隐藏'):''],['顺序',v.blocks.map(k=>blockName[k]).join(' → ')]].filter(([,text])=>text.trim()).map(([k,text])=>'<dt>'+k+'</dt><dd>'+esc(text)+'</dd>').join('')+'</dl>';
  if(key==='picture')return txt(v.alt+' · '+(v.scope==='members'?'授权成员':'公开'));
  if(key==='film')return txt((v.sourceEdition?'片中 v'+v.sourceEdition+' · ':'')+'适用 '+v.appliesTo+' · '+Math.round(v.duration)+' 秒 · '+(v.scope==='members'?'授权成员':'公开')+' · 外挂字幕默认'+(v.captionsDefault===false?'关':'开'));
  if(key==='order')return txt(v.map(name).join(' → ')||'未选择项目');
  if(key==='listing')return txt(v?'展示':'撤下');
  return txt(styles[v]);
}
function conflict(error,v,section){
  if(error.status!==409||!error.data?.current)throw error;
  const current=error.data.current;
  dialog('页面有新版本',txt('另一会话已提交。你编辑的内容仍保留，请核对两版。')+
    '<div class="preview-pair"><section><h3>当前第 '+current.revision+' 版</h3>'+snapshot(section,current.value)+'</section>'+
    '<section><h3>你的修改</h3>'+snapshot(section,v)+'</section></div>'+alertBox+
    bar(action('cancel','返回编辑'),action('again','按新版重新预览',true)),true);
  bind('cancel',closeSheet);
  bind('again',()=>{info[section]=current;return prepare(v)});
}
async function prepare(value,restore){
  const section=kind,entry=info[section];
  let job;
  try{job=await api('prepare',{key:entry.key,base:entry.revision,value,restore})}
  catch(error){return conflict(error,value,section)}
  const media=job.value&&['picture','film'].includes(kind);
  const path='/api/portal/admin/preview/'+job.id+'/';
  const visual=!media?'':section==='picture'?'<img id="inspect-image" class="inspect-media" src="'+path+'image" alt="'+esc(job.value.alt)+'">':
    '<video id="inspect-film" class="inspect-media" controls playsinline preload="metadata" poster="'+path+'poster" src="'+path+'video">'+
      trackMarkup(path+'captions',job.value.captionsDefault!==false)+'</video>'+captionButton();
  dialog(restore!=null?'预览回退':'预览变更','<div class="editor-preview">'+txt((section==='order'||section==='style'?'首页':info.name)+' · '+label(job.key)+'。仅修改这一项。')+
    '<div class="preview-pair"><section><h3>当前 · 第 '+job.base+' 版</h3>'+snapshot(section,entry.value)+'</section>'+
    '<section><h3>'+(restore==null?'拟发布':'恢复第 '+restore+' 版')+'</h3>'+snapshot(section,job.value)+'</section></div>'+
    visual+(media?'<p id="inspection" role="status" class="form-help">请核对展示内容、可见范围'+(section==='film'?'并试播字幕。':'。')+'</p>':'')+
    alertBox+bar(action('cancel','返回编辑'),action('confirm',restore==null?'确认发布':'确认回退',true))+'</div>',true);
  bind('cancel',closeSheet,sheet);
  const go=sheet.querySelector('[data-task="confirm"]');
  if(media){
    go.disabled=true;
    const message=$('#inspection');
    const fail=()=>{go.disabled=true;message.textContent='素材加载失败，当前公开版未改变。'};
    if(section==='picture'){
      const img=$('#inspect-image');
      img.decode().then(()=>{go.disabled=false;message.textContent='图片已就绪，请核对替代说明。'},fail);
    }else{
      const v=$('#inspect-film'),track=v.querySelector('track'),poster=new Image();
      connectCaptions(v,sheet.querySelector('.clip-cc'));
      let tried=false,busy=false;
      const mark=async()=>{
        if(!v.isConnected||busy||!tried||!poster.naturalWidth||track.readyState!==2||!track.track.cues?.length)return;
        if(!v.videoWidth||!Number.isFinite(v.duration)||Math.abs(v.duration-job.value.duration)>1){fail();return}
        busy=true;
        try{
          await api('played',{id:job.id});
          go.disabled=false;
          message.textContent='已试播。请确认画面、封面、字幕和适用版本。';
        }catch{busy=false;fail()}
      };
      v.ontimeupdate=()=>{if(v.played.length&&v.played.end(0)-v.played.start(0)>.2)tried=true;mark()};
      track.onload=poster.onload=mark;poster.src=path+'poster';
      v.onerror=poster.onerror=track.onerror=fail;
      sheet.addEventListener('close',()=>v.pause(),{once:true});
    }
  }
  bind('confirm',async()=>{
    try{await api('publish',{id:job.id})}
    catch(e){return conflict(e,job.value,section)}
    closeSheet();
    const data=await request('catalog');loadCatalog(data);
    document.documentElement.dataset.appearance=data.style||'standard';
    await load();tip(restore!=null?'已恢复选定版本':'已更新当前版本');
  },sheet);
}
