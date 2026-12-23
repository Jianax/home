import {batch,check,content,event,gate,guard,json,need,one,privateHeaders,Problem,readBounded,rows,sql,uuid,validId} from './base.mjs';
import {digest,generate} from './credentials.mjs';

const scope='review:workspace',module='review';
const MB=1024*1024;
const current=(db,user,id)=>one(db,`SELECT * FROM space_versions WHERE owner_id=? AND module=? AND item_id=?
  ORDER BY revision DESC LIMIT 1`,user,module,id);
const amount=(db,user)=>one(db,'SELECT COALESCE(SUM(bytes),0) AS used,MAX(modified) AS synced FROM space_versions WHERE owner_id=?',user);
const idempotent=(db,user,key)=>one(db,'SELECT * FROM space_versions WHERE owner_id=? AND request_id=?',user,key);
function info(row){
  return {id:row.item_id,name:row.name,kind:row.kind,revision:row.revision,bytes:row.bytes,modified:row.modified};
}
async function enumerate(ctx,query){
  const {db,auth}=ctx;
  const q=(query||'').trim();
  need(q.length<=120);
  const data=await rows(db,`SELECT s.item_id,s.revision,s.name,s.kind,s.bytes,s.modified FROM space_versions s
    WHERE s.owner_id=? AND s.module=? AND s.revision=(SELECT MAX(v.revision) FROM space_versions v
      WHERE v.owner_id=s.owner_id AND v.module=s.module AND v.item_id=s.item_id)
    AND instr(lower(s.name),lower(?))>0 ORDER BY s.modified DESC,s.item_id`,auth.id,module,q);
  const {used,synced}=await amount(db,auth.id);
  await guard(ctx,scope).run();
  return json({used,quota:auth.quota,remaining:Math.max(0,auth.quota-used),synced,items:data.map(info)});
}
async function read(ctx,id,rev){
  const {auth,db}=ctx;
  const row=rev?await one(db,'SELECT * FROM space_versions WHERE owner_id=? AND module=? AND item_id=? AND revision=?',
    auth.id,module,id,rev):await current(db,auth.id,id);
  need(row,404,'找不到该记录');
  const object=await ctx.env.PORTAL_FILES.get(row.object_key);
  need(object&&object.size===row.bytes,503,'暂时无法读取此版本');
  if(row.kind==='opinion'){
    const text=await object.text();
    await guard(ctx,scope).run();
    return json({...info(row),text});
  }
  await batch(db,[guard(ctx,scope),event(db,auth.id,'download',auth.id,module)]);
  const encoded=encodeURIComponent(row.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  return new Response(object.body,{headers:{...privateHeaders,'Content-Type':'application/octet-stream',
    'Content-Length':String(row.bytes),'Content-Disposition':"attachment; filename*=UTF-8''"+encoded}});
}
function conflict(latest){
  return new Problem(409,'另一台设备已保存新版本。请比较内容或保留为副本。',{revision:latest?.revision??0});
}
async function write(ctx,id){
  const {auth,request,db}=ctx,headers=request.headers,user=auth.id;
  need(headers.get('x-workspace-id')===user,403,'登录身份已变化，已停止同步');
  const key=headers.get('x-change-id'),kind=headers.get('x-kind'),base=headers.get('x-base-revision');
  need(validId(key)&&/^(0|[1-9]\d{0,8})$/.test(base)&&['opinion','file'].includes(kind));
  need(headers.get('x-consent')==='save',400,'请确认保存至个人空间');
  let name;
  try{name=decodeURIComponent(headers.get('x-title')||'').trim()}catch{throw new Problem(400,'名称无法识别')}
  need(name.length>0&&name.length<=100&&!/[<>\\/\x00-\x1f\x7f]/.test(name),400,'名称应为 1 到 100 个字符，不含路径分隔符');
  const bytes=await readBounded(request,kind==='file'?8*MB:65536);
  need(bytes.length,400,'请先填写内容或选择文件');
  if(kind==='opinion'){
    try{new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw new Problem(400,'审核意见须使用文本格式')}
  }
  const fingerprint=await digest(JSON.stringify([id,kind,name,base,await digest(bytes)]));
  const repeat=async()=>{
    const done=await idempotent(db,user,key);
    if(!done)return null;
    need(done.digest===fingerprint,409,'同一个变更编号不能覆盖另一份内容');
    await guard(ctx,scope).run();
    return json(info(done));
  };
  const previous=await repeat();if(previous)return previous;
  const old=await current(db,user,id),revision=Number(base);
  if(!old&&revision>0)throw new Problem(404,'找不到该记录');
  if((old?.revision||0)!==revision)throw conflict(old);
  need(!old||kind===old.kind,400,'不能替换记录类型');
  const totals=await amount(db,user);
  need(totals.used+bytes.length<=auth.quota,413,'空间不足。文件和历史版本均计入已用容量。');
  // Reserve first. Retries reuse the same operation key, even after an interrupted object write.
  const until=Date.now()+10*60000;
  const usage=`(SELECT COALESCE(SUM(bytes),0) FROM space_versions WHERE owner_id=?)
    +(SELECT COALESCE(SUM(bytes),0) FROM reservations WHERE owner_id=? AND until_ms>?)
    <=(SELECT quota FROM accounts WHERE id=?)`;
  const capacity=()=>gate(db,usage,user,user,Date.now(),user);
  const expected=()=>gate(db,`COALESCE((SELECT MAX(revision) FROM space_versions WHERE owner_id=? AND module=? AND item_id=?),0)=?`,user,module,id,revision);
  try{
    await batch(db,[guard(ctx,scope),expected(),
      sql(db,`INSERT INTO reservations(owner_id,request_id,object_key,item_id,digest,bytes,until_ms) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(owner_id,request_id) DO UPDATE SET until_ms=excluded.until_ms WHERE digest=excluded.digest`,
        user,key,'personal/'+user+'/'+module+'/'+uuid(),id,fingerprint,bytes.length,until),
      gate(db,'EXISTS(SELECT 1 FROM reservations WHERE owner_id=? AND request_id=? AND digest=?)',user,key,fingerprint),capacity()]);
    const staged=await one(db,'SELECT object_key FROM reservations WHERE owner_id=? AND request_id=? AND digest=?',user,key,fingerprint);
    need(staged,409,'操作已更新，请重试');
    const result=await ctx.env.PORTAL_FILES.put(staged.object_key,bytes,{httpMetadata:{contentType:'application/octet-stream'}});
    need(result&&result.size===bytes.length,503,'未收到完整上传回执');
    const now=Date.now();
    await batch(db,[guard(ctx,scope),expected(),capacity(),
      gate(db,'EXISTS(SELECT 1 FROM reservations WHERE owner_id=? AND request_id=? AND digest=? AND until_ms>?)',user,key,fingerprint,now),
      sql(db,`INSERT INTO space_versions(owner_id,module,item_id,revision,kind,name,object_key,bytes,modified,request_id,digest)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,user,module,id,revision+1,kind,name,staged.object_key,bytes.length,now,key,fingerprint),
      sql(db,'DELETE FROM reservations WHERE owner_id=? AND request_id=?',user,key),event(db,user,'sync',user,module)]);
    return json({id,name,kind,revision:revision+1,bytes:bytes.length,modified:now});
  }catch(error){
    if(error.status===409){
      const applied=await repeat();if(applied)return applied;
      const changed=await current(db,user,id);
      if((changed?.revision||0)!==revision)throw conflict(changed);
    }
    throw error;
  }
}
export async function space(ctx,parts){
  const a=check(ctx,scope),{db,request:r}=ctx;
  need(ctx.env.PORTAL_FILES,503,'文件存储尚未接通');
  const [id,mode,rev]=parts;
  if(r.method==='POST'&&parts.length===1&&id==='key'){
    const data=await content(r);
    need(!data.owner||data.owner===a.id,403,'登录身份已变化');
    const result=await batch(db,[guard(ctx,scope),
      sql(db,'INSERT OR IGNORE INTO outbox_keys VALUES(?,?)',a.id,generate()),
      sql(db,'SELECT material FROM outbox_keys WHERE owner_id=?',a.id)]);
    return json(result[2].results[0]);
  }
  if(r.method==='GET'&&parts.length===1&&id==='list')return enumerate(ctx,'');
  if(r.method==='POST'&&parts.length===1&&id==='find'){
    const {q}=await content(r);need(typeof q==='string');return enumerate(ctx,q);
  }
  need(validId(id),404,'未找到记录');
  if(r.method==='GET'&&mode==='history'&&parts.length===2){
    const list=await rows(db,`SELECT item_id,revision,name,kind,bytes,modified FROM space_versions
      WHERE owner_id=? AND module=? AND item_id=? ORDER BY revision DESC`,a.id,module,id);
    need(list.length,404,'未找到记录');
    await guard(ctx,scope).run();
    return json({items:list.map(info)});
  }
  if(r.method==='GET'&&parts.length===3&&mode==='v'&&/^[1-9]\d*$/.test(rev))return read(ctx,id,Number(rev));
  if(r.method==='GET'&&parts.length===1)return read(ctx,id);
  if(r.method==='PUT'&&parts.length===1){
    try{return await write(ctx,id)}
    catch(e){await event(db,a.id,'sync',a.id,module,null,e.status===409?'conflict':'failed').run();throw e}
  }
  throw new Problem(404,'未找到此操作');
}
