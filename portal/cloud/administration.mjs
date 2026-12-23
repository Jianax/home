import {batch,check,event,gate,guard,json,need,one,rows,sql,uuid,validId,Problem} from './base.mjs';
import {credentials,invitation,username,emailAddress,emailInvitation,lockedAccount,digest} from './credentials.mjs';
import {throttle} from './identity.mjs';
import {enabled,notifySubmission,queueLink} from './delivery.mjs';
const capability=(ctx,id)=>typeof id==='string'?ctx.registry.policies[id]?.scope:null;
const version=v=>need(Number.isSafeInteger(v)&&v>0);
const timeNow=()=>Date.now();
const userGate=(db,id,revision)=>gate(db,"EXISTS(SELECT 1 FROM accounts WHERE id=? AND revision=? AND owner=0)",id,revision);

const isRef=ref=>typeof ref==='string'&&/^JC-[A-Z0-9]{16}$/.test(ref);
const listed="COALESCE((SELECT value FROM content_versions WHERE key=? ORDER BY revision DESC LIMIT 1),'true')='true'";
function field(value,max){
  need(typeof value==='string'&&value.trim().length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value),400,'请检查申请内容与长度');
  return value.trim();
}

export async function submitApplication(ctx,b){
  const {db,registry,auth,request}=ctx;
  need(b&&typeof b==='object'&&!Array.isArray(b));
  const {ref,module}=b;
  need(isRef(ref)&&typeof module==='string'&&Object.hasOwn(registry.products,module)&&
    registry.products[module].status==='member'&&capability(ctx,module),400,'只可申请已开放的授权产品');
  const actor=auth?check(ctx):null;
  if(actor){
    need(!actor.owner,403,'站长可在后台管理申请，无需提交本人申请。');
    need(!ctx.scopes.has(capability(ctx,module)),409,'你已获得该产品的权限。');
    need(!b.email||emailAddress(b.email)===actor.username,403,'请使用当前登录邮箱');
  }
  const name=emailAddress(actor?.username||b.email);
  const purpose=field(b.purpose,480),team=field(b.team??'',60);
  need(purpose,400,'请简要说明用途');
  const fingerprint=await digest(JSON.stringify([name,module,purpose,team,actor?.id??null]));
  const prior=await one(db,'SELECT fingerprint FROM application_notes WHERE ref=?',ref);
  if(prior){
    need(prior.fingerprint===fingerprint,409,'该编号已提交。修改内容后请重新提交。');
    return json({received:true,ref});
  }
  const key='listing:'+module;
  need(await one(db,'SELECT 1 ok WHERE '+listed,key),400,'此产品暂不接受申请');
  await throttle(ctx,'application-client:'+(request.headers.get('CF-Connecting-IP')||'local'),24);
  await throttle(ctx,'application:'+module+':'+name,5);
  const now=timeNow(),id=uuid();
  const jobs=actor?[guard(ctx)]:[];
  if(actor)jobs.push(gate(db,'NOT EXISTS(SELECT 1 FROM grants WHERE user_id=? AND scope=?)',actor.id,capability(ctx,module)));
  jobs.push(
    gate(db,listed,key),
    // The reviewer is the assigned queue owner, never an approval. Public input cannot set an actor or scope.
    sql(db,`INSERT OR IGNORE INTO receipts(id,ref,username,module,status,received,changed,reviewer)
      SELECT ?,?,?,?,'pending',?,?,u.id FROM accounts u
      WHERE u.owner=1 AND u.status='active'
        AND NOT EXISTS(SELECT 1 FROM receipts WHERE username=? AND module=? AND status IN ('pending','more'))
        AND NOT EXISTS(SELECT 1 FROM application_notes WHERE ref=?)`,id,ref,name,module,now,now,name,module,ref),
    // Resubmissions can add a note to the open request without exposing another person's reference or replacing their text.
    sql(db,`INSERT OR IGNORE INTO application_notes(ref,receipt_id,submitter,purpose,team,fingerprint,submitted)
      SELECT ?,r.id,?,?,?,?,? FROM receipts r
      WHERE r.username=? AND r.module=? AND r.status IN ('pending','more')
        AND NOT EXISTS(SELECT 1 FROM receipts x WHERE x.ref=? AND x.id<>r.id)
      ORDER BY r.received DESC LIMIT 1`,ref,actor?.id??null,purpose,team,fingerprint,now,name,module,ref),
    sql(db,`INSERT INTO activity(at,actor,subject,module,action,result,ref)
      SELECT ?,?,?,?,'apply','ok',receipt_id FROM application_notes WHERE ref=? AND changes()>0`,
      now,actor?.id??null,actor?.id??null,module,ref),
    sql(db,`UPDATE receipts SET changed=?,revision=revision+1
      WHERE id=(SELECT receipt_id FROM application_notes WHERE ref=?) AND ref<>? AND changes()>0`,now,ref,ref),
    gate(db,'EXISTS(SELECT 1 FROM application_notes WHERE ref=? AND fingerprint=?)',ref,fingerprint),
    notifySubmission(db,ref,now)
  );
  await batch(db,jobs);
  return json({received:true,ref});
}

