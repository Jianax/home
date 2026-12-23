import {sql,one,batch,gate,need,json,uuid,content,validId} from './base.mjs';
import {emailInvitation,emailAddress,digest} from './credentials.mjs';

export const enabled=db=>one(db,'SELECT 1 AS enabled FROM delivery_agent WHERE id=1 AND enabled=1');
export function notifySubmission(db,ref,now){
  return sql(db,`INSERT OR IGNORE INTO delivery_jobs(id,dedup,kind,account,receipt,created)
    SELECT ?,'application:'||n.ref,'application',r.reviewer,r.id,?
    FROM application_notes n JOIN receipts r ON n.receipt_id=r.id
    WHERE n.ref=? AND EXISTS(SELECT 1 FROM delivery_agent WHERE id=1 AND enabled=1)`,uuid(),now,ref);
}
export function queueLink(db,userId,kind,now,source){
  // Coalesce public requests before issuing any new link. A stale job cannot reset a changed password.
  const cooldown=source==='public'?120000:0;
  return sql(db,`INSERT INTO delivery_jobs(id,dedup,kind,account,revision,created)
    SELECT ?,?,?,id,revision,? FROM accounts WHERE id=? AND status=? AND
    NOT EXISTS(SELECT 1 FROM delivery_jobs WHERE account=? AND kind=? AND
      (state='ready' AND revision=accounts.revision OR created>? AND state IN ('sent','sending')))`,
    uuid(),uuid(),kind,now,userId,kind==='setup'?'pending':'active',userId,kind,now-cooldown);
}

const site='https://www.jclaw.top/';
export async function dispatch(request,db,registry){
  need(request.method==='POST'&&!request.headers.has('cookie'),403);
  const header=request.headers.get('authorization')||'';
  need(/^Bearer [A-Za-z0-9_-]{43,160}$/.test(header),403);
  const fingerprint=await digest(header.slice(7));
  const agent=await one(db,`SELECT s.address,a.last_seen FROM delivery_agent a JOIN site_outbox s ON a.id=s.id
    WHERE a.enabled=1 AND a.fingerprint=?`,fingerprint);
  need(agent,403);
  const b=await content(request,1200),now=Date.now();
  need(b.sender===agent.address,403);
  if(b.ack){
    need(validId(b.ack)&&typeof b.sent==='boolean');
    await sql(db,"UPDATE delivery_jobs SET state=?,completed=? WHERE id=? AND state='sending'",b.sent?'sent':'failed',now,b.ack).run();
    return json({ok:true});
  }
  if(!agent.last_seen||now-agent.last_seen>180000){
    await sql(db,'UPDATE delivery_agent SET last_seen=? WHERE id=1 AND fingerprint=?',now,fingerprint).run();
  }
  if(b.pause===true)return json({job:null});
  const job=await one(db,`SELECT j.*,a.username,a.status,a.owner,a.revision current_revision,r.module,r.ref
    FROM delivery_jobs j JOIN accounts a ON a.id=j.account LEFT JOIN receipts r ON r.id=j.receipt
    WHERE j.state='ready' ORDER BY CASE j.kind WHEN 'reset' THEN 0 WHEN 'setup' THEN 1 ELSE 2 END,j.created LIMIT 1`);
  if(!job)return json({job:null});
  const to=emailAddress(job.username);
  const link=['setup','reset'].includes(job.kind);
  const expected=job.kind==='setup'?'pending':'active';
  if(job.status!==expected||(link?job.revision!==job.current_revision:!job.owner)||
     now-job.created>(job.kind==='reset'?3600000:86400000)){
    await sql(db,"UPDATE delivery_jobs SET state='stale',completed=? WHERE id=? AND state='ready'",now,job.id).run();
    return json({skip:true});
  }
  const jobs=[
    gate(db,"EXISTS(SELECT 1 FROM delivery_jobs WHERE id=? AND state='ready')",job.id),
    gate(db,"EXISTS(SELECT 1 FROM accounts WHERE id=? AND revision=? AND status=?)",job.account,job.current_revision,expected),
    gate(db,"EXISTS(SELECT 1 FROM delivery_agent WHERE enabled=1 AND fingerprint=?)",fingerprint),
    sql(db,"UPDATE delivery_jobs SET state='sending',claimed=? WHERE id=?",now,job.id)
  ];
  let subject,text;
  if(link){
    const invite=await emailInvitation(to,job.kind),setup=job.kind==='setup';
    jobs.push(sql(db,'INSERT OR REPLACE INTO activations(user_id,digest,expires,used) VALUES(?,?,?,NULL)',job.account,invite.hashed,invite.expires));
    subject=setup?'JCLAW｜首次设置密码':'JCLAW｜重置密码';
    text=(setup?'你的申请已通过审核。请在 24 小时内打开以下链接设置密码。':'请在 1 小时内打开以下链接重置密码。')+
      '\n\n'+site+'#'+job.kind+'/'+invite.proof+'\n\n链接仅可使用一次。请勿转发。若非本人申请，请忽略。';
  }else if(job.kind==='application'){
    subject='JCLAW｜收到新的权限申请';
    text='申请产品：'+(registry.products[job.module]?.name||job.module)+'\n申请编号：'+job.ref+'\n\n请登录站长后台审核。\n'+site+'#admin/requests';
  }else{
    need(job.kind==='test'&&job.owner===1,403);
    subject='JCLAW 发信测试';text='这是 JCLAW 自动邮件服务的验证邮件，无需回复。';
  }
  await batch(db,jobs);
  return json({job:{id:job.id,to,subject,text}});
}
