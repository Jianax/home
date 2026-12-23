import {normalizeChannelLinks} from './link-policy.js';

function createManagedSettings(config,settings,{fetch:fetcher=globalThis.fetch,protocol=()=>location.protocol,timeoutMs=10000}={}) {
  let managed=false,revision=0,password='',session=0,saving=false;
  function error(message,status=0,code=''){return Object.assign(Error(message),{status,code});}
  async function request(path,options={}) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetcher(path,{cache:'no-store',...options,signal:controller.signal});
      const type=response.headers.get('content-type')||'';
      if(!type.includes('application/json'))throw error('配置接口未返回有效 JSON',response.status,'API_ABSENT');
      let body;
      try{body=await response.json();}catch{throw error('配置接口返回的 JSON 无效',response.status,'INVALID_RESPONSE');}
      if(!response.ok)throw error(body?.error||'服务端请求失败',response.status,body?.code);
      if(!body||typeof body!=='object'||Array.isArray(body))throw error('配置响应格式不正确',response.status,'INVALID_RESPONSE');
      return body;
    }catch(e){
      if(e.name==='AbortError')throw error('请求超时，请重试。',0,'TIMEOUT');
      throw e;
    }finally{clearTimeout(timer);}
  }
  function readConfig(body,allowDefaults=false){
    if(!Number.isSafeInteger(body.revision)||body.revision<0)throw error('配置版本号无效',0,'INVALID_RESPONSE');
    const links=allowDefaults&&body.links===null&&body.revision===0?settings.defaults():body.links;
    return normalizeChannelLinks(links,{count:config.links.length});
  }
  async function load(){
    if(!['http:','https:'].includes(protocol()))return false;
    try{
      const body=await request('/api/config');
      if(body.managed!==true)throw error('全站配置响应格式不正确',0,'INVALID_RESPONSE');
      const links=readConfig(body,true);
      config.links=links;revision=body.revision;managed=true;
    }catch(e){
      // A static HTTP preview has no API. A failing API must never enable local writes.
      if(!managed&&protocol()==='http:'&&(e.status===404||e.status===405||e.status===200&&e.code==='API_ABSENT'))return false;
      throw error('全站配置暂时不可用，请重试。',e.status,e.code);
    }
    return managed;
  }
  async function login(value){
    if(!managed)return true;
    const currentSession=session;
    const body=await request('/api/admin/auth',{method:'POST',headers:{authorization:'Bearer '+value}});
    if(currentSession!==session)throw error('设置已关闭，请重新解锁。',0,'SESSION_CLOSED');
    if(body.ok!==true)throw error('验证响应格式不正确',0,'INVALID_RESPONSE');
    password=value;return true;
  }
  async function save(draft){
    if(saving)throw error('正在保存，请稍候。',0,'BUSY');
    if(!managed)return settings.commitLinks(draft);
    if(!password)throw error('请先解锁设置。',401,'UNAUTHORIZED');
    const links=normalizeChannelLinks(draft,{count:config.links.length});
    const currentSession=session;saving=true;
    try{
      const body=await request('/api/admin/config',{method:'PUT',headers:{'content-type':'application/json',authorization:'Bearer '+password},body:JSON.stringify({links,revision})});
      if(currentSession!==session)throw error('设置会话已关闭，请重新读取全站配置。',0,'SESSION_CLOSED');
      const saved=readConfig(body);
      if(body.revision!==revision+1)throw error('保存响应版本号不匹配，请重新读取配置。',0,'INVALID_RESPONSE');
      config.links=saved;revision=body.revision;return settings.draft();
    }catch(e){if(e.status===401){password='';session++;}throw e;}
    finally{saving=false;}
  }
  return {load,login,save,managed:()=>managed,authenticated:()=>!!password,logout:()=>{password='';session++;}};
}
export {createManagedSettings};