async function receive(ctx,b){
  const {db,auth:a}=ctx;
  const name=a.username.includes('@')?emailAddress(b.username):username(b.username);
  need(isRef(b.ref)&&capability(ctx,b.module),400,'请使用邮件中的申请编号和已开放的模块');
  const online=await one(db,'SELECT r.* FROM application_notes n JOIN receipts r ON r.id=n.receipt_id WHERE n.ref=?',b.ref);
  if(online){
    need(online.username===name&&online.module===b.module,409,'编号与已收到的申请不符');
    return json(online);
  }
  const id=uuid(),now=timeNow();
  await batch(db,[guard(ctx,'admin'),
    sql(db,`INSERT OR IGNORE INTO receipts(id,ref,username,module,status,received,changed,reviewer)
      VALUES(?,?,?,?,'pending',?,?,?)`,id,b.ref,name,b.module,now,now,a.id),
    sql(db,`INSERT INTO activity(at,actor,module,action,result,ref) SELECT ?,?,?,'receive','ok',? WHERE changes()>0`,now,a.id,b.module,id)
  ]);
  const row=await one(db,'SELECT * FROM receipts WHERE ref=?',b.ref);
  need(row.username===name&&row.module===b.module,409,'该编号已登记到另一份申请');
  return json(row);
}
async function decide(ctx,b){
  const {db,auth:a}=ctx;
  need(validId(b.id)&&['more','approved','rejected'].includes(b.state));version(b.revision);
  const r=await one(db,'SELECT * FROM receipts WHERE id=?',b.id);need(r,404,'找不到申请');
  if(['approved','rejected'].includes(r.status)){
    need(b.state===r.status,409,'已完成的申请不能重新裁决');
    return json({account:r.account_id,status:r.status,repeated:true});
  }
  need(r.revision===b.revision,409,'申请已更新，请重新核对');
  const jobs=[guard(ctx,'admin'),
    gate(db,"EXISTS(SELECT 1 FROM receipts WHERE id=? AND revision=? AND status IN ('pending','more'))",r.id,r.revision)];
  let account=null,invite,queued=false;
  const now=timeNow();
  if(b.state==='approved'){
    jobs.push(gate(db,listed,'listing:'+r.module));
    need(b.verified===true,400,'须先在线下核实申请人本人');
    need(Array.isArray(b.scopes)&&b.scopes.length===1&&!!capability(ctx,r.module)&&b.scopes[0]===capability(ctx,r.module),400,'仅可选择本次申请所对应的单项权限');
    const current=await one(db,'SELECT id,owner,status,revision FROM accounts WHERE username=?',r.username);
    if(current){
      need(!current.owner&&current.status==='active',409,'同名账号尚未激活、已停用或受保护，请先核对');
      need(b.match===current.id,409,'发现同名账号，请先核实账户归属并明确关联');
      account=current.id;
      jobs.push(userGate(db,current.id,current.revision),sql(db,'UPDATE accounts SET revision=revision+1 WHERE id=?',account));
    }else{
      need(!b.match,409,'关联的账号已发生变化');
      const byEmail=r.username.includes('@');
      const record=byEmail?lockedAccount():await credentials(b.initial,true);
      account=uuid();queued=byEmail&&!!await enabled(db);
      if(!queued)invite=byEmail?await emailInvitation(r.username,'setup'):await invitation();
      jobs.push(sql(db,"INSERT INTO accounts(id,username,owner,status,salt,verifier,cost,created) VALUES(?,?,0,'pending',?,?,?,?)",account,r.username,record.salt,record.verifier,record.cost,now));
      jobs.push(queued?queueLink(db,account,'setup',now,'admin'):sql(db,'INSERT INTO activations(user_id,digest,expires) VALUES(?,?,?)',account,invite.hashed,invite.expires));
    }
    jobs.push(sql(db,'INSERT OR IGNORE INTO grants VALUES(?,?,?,?)',account,b.scopes[0],now,a.id));
    jobs.push(event(db,a.id,'grant',account,r.module,b.scopes[0]));
  }
  jobs.push(sql(db,'UPDATE receipts SET status=?,revision=revision+1,reviewer=?,changed=?,account_id=? WHERE id=?',b.state,a.id,now,account,r.id));
  jobs.push(event(db,a.id,b.state,account,r.module,r.id));
  await batch(db,jobs);
  return json({account,status:b.state,queued,...(invite?{proof:invite.proof,expires:invite.expires,purpose:invite.purpose}:{})});
}

