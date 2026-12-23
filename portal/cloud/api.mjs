import {context,publicUser,login,password,logout,requestReset,setEmailPassword} from './identity.mjs';
import {minimumPasswordLength} from './credentials.mjs';
import {dispatch} from './delivery.mjs';
import {check,content,json,need,Problem,event,sql} from './base.mjs';
import {admin,submitApplication} from './administration.mjs';
import {space} from './space.mjs';
import {liveOptions,manageContent,media,state,upload} from './publishing.mjs';

const safeOrigin=url=>url.origin==='https://www.jclaw.top'||url.protocol==='http:'&&url.hostname==='127.0.0.1';
const catalogPath=path=>['home','catalog'].includes(path)||/^modules\/[a-z0-9-]+$/.test(path);
async function catalog(ctx,request,project){
  const capabilities={};
  if(ctx.auth?.mode==='full')for(const [id,{scope:key}] of Object.entries(ctx.registry.policies)){
    capabilities[id]={authorized:ctx.scopes.has(key),download:false};
  }
  const {options,details,style}=await liveOptions(ctx,capabilities);
  const response=project(request,{...options,registry:ctx.registry});
  if(!response.ok)return response;
  const data=await response.json();
  for(const item of data.items||[data]){
    const copy=details[item.id];
    if(copy){
      if(!data.items){
        item.input=copy.input;item.output=copy.output;item.limit=copy.limit;item.blocks=copy.blocks;
        item.note={title:copy.title,body:copy.body};
      }
      if(!copy.enableLink){delete item.url;delete item.action}
      else if(item.url)item.action=copy.action;
    }
    const permissions=ctx.registry.policies[item.id];
    if(item.authorized&&permissions?.kinds.length){
      item.capability=permissions.capability;
      item.workspace={kinds:permissions.kinds};
    }
  }
  return json(data.items?{...data,style,connected:true,viewer:publicUser(ctx),retention:ctx.retention,minimumPasswordLength}:data);
}

export async function portalApi(request,env,project,registry){
  const url=new URL(request.url),path=url.pathname.slice('/api/portal/'.length);
  if(env.PORTAL_READY!=='1')return project(request);
  if(!safeOrigin(url))return json({error:'请访问正式域名'},404);
  if(!env.PORTAL_DB)return json({error:'暂时无法核对目录和授权'},503);
  try{
    const method=request.method;
    if(path==='delivery')return await dispatch(request,env.PORTAL_DB,registry);
    need(['GET','POST','PUT'].includes(method),405,'不支持该操作');
    if(method!=='GET')need(request.headers.get('origin')===url.origin,403,'请从当前网站操作');
    const ctx=await context(request,env);
    ctx.registry=registry;ctx.retention=Number(env.PORTAL_EVENT_DAYS);
    need(Number.isInteger(ctx.retention)&&ctx.retention>=1&&ctx.retention<=365,503,'活动记录保留期未配置');
    if(catalogPath(path))return await catalog(ctx,request,project);
    if(method==='GET'&&path.startsWith('media/'))return await media(ctx,path.split('/').slice(1));
    if(method==='GET'&&path==='session')return json({viewer:publicUser(ctx),retention:ctx.retention});
    if(method==='POST'&&path==='apply')return await submitApplication(ctx,await content(request,4500));
    const match=/^modules\/([a-z][a-z0-9-]*)\/space\/(.+)$/.exec(path);
    if(match)return await space(ctx,match[1],match[2].split('/'));
    // Keep the original path pointed at its original module, regardless of submitted fields.
    if(path.startsWith('space/'))return await space(ctx,'review',path.slice(6).split('/'));
    if(path.startsWith('admin/')){
      const [,kind,id,part]=path.split('/');
      if(kind==='content'&&method==='GET')return await state(ctx,id);
      if(kind==='assets'&&method==='PUT')return await upload(ctx,id,part);
      if(kind==='preview'&&method==='GET')return await media(ctx,path.split('/').slice(2),true);
      if(['prepare','publish','played'].includes(kind)&&method==='POST')return await manageContent(ctx,kind,await content(request));
      if(['admin/panel.js','admin/editor.js'].includes(path)&&method==='GET'){
        check(ctx,'admin');
        const file=await env.ASSETS.fetch(new URL('/private/'+kind,request.url));
        need(file.ok,503,'管理工具暂不可用');
        return new Response(file.body,{headers:{'Content-Type':'text/javascript;charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
      }
      need(method!=='PUT',405);
      return await admin(ctx,path.slice(6),method==='POST'?await content(request):null,url.searchParams);
    }
    if(method==='POST'){
      const data=await content(request);
      if(path==='login')return await login(ctx,data);
      if(path==='reset-request')return await requestReset(ctx,data);
      if(path==='set-password')return await setEmailPassword(ctx,data);
      if(path==='password')return await password(ctx,data);
      if(path==='logout')return await logout(ctx);
      if(path==='visit'){
        const u=check(ctx);need(typeof data.module==='string'&&Object.hasOwn(registry.products,data.module)&&registry.products[data.module].status!=='planned');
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
