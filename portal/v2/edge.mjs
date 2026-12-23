import {handleApi} from './server/config-api.js';
import {portalApi} from './server/cloud/api.mjs';
import {products,order,editions} from './server/products.mjs';
import {catalogResponse,json} from './server/catalog-api.mjs';
import {documentPath,paths,security,extras} from './server/static.mjs';
import {version,release} from './server/version.mjs';

const publicAssets=new Set(paths.map(name=>'/v2/'+name));
for(const path of extras)publicAssets.add('/'+path);

function complete(response,kind='asset'){
  const headers=new Headers(response.headers);
  if(kind!=='tv')for(const [name,value] of Object.entries(security))headers.set(name,value);
  headers.set('X-Jclaw-Revision',version);
  // Automatic edge script injection conflicts with the portal's self-only CSP.
  // Scope this to public portal documents. TV and APIs keep their own policy.
  headers.set('Cache-Control',kind==='document'?'no-cache, must-revalidate, no-transform':'no-cache, must-revalidate');
  headers.set('X-Content-Type-Options','nosniff');
  return new Response(response.body,{status:response.status,headers});
}

export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const path=url.pathname;
    if(path.startsWith('/api/portal/'))return portalApi(request,env,catalogResponse,{products,order,editions});
    if(path.startsWith('/api/'))return handleApi(request,env);
    if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'不支持此操作'},405);
    if(path==='/version.json')return json({revision:version,release});
    if(path==='/tv'||path==='/tv/index.html')return Response.redirect(new URL('/tv/',url),302);
    if(path==='/index.html')return Response.redirect(new URL('/',url),302);
    if(path==='/tv/')return complete(await env.ASSETS.fetch(request),'tv');
    if(documentPath(path)){
      url.pathname='/';
      url.search='';
      return complete(await env.ASSETS.fetch(new Request(url,request)),'document');
    }
    if(publicAssets.has(path))return complete(await env.ASSETS.fetch(request));
    return complete(new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="color-scheme" content="dark"><title>404 · jclaw</title><body style="background:#07121b;color:#eff6fc;font:18px system-ui;margin:12%"><h1>找不到这个页面</h1><a style="color:#87e2d1" href="/">返回 jclaw</a></body></html>',{status:404,headers:{'content-type':'text/html;charset=utf-8'}}),'document');
  }
};
