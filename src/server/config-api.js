import {normalizeChannelLinks} from '../settings/link-policy.js';
const KEY='site-config-v1',MAX_BODY_BYTES=16000;
const encoder=new TextEncoder();
const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{
  status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}
});
const normalizeLinks=value=>normalizeChannelLinks(value);

async function sameSecret(a,b){
  if(a.length>512)return false;
  const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',encoder.encode(a)),crypto.subtle.digest('SHA-256',encoder.encode(b))]);
  const left=new Uint8Array(x),right=new Uint8Array(y);let diff=0;
  for(let i=0;i<left.length;i++)diff|=left[i]^right[i];
  return diff===0;
}

async function readBody(request){
  if(Number(request.headers.get('content-length')||0)>MAX_BODY_BYTES)throw Object.assign(Error('请求过大'),{status:413});
  if(!request.body)throw Object.assign(Error('JSON 无效'),{status:400});
  const reader=request.body.getReader(),chunks=[];let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>MAX_BODY_BYTES){await reader.cancel();throw Object.assign(Error('请求过大'),{status:413});}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch{throw Object.assign(Error('JSON 无效'),{status:400});}
}

function savedConfig(saved){
  if(saved===null)return {links:null,revision:0};
  if(!saved||!Number.isSafeInteger(saved.revision)||saved.revision<0)throw Error('Invalid stored revision');
  return {links:normalizeLinks(saved.links),revision:saved.revision};
}

async function handleApi(request,env){
  const url=new URL(request.url),path=url.pathname;
  const methods={'/api/config':'GET','/api/admin/auth':'POST','/api/admin/config':'PUT'};
  if(!Object.hasOwn(methods,path))return json({error:'未找到接口',code:'NOT_FOUND'},404);
  if(request.method!==methods[path])return json({error:'请求方法不支持',code:'METHOD_NOT_ALLOWED'},405,{allow:methods[path]});
  if(!env.SITE_CONFIG||!env.ADMIN_PASSWORD)return json({error:'服务端配置尚未完成',code:'CONFIG_UNAVAILABLE'},503);
  try{
    if(path==='/api/config')return json({managed:true,...savedConfig(await env.SITE_CONFIG.get(KEY,'json'))});
    if(request.headers.get('origin')!==url.origin)return json({error:'请求来源不匹配',code:'ORIGIN_MISMATCH'},403);
    const auth=request.headers.get('authorization')||'';
    if(!auth.startsWith('Bearer ')||!await sameSecret(auth.slice(7),env.ADMIN_PASSWORD))return json({error:'密码错误',code:'UNAUTHORIZED'},401);
    if(path==='/api/admin/auth')return json({ok:true});
    let payload,links;
    try{payload=await readBody(request);links=normalizeLinks(payload?.links);}
    catch(e){return json({error:e.message,code:'INVALID_CONFIG'},e.status||400);}
    if(!Number.isSafeInteger(payload.revision)||payload.revision<0)return json({error:'配置版本号无效',code:'INVALID_REVISION'},400);
    const current=savedConfig(await env.SITE_CONFIG.get(KEY,'json'));
    if(current.revision!==payload.revision)return json({error:'配置已由其他管理员修改，请读取最新配置后重试。',code:'CONFLICT'},409);
    if(current.revision===Number.MAX_SAFE_INTEGER)return json({error:'配置版本号已超出可保存范围',code:'INVALID_REVISION'},400);
    const next={links,revision:current.revision+1,updatedAt:new Date().toISOString()};
    await env.SITE_CONFIG.put(KEY,JSON.stringify(next));return json(next);
  }catch{
    return json({error:'配置服务暂时不可用，请稍后重试。',code:'CONFIG_UNAVAILABLE'},503);
  }
}

export {handleApi,normalizeLinks};