async function manage(ctx,task,b){
  const {db,auth:a}=ctx;
  need(validId(b.id));version(b.revision);
  const user=await one(db,'SELECT id,username,status,owner,activated,revision FROM accounts WHERE id=?',b.id);
  need(user,404,'账号不存在');need(!user.owner,403,'唯一站长受保护');
  need(user.revision===b.revision,409,'成员已更新，请刷新');
  const jobs=[guard(ctx,'admin'),userGate(db,b.id,b.revision)],now=timeNow();
  let action=task,field=null,module=null,invite;
  if(task==='grant'){
    need(typeof b.scope==='string'&&Object.hasOwn(ctx.registry.scopeLabels,b.scope)&&typeof b.enabled==='boolean');
    need(user.status==='active',409,'成员须先完成激活');
    action=b.enabled?'grant':'revoke';field=b.scope;module=b.scope.split(':')[0];
    jobs.push(b.enabled?sql(db,'INSERT OR IGNORE INTO grants VALUES(?,?,?,?)',user.id,b.scope,now,a.id):
      sql(db,'DELETE FROM grants WHERE user_id=? AND scope=?',user.id,b.scope));
  }else if(task==='quota'){
    need(Number.isSafeInteger(b.bytes)&&b.bytes>=0&&!!ctx.env.PORTAL_FILES,400,'请核实空间和配额');
    jobs.push(sql(db,'UPDATE accounts SET quota=? WHERE id=?',b.bytes,user.id));
  }else if(task==='status'){
    need(typeof b.enabled==='boolean');
    action=b.enabled?'restore':'disable';
    need(b.enabled?user.status==='disabled':user.status!=='disabled',409,'账号状态已变化');
    jobs.push(sql(db,'UPDATE accounts SET status=? WHERE id=?',b.enabled?(user.activated?'active':'pending'):'disabled',user.id));
    if(!b.enabled){
      jobs.push(sql(db,'UPDATE sessions SET ended=? WHERE user_id=? AND ended IS NULL',now,user.id));
      jobs.push(sql(db,'UPDATE activations SET used=? WHERE user_id=? AND used IS NULL',now,user.id));
      jobs.push(sql(db,'DELETE FROM grants WHERE user_id=?',user.id));
    }
  }else if(task==='recover'){
    need(b.verified===true&&user.status!=='disabled',400,'请先核实身份和账号状态');
    if(user.username.includes('@')&&await enabled(db)){
      jobs.push(sql(db,'UPDATE accounts SET revision=revision+1 WHERE id=?',user.id),
        queueLink(db,user.id,user.status==='active'?'reset':'setup',now,'admin'),event(db,a.id,'mail-link-issued',user.id));
      await batch(db,jobs);
      return json({ok:true,queued:true});
    }
    if(user.username.includes('@')){
      invite=await emailInvitation(user.username,user.status==='active'?'reset':'setup');
      action='mail-link-issued';
    }else{
      invite=await invitation();
      const next=await credentials(b.initial,true);
      jobs.push(sql(db,"UPDATE accounts SET status='pending',activated=NULL,salt=?,verifier=?,cost=? WHERE id=?",next.salt,next.verifier,next.cost,user.id));
      jobs.push(sql(db,'UPDATE sessions SET ended=? WHERE user_id=? AND ended IS NULL',now,user.id));
    }
    jobs.push(sql(db,'INSERT OR REPLACE INTO activations(user_id,digest,expires,used) VALUES(?,?,?,NULL)',user.id,invite.hashed,invite.expires));
  }else throw new Problem(404,'未知操作');
  jobs.push(sql(db,'UPDATE accounts SET revision=revision+1 WHERE id=?',user.id),event(db,a.id,action,user.id,module,field));
  await batch(db,jobs);
  return json({ok:true,...(invite?{proof:invite.proof,expires:invite.expires,purpose:invite.purpose}:{})});
}
async function accounts(ctx){
  const {db,auth:a}=ctx,now=Date.now();
  const list=await rows(db,`SELECT u.id,u.username,u.status,u.owner,u.quota,u.revision,u.last_login AS lastLogin,
    (SELECT MAX(r.at) FROM activity r WHERE r.subject=u.id AND r.action='password-request'
      AND r.at>? AND r.at>COALESCE((SELECT MAX(s.at) FROM activity s WHERE s.subject=u.id AND
        s.action IN ('activated','password-reset','mail-link-issued','password-change','disable')),0)) AS resetRequested,
    (SELECT MAX(last_seen) FROM sessions WHERE user_id=u.id) AS lastActive,
    (SELECT COUNT(*) FROM sessions WHERE user_id=u.id AND ended IS NULL AND expires>? AND mode='full') AS sessions,
    (SELECT group_concat(DISTINCT device) FROM sessions WHERE user_id=u.id AND ended IS NULL AND expires>? AND mode='full') AS devices,
    (SELECT group_concat(scope) FROM grants WHERE user_id=u.id) AS scopes,
    (SELECT COALESCE(SUM(bytes),0) FROM space_versions WHERE owner_id=u.id) AS used,
    (SELECT COALESCE(SUM(bytes),0) FROM reservations WHERE owner_id=u.id AND until_ms>?) AS reserved
    FROM accounts u ORDER BY owner DESC, created DESC LIMIT 200`,now-ctx.retention*86400000,now,now,now);
  await batch(db,[guard(ctx,'admin'),event(db,a.id,'account-query',null)]);
  const from=await one(db,'SELECT address FROM site_outbox WHERE id=1');
  const delivery=await one(db,`SELECT last_seen AS lastSeen,
    (SELECT count(*) FROM delivery_jobs WHERE state='ready') waiting,
    (SELECT count(*) FROM delivery_jobs WHERE state='failed' OR state='sending' AND claimed<?) problems
    FROM delivery_agent WHERE id=1 AND enabled=1`,now-600000);
  return json({accounts:list.map(x=>({...x,owner:!!x.owner,scopes:x.scopes?.split(',')||[]})),scopes:Object.keys(ctx.registry.scopeLabels),scopeLabels:ctx.registry.scopeLabels,sender:from?.address||null,delivery});
}
async function activity(ctx,query){
  const {db,auth:a}=ctx,conditions=['at>=?'],args=[Date.now()-ctx.retention*86400000];
  for(const [field,column] of [['user','subject'],['module','module'],['result','result']]){
    const value=query.get(field);
    if(value){need(value.length<=50);conditions.push(column+'=?');args.push(value)}
  }
  for(const [key,op] of [['from','>='],['to','<=']]){
    const v=query.get(key);
    if(v){need(/^\d{10,13}$/.test(v));conditions.push('at'+op+'?');args.push(Number(v))}
  }
  const events=await rows(db,'SELECT * FROM activity WHERE '+conditions.join(' AND ')+' ORDER BY at DESC,id DESC LIMIT 200',...args);
  await batch(db,[guard(ctx,'admin'),sql(db,'DELETE FROM activity WHERE at<?',args[0]),event(db,a.id,'activity-query',null)]);
  return json({events,retention:ctx.retention});
}
// Bounded, manual inventory. Never return user filenames, request IDs, object keys or content.
async function storage(ctx){
  const {db,auth:a}=ctx,bucket=ctx.env.PORTAL_FILES;
  need(bucket,503,'文件存储尚未接通');
  const cap=2000,now=Date.now();
  const stats=await one(db,`SELECT
    (SELECT COALESCE(SUM(bytes),0) FROM space_versions) AS personalBytes,
    (SELECT COALESCE(SUM(bytes),0) FROM media_assets) AS mediaBytes,
    (SELECT COALESCE(SUM(bytes),0) FROM reservations WHERE until_ms>?) AS reservedBytes,
    (SELECT COUNT(*) FROM reservations WHERE until_ms<=?) AS expired`,now,now);
  const refs=await rows(db,`SELECT object_key,bytes,1 AS committed FROM space_versions
    UNION ALL SELECT object_key,bytes,1 FROM media_assets
    UNION ALL SELECT object_key,bytes,0 FROM reservations LIMIT ?`,cap+1);
  const outstanding=new Map(refs.map(r=>[r.object_key,r]));
  let cursor,count=0,storedBytes=0,unreferenced=0,mismatches=0,complete=refs.length<=cap;
  for(let page=0;page<4;page++){
    const batchInfo=await bucket.list({limit:500,...(cursor?{cursor}:{})});
    for(const obj of batchInfo.objects){
      const record=outstanding.get(obj.key);
      count++;storedBytes+=obj.size;
      if(!record)unreferenced++;
      else if(obj.size!==record.bytes)mismatches++;
      outstanding.delete(obj.key);
    }
    if(!batchInfo.truncated)break;
    if(page===3||!batchInfo.cursor){complete=false;break}
    cursor=batchInfo.cursor;
  }
  const missing=[...outstanding.values()].filter(x=>x.committed).length;
  await batch(db,[guard(ctx,'admin'),event(db,a.id,'storage-query',null)]);
  return json({...stats,checkedAt:now,count,storedBytes,complete,limit:cap,
    ...(complete?{unreferenced,mismatches,missing}:{unreferenced:null,mismatches:null,missing:null})});
}
export async function admin(ctx,action,body,query){
  check(ctx,'admin');const {auth:a,db}=ctx;
  if(body){
    if(action==='receive')return receive(ctx,body);
    if(action==='decision')return decide(ctx,body);
    return manage(ctx,action,body);
  }
  if(action==='accounts')return accounts(ctx);
  if(action==='storage')return storage(ctx);
  if(action==='requests'){
    const pending="CASE status WHEN 'pending' THEN 0 WHEN 'more' THEN 1 ELSE 2 END,changed DESC,id";
    const list=await rows(db,'SELECT * FROM receipts ORDER BY '+pending+' LIMIT 200');
    const notes=await rows(db,`SELECT ref,receipt_id,purpose,team,submitted,submitter IS NOT NULL AS member
      FROM application_notes WHERE receipt_id IN (SELECT id FROM receipts ORDER BY ${pending} LIMIT 200)
      ORDER BY submitted DESC,rowid DESC LIMIT 1000`);
    const byId=new Map();
    for(const n of notes){
      if(!byId.has(n.receipt_id))byId.set(n.receipt_id,[]);
      byId.get(n.receipt_id).push({...n,member:!!n.member});
    }
    for(const r of list){
      r.notes=byId.get(r.id)||[];
      r.source=r.notes.length?'site':'mail';
    }
    await batch(db,[guard(ctx,'admin'),event(db,a.id,'receipt-query',null)]);
    return json({requests:list});
  }
  if(action==='activity')return activity(ctx,query);
  throw new Problem(404,'未找到操作');
}
