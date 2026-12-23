export class Problem extends Error{
  constructor(status,message,extra){super(message);this.status=status;this.extra=extra}
}
export function need(value,status=400,message='请核对输入内容',extra){if(!value)throw new Problem(status,message,extra)}
export const uuid=()=>crypto.randomUUID();
export const validId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
export const sql=(db,query,...params)=>params.length?db.prepare(query).bind(...params):db.prepare(query);
export const one=(db,query,...params)=>sql(db,query,...params).first();
export const rows=async(db,query,...params)=>(await sql(db,query,...params).all()).results;
export const gate=(db,condition,...args)=>sql(db,`INSERT INTO gates(id,ok) VALUES(1,CASE WHEN (${condition}) THEN 1 ELSE 0 END) ON CONFLICT(id) DO UPDATE SET ok=excluded.ok`,...args);
export const event=(db,actor,action,subject=actor,module=null,ref=null,result='ok')=>
  sql(db,'INSERT INTO activity(at,actor,subject,module,action,result,ref) VALUES(?,?,?,?,?,?,?)',Date.now(),actor,subject,module,action,result,ref);
export async function batch(db,jobs){
  try{return await db.batch(jobs)}
  catch(err){
    if(/portal_precondition|UNIQUE constraint|fixed identity/i.test(String(err.message)))throw new Problem(409,'状态已改变，请刷新后重试');
    throw err;
  }
}
export const deny='请先登录';
export function check(ctx,scope=''){
  const a=ctx.auth;
  need(a,401,deny);
  need(a.mode==='full'&&a.status==='active',403,'请先完成首次改密');
  if(scope==='admin')need(a.owner,403,'需要站长权限');
  else if(scope)need(ctx.scopes.has(scope),403,'该操作尚未获得授权');
  return a;
}
function access(ctx,scope){
  const a=check(ctx,scope);
  const flags=scope==='admin'?'AND u.owner=1':scope?'AND EXISTS(SELECT 1 FROM grants g WHERE g.user_id=u.id AND g.scope=?)':'';
  const listed=ctx.workspace?`AND u.revision=? AND COALESCE(
      (SELECT value FROM content_versions WHERE key=? ORDER BY revision DESC LIMIT 1),'true')='true'`:'';
  const where=`EXISTS(SELECT 1 FROM sessions s INNER JOIN accounts u ON u.id=s.user_id
    WHERE s.id=? AND u.id=? AND u.status='active' AND s.mode='full' AND s.ended IS NULL AND s.expires>?
    ${flags} ${listed})`;
  return [where,a.session,a.id,Date.now(),...(scope&&scope!=='admin'?[scope]:[]),...(ctx.workspace?[a.revision,'listing:'+ctx.workspace.id]:[])];
}
export function guard(ctx,scope=''){return gate(ctx.db,...access(ctx,scope))}
export async function recheck(ctx,scope=''){
  const [where,...params]=access(ctx,scope);
  const pass=await one(ctx.db,'SELECT 1 AS ok WHERE '+where,...params);
  need(pass?.ok===1,403,'访问状态已变化，请重新核实权限');
}
export function range(header,size){
  const m=/^bytes=(\d*)-(\d*)$/.exec(header);
  need(m&&(m[1]||m[2]),416,'无效的读取范围');
  const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
  need(start<=end,416,'无效的读取范围');
  return {offset:start,length:end-start+1};
}
export const privateHeaders={'Cache-Control':'private, no-store','Content-Type':'application/json;charset=utf-8',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
export function json(value,status=200,headers={}){
  return new Response(JSON.stringify(value),{status,headers:{...privateHeaders,...headers}});
}
export async function content(request,max=16384){
  need(request.headers.get('content-type')?.split(';')[0]==='application/json',415,'仅接受 JSON');
  const bytes=await readBounded(request,max);
  let parsed;try{parsed=JSON.parse(new TextDecoder().decode(bytes))}catch{throw new Problem(400,'格式不正确')}
  need(parsed&&typeof parsed==='object'&&!Array.isArray(parsed));
  return parsed;
}
export async function readBounded(request,max){
  need(Number(request.headers.get('content-length')||0)<=max,413,'内容超过本次传输上限');
  need(request.body,400,'内容为空');
  const stream=request.body.getReader();
  const chunks=[];let size=0;
  while(true){
    const {done,value}=await stream.read();if(done)break;
    size+=value.byteLength;
    if(size>max){await stream.cancel();throw new Problem(413,'内容超过本次传输上限')}
    chunks.push(value);
  }
  const data=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength}
  return data;
}
