import {context,publicUser,login,password,logout} from './identity.mjs';
import {check,content,json,need,Problem,event,sql} from './base.mjs';
import {admin} from './administration.mjs';
import {space} from './space.mjs';

const safeOrigin=url=>url.origin==='https://www.jclaw.top'||url.protocol==='http:'&&url.hostname==='127.0.0.1';
const catalogPath=path=>['home','catalog'].includes(path)||/^modules\/[a-z0-9-]+$/.test(path);
const scopeMap={review:'review:workspace',workbench:'workbench:use',learning:'learning:use'};
async function catalog(ctx,request,project){
  const capabilities={};
  if(ctx.auth?.mode==='full')for(const [id,key] of Object.entries(scopeMap)){
    capabilities[id]={authorized:ctx.scopes.has(key),download:false};
  }
  const response=project(request,{capabilities});
  if(!response.ok)return response;
  const data=await response.json();
  for(const item of data.items||[data]){
    if(item.id==='review'&&item.authorized)item.capability='我的审核意见';
  }
  return json(data.items?{...data,connected:true,viewer:publicUser(ctx),retention:ctx.retention}:data);
}

export async function portalApi(request,env,project){
  const url=new URL(request.url),path=url.pathname.slice('/api/portal/'.length);
  const enabled=env.PORTAL_READY==='1'&&env.PORTAL_DB&&safeOrigin(url);
  if(!enabled)return project(request);
  try{
    const method=request.method;
    need(['GET','POST','PUT'].includes(method),405,'不支持该操作');
    if(method!=='GET')need(request.headers.get('origin')===url.origin,403,'请从当前网站操作');
    const ctx=await context(request,env);
    ctx.retention=Number(env.PORTAL_EVENT_DAYS);
    need(Number.isInteger(ctx.retention)&&ctx.retention>=1&&ctx.retention<=365,503,'活动记录保留期未配置');
    if(catalogPath(path))return await catalog(ctx,request,project);
    if(method==='GET'&&path==='session')return json({viewer:publicUser(ctx),retention:ctx.retention});
    if(path.startsWith('space/')){
      return await space(ctx,path.slice(6).split('/'));
    }
    if(path.startsWith('admin/')){
      if(path==='admin/panel.js'&&method==='GET'){
        check(ctx,'admin');
        const file=await env.ASSETS.fetch(new URL('/private/panel.js',request.url));
        need(file.ok,503,'管理工具暂不可用');
        return new Response(file.body,{headers:{'Content-Type':'text/javascript;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
      }
      need(method!=='PUT',405);
      return await admin(ctx,path.slice(6),method==='POST'?await content(request):null,url.searchParams);
    }
    if(method==='POST'){
      const data=await content(request);
      if(path==='login')return await login(ctx,data);
      if(path==='password')return await password(ctx,data);
      if(path==='logout')return await logout(ctx);
      if(path==='visit'){
        const u=check(ctx);need(Object.hasOwn(scopeMap,data.module)||data.module==='clinical');
        await event(ctx.db,u.id,'view-info',u.id,data.module).run();return json({ok:true});
      }
    }
    return json({error:'未找到操作'},404);
  }catch(error){
    if(error instanceof Problem)return json({error:error.message,...error.extra},error.status);
    // Never expose a server error, query, credential or business text to a browser or log.
    return json({error:'暂时无法核实操作，请稍后重试。'},503);
  }
}
