import {batch,check,content,event,gate,guard,json,need,one,privateHeaders,Problem,range,readBounded,recheck,rows,sql,uuid,validId} from './base.mjs';
import {digest,generate} from './credentials.mjs';

const MB=1024*1024;
function workspaceContext(ctx,id){
  const policy=ctx.registry.policies[id];
  need(policy?.kinds?.length&&ctx.registry.products[id]?.status==='member',404,'此模块尚未开放个人空间');
  check(ctx,policy.scope);
  return {...ctx,workspace:{id,scope:policy.scope,kinds:policy.kinds}};
}
const current=({db,auth,workspace},id)=>one(db,
  'SELECT * FROM space_versions WHERE owner_id=? AND module=? AND item_id=? ORDER BY revision DESC LIMIT 1',
  auth.id,workspace.id,id);
const amount=({db,auth,workspace})=>one(db,`SELECT
  COALESCE(SUM(bytes),0) AS used,MAX(CASE WHEN module=? THEN modified END) AS synced,
  COALESCE(SUM(CASE WHEN module=? THEN bytes ELSE 0 END),0) AS moduleUsed,
  (SELECT COALESCE(SUM(bytes),0) FROM reservations WHERE owner_id=? AND until_ms>?) AS reserved
  FROM space_versions WHERE owner_id=?`,workspace.id,workspace.id,auth.id,Date.now(),auth.id);
const info=row=>({id:row.item_id,name:row.name,kind:row.kind,revision:row.revision,bytes:row.bytes,modified:row.modified});
const objectPrefix=(user,module)=>'personal/'+user+'/'+module+'/';
const matchesObject=(row,user,module)=>row.object_key.startsWith(objectPrefix(user,module));

