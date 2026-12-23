import {sql,rows,one,batch,gate,check,need,json,event,uuid,Problem} from './base.mjs';
import {validPassword,credentials,username,generate,digest} from './credentials.mjs';

const sessionName='__Host-jclaw';
const cookie=(value,seconds)=>sessionName+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds;
export const clearCookie=()=>cookie('',0);
const bad='用户名、密码或激活凭证无效';
const device=ua=>{
  const browser=/Edg\//.test(ua)?'Edge':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'浏览器';
  return browser+' · '+(/Mobile|Android/i.test(ua)?'移动设备':'电脑');
};
export async function context(request,env){
  const token=(request.headers.get('cookie')||'').split(/;\s*/).find(x=>x.startsWith(sessionName+'='))?.slice(sessionName.length+1);
  const db=env.PORTAL_DB,now=Date.now();
  const auth=token&&/^[-_\w]{43}$/.test(token)?await one(db,`
    SELECT a.id,a.username,a.status,a.owner,a.quota,a.revision,s.id AS session,s.mode,s.last_seen,s.expires
    FROM sessions s JOIN accounts a ON a.id=s.user_id
    WHERE s.digest=? AND s.ended IS NULL AND s.expires>? AND a.status<>'disabled'
    AND (s.mode='change' OR a.status='active')`,await digest(token),now):null;
  const scopes=new Set();
  if(auth){
    if(auth.mode==='full')for(const row of await rows(db,'SELECT scope FROM grants WHERE user_id=?',auth.id))scopes.add(row.scope);
    const passive=new URL(request.url).pathname==='/api/portal/session';
    if(!passive&&now-auth.last_seen>60000)await sql(db,'UPDATE sessions SET last_seen=? WHERE id=? AND ended IS NULL',now,auth.session).run();
  }
  return {request,db,env,auth,scopes};
}
export const publicUser=ctx=>ctx.auth?{id:ctx.auth.id,name:ctx.auth.username,
  owner:ctx.auth.mode==='full'&&!!ctx.auth.owner,changeRequired:ctx.auth.mode==='change',
  revision:ctx.auth.revision,expires:ctx.auth.expires,scopes:[...ctx.scopes]}:null;

async function throttle(ctx,key,limit){
  const now=Date.now(),bucket=await digest('portal-signin:'+key);
  const count=await one(ctx.db,`INSERT INTO throttles VALUES (?,?,1)
   ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN until_ms<? THEN 1 ELSE attempts+1 END,
   until_ms=CASE WHEN until_ms<? THEN excluded.until_ms ELSE until_ms END RETURNING attempts`,
   bucket,now+15*60000,now,now);
  need(count.attempts<=limit,429,'尝试次数较多，请稍后重试');
}
export async function login(ctx,body){
  const {db,request}=ctx;
  const name=username(body.username);
  await throttle(ctx,'client:'+(request.headers.get('CF-Connecting-IP')||'local'),80);
  await throttle(ctx,'user:'+name,16);
  const user=await one(db,'SELECT * FROM accounts WHERE username=?',name);
  const ok=await validPassword(body.password,user);
  const limited=user?.status==='pending';
  const proof=limited&&typeof body.proof==='string'&&body.proof.length===43?await digest(body.proof):'';
  const activeProof=limited&&!!proof&&await one(db,'SELECT 1 FROM activations WHERE user_id=? AND digest=? AND used IS NULL AND expires>?',user.id,proof,Date.now());
  if(!ok||user.status==='disabled'||limited&&!activeProof){
    await event(db,null,'login',user?.id||null,null,null,'denied').run();
    throw new Problem(401,bad);
  }
  const now=Date.now(),seconds=limited?600:28800,sid=uuid(),session=generate();
  const jobs=[gate(db,"EXISTS(SELECT 1 FROM accounts WHERE id=? AND status=? AND revision=? AND verifier=?)",user.id,user.status,user.revision,user.verifier)];
  if(limited){
    jobs.push(gate(db,'EXISTS(SELECT 1 FROM activations WHERE user_id=? AND digest=? AND used IS NULL AND expires>?)',user.id,proof,now));
    jobs.push(sql(db,'UPDATE activations SET used=? WHERE user_id=?',now,user.id));
  }else{
    jobs.push(sql(db,'UPDATE accounts SET last_login=? WHERE id=?',now,user.id));
  }
  if(ctx.auth)jobs.push(sql(db,'UPDATE sessions SET ended=? WHERE id=? AND ended IS NULL',now,ctx.auth.session));
  jobs.push(sql(db,'INSERT INTO sessions(id,digest,user_id,mode,created,last_seen,expires,device) VALUES(?,?,?,?,?,?,?,?)',
    sid,await digest(session),user.id,limited?'change':'full',now,now,now+seconds*1000,device(request.headers.get('user-agent')||'')));
  jobs.push(event(db,user.id,limited?'activation':'login',user.id,null,sid));
  jobs.push(sql(db,'DELETE FROM throttles WHERE until_ms<?',now));
  jobs.push(sql(db,'DELETE FROM activity WHERE at<?',now-ctx.retention*86400000));
  await batch(db,jobs);
  return json({changeRequired:limited},200,{'Set-Cookie':cookie(session,seconds)});
}
export async function logout(ctx){
  if(ctx.auth)await batch(ctx.db,[
    sql(ctx.db,'UPDATE sessions SET ended=? WHERE id=?',Date.now(),ctx.auth.session),
    event(ctx.db,ctx.auth.id,'logout',ctx.auth.id,null,ctx.auth.session)
  ]);
  return json({ok:true},200,{'Set-Cookie':clearCookie()});
}
export async function password(ctx,body){
  const {auth:a,db}=ctx;
  need(a,401,'登录已过期');
  await throttle(ctx,'password:'+a.id,10);
  const user=await one(db,'SELECT * FROM accounts WHERE id=?',a.id);
  need(await validPassword(body.current,user),400,'当前密码不正确');
  need(body.current!==body.next&&body.next!==a.username,400,'请使用不同的个人密码');
  const next=await credentials(body.next);
  const now=Date.now();
  await batch(db,[
    gate(db,`EXISTS(SELECT 1 FROM sessions s JOIN accounts a ON a.id=s.user_id
      WHERE s.id=? AND s.ended IS NULL AND s.expires>? AND a.id=? AND a.status<>'disabled' AND a.verifier=?)`,a.session,now,a.id,user.verifier),
    sql(db,`UPDATE accounts SET salt=?,verifier=?,cost=?,activated=COALESCE(activated,?),status='active',revision=revision+1 WHERE id=?`,
      next.salt,next.verifier,next.cost,now,a.id),
    sql(db,'UPDATE sessions SET ended=? WHERE user_id=? AND ended IS NULL',now,a.id),
    sql(db,'UPDATE activations SET used=? WHERE user_id=? AND used IS NULL',now,a.id),
    event(db,a.id,a.mode==='full'?'password-change':'activated')
  ]);
  return json({loginRequired:true},200,{'Set-Cookie':clearCookie()});
}
