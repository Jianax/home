import {range,batch,check,event,gate,guard,json,need,one,rows,sql,uuid,validId,privateHeaders,Problem} from './base.mjs';

const pageKinds=['copy','picture','film','listing'];
const blocks=['task','picture','media','instructions','note'];
const parts={video:1,poster:2,captions:4,image:8};
const enums=['standard','calm','editorial'];
const types={
  image:['image/png','image/jpeg','image/webp'],
  poster:['image/png','image/jpeg','image/webp'],
  video:['video/mp4','video/webm'],
  captions:['text/vtt']
};
const scope=(ctx,id)=>ctx.registry.policies[id]?.scope;
const currentEdition=(ctx,id)=>ctx.registry.editions[id];
const valid=(ctx,id)=>Object.hasOwn(ctx.registry.products,id);
function parse(row){
  return row?{...row,value:JSON.parse(row.value)}:null;
}
function clean(value,limit,optional=false){
  need(typeof value==='string'&&value.length<=limit&&(optional||value.trim())&&!/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value),400,'请检查文本格式和长度');
  return value.trim();
}
function split(ctx,key){
  need(typeof key==='string'&&/^[a-z]+:[a-z0-9-]+$/.test(key));
  const [kind,id]=key.split(':');
  if(kind==='home')need(['order','style'].includes(id));
  else need(pageKinds.includes(kind)&&valid(ctx,id),404,'找不到此模块');
  return [kind,id];
}
function publishedOrDefault(ctx,key){
  const [kind,id]=split(ctx,key),p=ctx.registry.products[id];
  if(kind==='copy')return {summary:p.summary,input:p.input,output:p.output,limit:p.limit,title:'',body:'',blocks,enableLink:true,action:p.action||''};
  if(kind==='listing')return true;
  if(kind==='home')return id==='order'?ctx.registry.order:'standard';
  return null;
}
async function head(ctx,key,revision){
  split(ctx,key);
  const row=revision==null?await one(ctx.db,'SELECT * FROM content_versions WHERE key=? ORDER BY revision DESC LIMIT 1',key):
    revision===0?null:await one(ctx.db,'SELECT * FROM content_versions WHERE key=? AND revision=?',key,revision);
  if(revision)need(row,404,'找不到历史版本');
  return parse(row)||{key,revision:0,value:publishedOrDefault(ctx,key)};
}
async function visibleMap(ctx){
  const list=await rows(ctx.db,`SELECT c.key,c.value,c.revision FROM content_versions c
    JOIN (SELECT key,MAX(revision) revision FROM content_versions GROUP BY key) h USING(key,revision)`);
  return new Map(list.map(row=>[row.key,parse(row)]));
}
function canView(ctx,id,record){
  return record&&(record.scope==='public'||(record.scope==='members'&&scope(ctx,id)&&ctx.scopes.has(scope(ctx,id))));
}
const filmFields=['receipt','video','poster','captions','scope','duration','captionsDefault','mode','label','sourceEdition','appliesTo'];
export function permittedFilm(registry,id,value,approved){
  const product=registry.products[id];
  if(!product||!value||value.appliesTo!==registry.editions[id])return false;
  if(value.receipt){
    if(!approved||value.scope!=='public'||!filmFields.every(k=>value[k]===approved[k]))return false;
  }
  if(product.status==='planned'||value.mode==='historical'||value.mode==='preview'){
    const permit=registry.filmExceptions[id];
    return !!value.receipt&&!!permit&&permit.mode===value.mode&&permit.sourceEdition===value.sourceEdition&&
      permit.label===value.label&&value.scope==='public';
  }
  return (!value.mode||value.mode==='standard')&&(!value.sourceEdition||value.appliesTo.startsWith('page-')||value.sourceEdition===value.appliesTo);
}
async function approvedFilm(ctx,id,value){
  if(!value?.receipt)return null;
  const source=await one(ctx.db,'SELECT descriptor FROM film_imports WHERE module=? AND receipt=?',id,value.receipt);
  return source?JSON.parse(source.descriptor):null;
}
export async function liveOptions(ctx,capabilities){
  const latest=await visibleMap(ctx),hidden=[],overrides={},details={};
  const approved=new Map();
  if([...latest.values()].some(r=>r.value?.receipt)){
    for(const row of await rows(ctx.db,'SELECT module,descriptor FROM film_imports'))approved.set(row.module,JSON.parse(row.descriptor));
  }
  const order=latest.get('home:order')?.value??ctx.registry.order;
  const style=latest.get('home:style')?.value??'standard';
  for(const id of ctx.registry.order){
    if(latest.get('listing:'+id)?.value===false){hidden.push(id);continue}
    const copy=latest.get('copy:'+id)?.value;
    if(copy){overrides[id]={summary:copy.summary};details[id]=copy}
    const media={};
    for(const family of ['film','picture']){
      const ref=latest.get(family+':'+id),slot=ref?.value;
      if(!canView(ctx,id,slot)||!ctx.env.PORTAL_FILES)continue;
      if(family==='film'&&!permittedFilm(ctx.registry,id,slot,approved.get(id)))continue;
      if(family==='picture'&&ctx.registry.products[id].status==='planned')continue;
      const base='/api/portal/media/'+id+'/'+family+'/'+ref.revision+'/';
      if(family==='film')Object.assign(media,{video:base+'video',poster:base+'poster',captions:base+'captions',duration:slot.duration,
        captionsDefault:slot.captionsDefault!==false,sourceEdition:slot.sourceEdition,mode:slot.mode,label:slot.label});
      else Object.assign(media,{image:base+'image',alt:slot.alt});
    }
    capabilities[id]={...capabilities[id],media,approvedPreview:media.mode==='preview'};
  }
  return {options:{capabilities,hidden,overrides,order},details,style};
}
export async function state(ctx,id){
  check(ctx,'admin');
  need(valid(ctx,id),404);
  const out={id,edition:currentEdition(ctx,id),name:ctx.registry.products[id].name,history:{},modules:[],mediaLimit:Number(ctx.env.PORTAL_MEDIA_LIMIT)||0};
  const all=await visibleMap(ctx);
  const keys=[...pageKinds.map(k=>k+':'+id),'home:order','home:style'];
  for(const key of keys){
    const section=key.startsWith('home:')?key.split(':')[1]:key.split(':')[0];
    out[section]=all.get(key)||{key,revision:0,value:publishedOrDefault(ctx,key)};
  }
  const past=await rows(ctx.db,`SELECT key,revision,at FROM (SELECT key,revision,at,
    ROW_NUMBER() OVER (PARTITION BY key ORDER BY revision DESC) position FROM content_versions
    WHERE key IN (?,?,?,?,?,?)) WHERE position<=12 ORDER BY revision DESC`,...keys);
  for(const key of keys)out.history[key]=[...past.filter(h=>h.key===key),{key,revision:0}];
  out.modules=ctx.registry.order.map(key=>({id:key,name:ctx.registry.products[key].name,listed:all.get('listing:'+key)?.value!==false}));
  out.hasLink=!!ctx.registry.products[id].url;
  out.planned=ctx.registry.products[id].status==='planned';
  out.previewOnly=out.planned&&ctx.registry.filmExceptions[id]?.mode==='preview';
  out.restricted=!!scope(ctx,id);
  out.mediaEnabled=!!ctx.env.PORTAL_FILES&&out.mediaLimit>0;
  out.incompatible=!!out.film.value&&out.film.value.appliesTo!==out.edition;
  await guard(ctx,'admin').run();
  return json(out);
}
function verifyHeader(kind,mime,bytes){
  const prefix=new TextDecoder().decode(bytes.subarray(0,16));
  if(kind==='captions'){
    const body=new TextDecoder().decode(bytes);
    return /^WEBVTT(?:[ \t].*)?\r?\n/.test(body)&&body.includes('-->')&&!/[<>]/.test(body.replaceAll('-->',''));
  }
  if(mime==='video/webm')return [26,69,223,163].every((v,i)=>bytes[i]===v);
  if(mime==='video/mp4')return prefix.slice(4,8)==='ftyp';
  if(mime==='image/png')return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  if(mime==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  return mime==='image/webp'&&prefix.startsWith('RIFF')&&prefix.slice(8,12)==='WEBP';
}
export async function upload(ctx,id,kind){
  const actor=check(ctx,'admin').id;
  const req=ctx.request,store=ctx.env.PORTAL_FILES,limit=Number(ctx.env.PORTAL_MEDIA_LIMIT);
  need(valid(ctx,id)&&ctx.registry.products[id].status!=='planned',403,'未开放此模块的素材上传');
  need(store&&Number.isSafeInteger(limit)&&limit>0,503,'未配置媒体存储或传输上限');
  const mime=req.headers.get('content-type')?.split(';')[0];
  const scopeValue=req.headers.get('x-public-approval')==='yes'?'public':req.headers.get('x-public-approval')==='members'?'members':null;
  need(scopeValue&&(scopeValue==='public'||scope(ctx,id)),400,'请确认素材的展示范围');
  need(Object.hasOwn(types,kind)&&types[kind].includes(mime),422,'不支持此素材格式');
  const length=Number(req.headers.get('content-length'));
  need(Number.isSafeInteger(length)&&length>0&&length<=limit&&(kind!=='captions'||length<=524288),413,'请检查文件大小或上传配置');
  const asset=uuid(),key='editorial/'+id+'/'+asset;
  // The metadata pointer is created only after the complete object is acknowledged and verified.
  const object=await store.put(key,req.body,{httpMetadata:{contentType:mime}});
  need(object?.size===length,503,'上传不完整');
  const start=await store.get(key,{range:{offset:0,length:kind==='captions'?length:Math.min(length,64)}});
  need(start&&verifyHeader(kind,mime,new Uint8Array(await start.arrayBuffer())),422,'内容与声明格式不符，不可选用');
  await batch(ctx.db,[guard(ctx,'admin'),sql(ctx.db,'INSERT INTO media_assets VALUES(?,?,?,?,?,?,?,?,?)',
    asset,id,kind,key,mime,length,scopeValue,actor,Date.now()),event(ctx.db,actor,'upload',actor,id,asset)]);
  return json({id:asset,kind,bytes:length});
}
async function resource(ctx,id,kind,asset,visibility){
  need(validId(asset),422,'缺少适用的素材');
  const obj=await one(ctx.db,'SELECT * FROM media_assets WHERE id=? AND module=? AND kind=?',asset,id,kind);
  need(obj,422,'素材不属于该模块或类型不一致');
  need(obj.visibility==='public'||obj.visibility===visibility,403,'素材不允许扩大展示范围');
  return obj;
}
async function validate(ctx,key,value){
  const [kind,id]=split(ctx,key);
  if(kind==='home'){
    if(id==='style'){need(enums.includes(value));return value}
    need(Array.isArray(value)&&value.length===new Set(value).size&&value.every(id=>valid(ctx,id)),400,'请选择有效且不重复的模块');
    return value;
  }
  if(kind==='listing'){need(typeof value==='boolean');return value}
  const product=ctx.registry.products[id];
  if(kind==='copy'){
    need(value&&Array.isArray(value.blocks)&&value.blocks.length===blocks.length&&blocks.every(k=>value.blocks.includes(k)));
    const title=clean(value.title,42,true),body=clean(value.body,1600,true);
    need(!!title===!!body,400,'补充段落需同时填写标题和正文');
    const copy={title,body,summary:clean(value.summary,160),input:clean(value.input,260),output:clean(value.output,260),limit:clean(value.limit,360),
      blocks:value.blocks,enableLink:value.enableLink===true,action:product.url?clean(value.action,18):''};
    need(!/(?:https?:\/\/|www\.|mailto:|@|(?:^|\s)[a-z0-9-.]+\.(com|net|top|cn|org)\b)/i.test(Object.values(copy).join(' ')),
      400,'请不要在说明中加入网址、邮箱或私有地址。业务入口使用已核准的链接。');
    return copy;
  }
  const imported=kind==='film'&&value?.receipt?await approvedFilm(ctx,id,value):null;
  const trailer=kind==='film'&&ctx.registry.filmExceptions[id]?.mode==='preview';
  need(product.status!=='planned'||(trailer&&(value===null||!!imported)),403,'待上线项目不开放此能力');
  if(value===null)return null;
  need(value&&(value.scope==='public'||value.scope==='members'&&scope(ctx,id)),400,'请核实展示范围');
  const make=async part=>{
    const asset=await resource(ctx,id,part,value[part],value.scope);
    const object=await ctx.env.PORTAL_FILES.head(asset.object_key);
    need(object?.size===asset.bytes,422,'文件暂不可用，请保留原版');
    return asset.id;
  };
  if(kind==='picture')return {scope:value.scope,image:await make('image'),alt:clean(value.alt,120)};
  if(value.receipt){
    need(permittedFilm(ctx.registry,id,value,imported),422,'此版本未获相应的演示许可');
    for(const key of ['video','poster','captions'])await make(key);
    return imported;
  }
  need(!value.mode||value.mode==='standard',422,'特殊演示仅能从已核准的历史版本恢复');
  need(value.appliesTo===currentEdition(ctx,id)&&Number.isFinite(value.duration)&&value.duration>0&&value.duration<86400,422,'请核对片源时长和适用版本');
  need(value.captionsDefault===undefined||typeof value.captionsDefault==='boolean',422,'请核对字幕默认状态');
  const sourceEdition=value.sourceEdition??'';
  need(typeof sourceEdition==='string'&&(!sourceEdition||/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(sourceEdition)),422,'请填写片中显示的数字版本号');
  need(!sourceEdition||value.appliesTo.startsWith('page-')||sourceEdition===value.appliesTo,422,'片中版本与当前版本不同，请保留为历史演示');
  return {scope:value.scope,appliesTo:value.appliesTo,duration:value.duration,captionsDefault:value.captionsDefault!==false,sourceEdition,
    video:await make('video'),poster:await make('poster'),captions:await make('captions')};
}
async function draft(ctx,id){
  const a=check(ctx,'admin');need(validId(id));
  const row=await one(ctx.db,'SELECT * FROM content_drafts WHERE id=? AND actor=?',id,a.id);
  need(row,404,'未找到预览');
  return parse(row);
}
async function prepare(ctx,b){
  const a=check(ctx,'admin');
  const [kind,id]=split(ctx,b.key),current=await head(ctx,b.key);
  need(Number.isSafeInteger(b.base)&&b.base>=0);
  need(b.base===current.revision,409,'已有更新。请核对当前版本。',{current});
  const restore=b.restore??null;
  if(restore!=null)need(Number.isSafeInteger(restore)&&restore>=0&&restore<current.revision);
  const value=await validate(ctx,b.key,restore==null?b.value:(await head(ctx,b.key,restore)).value);
  const job={id:uuid(),key:b.key,base:b.base,value,restore};
  await batch(ctx.db,[guard(ctx,'admin'),
    sql(ctx.db,'INSERT INTO content_drafts(id,key,base,value,restore,actor,at) VALUES(?,?,?,?,?,?,?)',
      job.id,job.key,job.base,JSON.stringify(value),restore,a.id,Date.now()),
    event(ctx.db,a.id,'preview',a.id,kind==='home'?'home':id,job.id)]);
  return json(job);
}
async function publish(ctx,b){
  const {db}=ctx,actor=check(ctx,'admin');
  const p=await draft(ctx,b.id),[kind,id]=split(ctx,p.key);
  const prior=await one(db,'SELECT revision FROM content_versions WHERE draft=?',p.id);
  if(prior)return json(prior);
  need(Date.now()-p.at<86400000,409,'草稿已过期，请重新预览');
  const current=await head(ctx,p.key);
  need(current.revision===p.base,409,'新版本已生效，请重新核对。',{current});
  const value=await validate(ctx,p.key,p.value);
  if(value&&['film','picture'].includes(kind)){
    const mark=await one(db,'SELECT seen,played FROM media_checks WHERE draft=? AND session_id=?',p.id,actor.session);
    need(kind==='film'?mark?.played===1:mark?.seen===8,422,'请先在当前会话预览配套素材');
  }
  try{
    await batch(db,[guard(ctx,'admin'),
      gate(db,'COALESCE((SELECT MAX(revision) FROM content_versions WHERE key=?),0)=?',p.key,p.base),
      sql(db,'INSERT INTO content_versions VALUES(?,?,?,?,?,?,?)',p.key,p.base+1,JSON.stringify(value),actor.id,Date.now(),p.id,p.restore),
      event(db,actor.id,p.restore==null?'publish':'rollback',actor.id,kind==='home'?'home':id,p.id)]);
  }catch(error){
    if(error.status===409){
      const committed=await one(db,'SELECT revision FROM content_versions WHERE draft=?',p.id);
      if(committed)return json(committed);
      throw new Problem(409,'已有更新，请核对后重新预览。',{current:await head(ctx,p.key)});
    }
    throw error;
  }
  return json({revision:p.base+1,key:p.key});
}
export async function manageContent(ctx,path,body){
  const actor=check(ctx,'admin');
  if(path==='prepare')return prepare(ctx,body);
  if(path==='publish')return publish(ctx,body);
  const p=await draft(ctx,body.id);
  need(p.key.startsWith('film:')&&p.value?.video,422,'未选择视频');
  const mark=await one(ctx.db,'SELECT seen FROM media_checks WHERE draft=? AND session_id=?',p.id,actor.session);
  need(mark?.seen===7,422,'请先核对视频、封面和字幕');
  await batch(ctx.db,[guard(ctx,'admin'),sql(ctx.db,'UPDATE media_checks SET played=1 WHERE draft=? AND session_id=?',p.id,actor.session)]);
  return json({ok:true});
}
export async function media(ctx,route,privatePreview=false){
  const {request,db,auth}=ctx;
  let record,id,family,part;
  if(privatePreview){
    need(route.length===2,404);
    record=await draft(ctx,route[0]);[family,id]=split(ctx,record.key);
    part=route[1];
  }else{
    need(route.length===4,404);
    const [module,kind,version,name]=route;
    id=module;family=kind;part=name;
    need(valid(ctx,id)&&['film','picture'].includes(family),404);
    if(ctx.registry.products[id].status==='planned')need(family==='film'&&ctx.registry.filmExceptions[id]?.mode==='preview',404);
    record=await head(ctx,family+':'+id);
    need(String(record.revision)===version&&record.revision>0&&canView(ctx,id,record.value),404,'该素材不可用');
    need((await head(ctx,'listing:'+id)).value,404,'未找到产品');
  }
  need(record.value&&(family==='film'?['poster','captions','video'].includes(part):family==='picture'&&part==='image'),404);
  if(family==='film')need(permittedFilm(ctx.registry,id,record.value,await approvedFilm(ctx,id,record.value)),404);
  const asset=await resource(ctx,id,part,record.value[part],record.value.scope);
  const requestRange=part==='video'?request.headers.get('Range'):null;
  const slice=requestRange?range(requestRange,asset.bytes):null;
  const result=await ctx.env.PORTAL_FILES.get(asset.object_key,slice?{range:slice}:{});
  need(result?.body,404,'未找到素材');
  if(privatePreview){
    await batch(db,[guard(ctx,'admin'),
      sql(db,`INSERT INTO media_checks(draft,session_id,seen) VALUES(?,?,?)
       ON CONFLICT(draft,session_id) DO UPDATE SET seen=seen|excluded.seen`,record.id,auth.session,parts[part])]);
  }else if(record.value.scope==='members')await guard(ctx,scope(ctx,id)).run();
  const headers={...privateHeaders,'Content-Type':asset.mime,'Content-Length':String(slice?.length||asset.bytes)};
  if(part==='video')headers['Accept-Ranges']='bytes';
  if(slice)headers['Content-Range']='bytes '+slice.offset+'-'+(slice.offset+slice.length-1)+'/'+asset.bytes;
  return new Response(result.body,{status:slice?206:200,headers});
}