async function enumerate(ctx,query){
  const {db,auth,workspace}=ctx;
  need(typeof query==='string'&&query.length<=120);
  const data=await rows(db,`SELECT s.item_id,s.revision,s.name,s.kind,s.bytes,s.modified FROM space_versions s
    WHERE s.owner_id=? AND s.module=? AND s.revision=(SELECT MAX(v.revision) FROM space_versions v
      WHERE v.owner_id=s.owner_id AND v.module=s.module AND v.item_id=s.item_id)
    AND instr(lower(s.name),lower(?))>0 ORDER BY s.modified DESC,s.item_id`,auth.id,workspace.id,query.trim());
  const usage=await amount(ctx);
  await recheck(ctx,workspace.scope);
  return json({...usage,quota:auth.quota,remaining:Math.max(0,auth.quota-usage.used-usage.reserved),items:data.map(info)});
}
async function read(ctx,id,rev){
  const {auth,db,workspace:{id:module,scope,kinds}}=ctx;
  const row=rev?await one(db,'SELECT * FROM space_versions WHERE owner_id=? AND module=? AND item_id=? AND revision=?',
    auth.id,module,id,rev):await current(ctx,id);
  need(row&&kinds.includes(row.kind)&&matchesObject(row,auth.id,module),404,'找不到该记录');
  const header=row.kind==='file'&&ctx.request.headers.get('range');
  const slice=header?range(header,row.bytes):null;
  const object=await ctx.env.PORTAL_FILES.get(row.object_key,slice?{range:slice}:{});
  need(object&&object.size===row.bytes,503,'暂时无法读取此版本');
  if(row.kind==='opinion'){
    const text=await object.text();
    await recheck(ctx,scope);
    return json({...info(row),text});
  }
  await batch(db,[guard(ctx,scope),event(db,auth.id,'download',auth.id,module)]);
  const encoded=encodeURIComponent(row.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
  const headers={...privateHeaders,'Content-Type':'application/octet-stream','Accept-Ranges':'bytes',
    'Content-Length':String(slice?.length||row.bytes),'Content-Disposition':"attachment; filename*=UTF-8''"+encoded};
  if(slice)headers['Content-Range']='bytes '+slice.offset+'-'+(slice.offset+slice.length-1)+'/'+row.bytes;
  return new Response(object.body,{status:slice?206:200,headers});
}
function conflict(latest){
  return new Problem(409,'另一台设备已保存新版本。请比较内容或保留为副本。',{revision:latest?.revision??0});
}
const reused='同一个变更编号不能用于不同模块或内容';
async function write(ctx,id){
  const {auth,request,db,workspace:{id:module,scope,kinds}}=ctx,headers=request.headers,user=auth.id;
  need(headers.get('x-workspace-id')===user,403,'登录身份已变化，已停止同步');
  const key=headers.get('x-change-id'),kind=headers.get('x-kind'),base=headers.get('x-base-revision');
  need(validId(key)&&/^(0|[1-9]\d{0,8})$/.test(base)&&kinds.includes(kind));
  need(headers.get('x-consent')==='save',400,'请确认保存至个人空间');
  let name;
  try{name=decodeURIComponent(headers.get('x-title')||'').trim()}catch{throw new Problem(400,'名称无法识别')}
  need(name.length>0&&name.length<=100&&!/[<>\\/\x00-\x1f\x7f]/.test(name),400,'名称应为 1 到 100 个字符，不含路径分隔符');
  const bytes=await readBounded(request,kind==='file'?8*MB:65536);
  need(bytes.length,400,'请先填写内容或选择文件');
  if(kind==='opinion'){
    try{new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw new Problem(400,'内容须使用 UTF-8 文本格式')}
  }
  const fields=[id,kind,name,base,await digest(bytes)];
  const fingerprint=await digest(JSON.stringify(['space/v2',module,request.method,...fields]));
  const legacy=module==='review'?await digest(JSON.stringify(fields)):null;
  const revision=Number(base);
  const isSame=row=>row.module===module&&row.item_id===id&&row.bytes===bytes.length&&matchesObject(row,user,module)&&
    (row.digest===fingerprint||legacy!==null&&row.digest===legacy);
  async function repeat(){
    // Request IDs are unique per account. A collision in a different module reveals no item metadata.
    const done=await one(db,'SELECT * FROM space_versions WHERE owner_id=? AND request_id=?',user,key);
    if(!done)return null;
    need(isSame(done)&&done.kind===kind&&done.name===name&&done.revision===revision+1,409,reused);
    await recheck(ctx,scope);
    return json(info(done));
  }
  const previous=await repeat();if(previous)return previous;
  const prior=await one(db,'SELECT * FROM reservations WHERE owner_id=? AND request_id=?',user,key);
  if(prior)need(isSame(prior),409,reused);
  const old=await current(ctx,id);
  if(!old&&revision>0)throw new Problem(404,'找不到该记录');
  if((old?.revision||0)!==revision)throw conflict(old);
  need(!old||kind===old.kind,400,'不能替换记录类型');
  const totals=await amount(ctx);
  const lack='空间不足。文件、历史版本和同步中的预留均计入容量。';
  need(totals.used+bytes.length<=auth.quota,413,lack);
  const until=Date.now()+10*60000;
  const capacity=()=>gate(db,`(SELECT COALESCE(SUM(bytes),0) FROM space_versions WHERE owner_id=?)
    +(SELECT COALESCE(SUM(bytes),0) FROM reservations WHERE owner_id=? AND until_ms>?)
    <=(SELECT quota FROM accounts WHERE id=?)`,user,user,Date.now(),user);
  const expected=()=>gate(db,'COALESCE((SELECT MAX(revision) FROM space_versions WHERE owner_id=? AND module=? AND item_id=?),0)=?',user,module,id,revision);
  const binding=[user,module,key,id,fingerprint,bytes.length];
  const match='owner_id=? AND module=? AND request_id=? AND item_id=? AND digest=? AND bytes=?';
  const lease=()=>gate(db,'EXISTS(SELECT 1 FROM reservations WHERE '+match+' AND until_ms>?)',...binding,Date.now());
  try{
    await batch(db,[guard(ctx,scope),expected(),
      sql(db,`INSERT INTO reservations(owner_id,module,request_id,object_key,item_id,digest,bytes,until_ms) VALUES(?,?,?,?,?,?,?,?)
        ON CONFLICT(owner_id,request_id) DO UPDATE SET until_ms=excluded.until_ms,digest=excluded.digest
        WHERE reservations.module=excluded.module AND reservations.item_id=excluded.item_id
        AND reservations.bytes=excluded.bytes AND (reservations.digest=excluded.digest OR reservations.digest=?)`,
        user,module,key,objectPrefix(user,module)+uuid(),id,fingerprint,bytes.length,until,legacy),
      lease(),capacity()]);
    const staged=await one(db,'SELECT object_key FROM reservations WHERE '+match,...binding);
    need(staged&&matchesObject(staged,user,module),409,'操作已更新，请重试');
    const result=await ctx.env.PORTAL_FILES.put(staged.object_key,bytes,{httpMetadata:{contentType:'application/octet-stream'}});
    need(result&&result.size===bytes.length,503,'未收到完整上传回执');
    const now=Date.now();
    await batch(db,[guard(ctx,scope),expected(),capacity(),lease(),
      sql(db,`INSERT INTO space_versions(owner_id,module,item_id,revision,kind,name,object_key,bytes,modified,request_id,digest)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,user,module,id,revision+1,kind,name,staged.object_key,bytes.length,now,key,fingerprint),
      sql(db,'DELETE FROM reservations WHERE '+match,...binding),event(db,user,'sync',user,module)]);
    return json({id,name,kind,revision:revision+1,bytes:bytes.length,modified:now});
  }catch(error){
    if(error.status===409){
      await recheck(ctx,scope);
      const applied=await repeat();if(applied)return applied;
      const changed=await current(ctx,id);
      if((changed?.revision||0)!==revision)throw conflict(changed);
      const pending=await one(db,'SELECT * FROM reservations WHERE owner_id=? AND request_id=?',user,key);
      if(pending)need(isSame(pending),409,reused);
      const live=await amount(ctx);
      if(live.used+live.reserved+(pending?.until_ms>Date.now()?0:bytes.length)>auth.quota)throw new Problem(413,lack);
    }
    throw error;
  }
}
export async function space(parent,module,parts){
  const ctx=workspaceContext(parent,module);
  const {db,auth:a,request:r,workspace:{scope}}=ctx;
  need(ctx.env.PORTAL_FILES,503,'文件存储尚未接通');
  await recheck(ctx,scope);
  const [id,mode,rev]=parts;
  if(r.method==='POST'&&parts.length===1&&id==='key'){
    const data=await content(r);
    need(!data.owner||data.owner===a.id,403,'登录身份已变化');
    const original=module==='review';
    const result=await batch(db,[guard(ctx,scope),
      original?sql(db,'INSERT OR IGNORE INTO outbox_keys VALUES(?,?)',a.id,generate()):
        sql(db,'INSERT OR IGNORE INTO workspace_keys(owner_id,module,material) VALUES(?,?,?)',a.id,module,generate()),
      original?sql(db,'SELECT material FROM outbox_keys WHERE owner_id=?',a.id):
        sql(db,'SELECT material FROM workspace_keys WHERE owner_id=? AND module=?',a.id,module)]);
    return json(result[2].results[0]);
  }
  if(r.method==='GET'&&parts.length===1&&id==='list')return enumerate(ctx,'');
  if(r.method==='POST'&&parts.length===1&&id==='find')return enumerate(ctx,(await content(r)).q);
  need(validId(id),404,'未找到记录');
  if(r.method==='GET'&&mode==='history'&&parts.length===2){
    const list=await rows(db,`SELECT item_id,revision,name,kind,bytes,modified FROM space_versions
      WHERE owner_id=? AND module=? AND item_id=? ORDER BY revision DESC`,a.id,module,id);
    need(list.length,404,'未找到记录');
    await recheck(ctx,scope);
    return json({items:list.map(info)});
  }
  if(r.method==='GET'&&parts.length===3&&mode==='v'&&/^[1-9]\d*$/.test(rev))return read(ctx,id,Number(rev));
  if(r.method==='GET'&&parts.length===1)return read(ctx,id);
  if(r.method==='PUT'&&parts.length===1){
    try{return await write(ctx,id)}
    catch(e){
      const result=({401:'expired',403:'denied',409:'conflict',413:'quota'})[e.status]||'failed';
      await event(db,a.id,'sync',a.id,module,null,result).run();
      throw e;
    }
  }
  throw new Problem(404,'未找到此操作');
}
