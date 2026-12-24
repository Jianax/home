import {products,order,registry,mediaFields} from './products.mjs';

// Only these previously public entry pages may be opened. Business sites control their own sign-in.
const sites = new Set(['https://cth.jclaw.top/home','https://be-workbench.jclaw.top/','https://cv.jclaw.top/']);
export const planned = new Set(order.filter(id=>products[id].status==='planned'));
export function project(product,copy={},capability={}){
  const {id,kind,name,short,stage,keywords,steps,input,output,limit,edition}=product;
  const locked=planned.has(id)||product.status==='planned';
  const status=locked?'planned':product.status;
  const result={id,navigation:product.navigation,kind,name,short,stage,keywords,steps,input,output,limit,edition,status,
    summary:typeof copy.summary==='string' && copy.summary.trim()?copy.summary.trim():product.summary,
    requestable:!locked&&status==='member'&&capability.authorized!==true,
    authorized:!locked&&(status==='open'||capability.authorized===true),
    canDownload:!locked&&id==='review'&&capability.authorized===true&&capability.download===true,
    media:{...mediaFields}
  };
  const trailer=locked&&registry.filmExceptions[id]?.mode==='preview'&&capability.approvedPreview===true&&capability.media?.mode==='preview';
  if(locked&&!trailer)return result;
  if(product.application)result.application=product.application;
  if(result.requestable&&Array.isArray(product.applicationIdeas))result.applicationIdeas=product.applicationIdeas;
  if(product.prompt)result.prompt=product.prompt;
  if(!locked&&sites.has(product.url)){result.url=product.url;result.action=product.action}
  if(capability.media)for(const key of Object.keys(mediaFields)){
    if(locked&&['image','alt'].includes(key))continue;
    const v=capability.media[key];
    if(key==='duration'&&Number.isFinite(v)&&v>=0) result.media.duration=v;
    else if(key==='alt'&&typeof v==='string') result.media.alt=v;
    else if(typeof v==='string'&&/^\/(?:api\/portal\/)?media\/[\w./-]+$/.test(v)&&!v.includes('..')) result.media[key]=v;
  }
  if(result.media.video){
    if(typeof capability.media.label==='string')result.media.label=capability.media.label;
    if(['standard','preview','historical'].includes(capability.media.mode))result.media.mode=capability.media.mode;
    const source=capability.media.sourceEdition;
    if(typeof source==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(source))result.media.sourceEdition=source;
    if(result.media.captions)result.media.captionsDefault=capability.media.captionsDefault!==false;
  }
  return result;
}
const headers={'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
export const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const fold=s=>String(s||'').normalize('NFKC').toLowerCase().trim();

export function catalogResponse(request,options={}){
  const {products,order}=options.registry||registry;
  const {pathname,searchParams}=new URL(request.url);
  if(request.method!=='GET')return json({error:'仅可读取公开内容'},405);
  const omitted=new Set(options.hidden||[]);
  const visible=id=>Object.hasOwn(products,id)&&!omitted.has(id);
  const ids=order.filter(visible);
  const pins=[...new Set(options.order??order)].filter(visible);
  const snapshot=id=>project(products[id],options.overrides?.[id],options.capabilities?.[id]);
  const base='/api/portal/';
  const path=pathname.slice(base.length);
  if(path==='catalog'||path==='home'){
    const words=fold(searchParams.get('q')).split(/\s+/).filter(Boolean);
    const stage=searchParams.get('stage'),type=searchParams.get('type');
    const all=ids.map(snapshot);
    const items=(path==='home'?pins.map(snapshot):all).filter(p=>{
      const t=fold([p.name,p.short,p.kind,p.stage,p.keywords,p.summary].join(' '));
      return (!type||p.kind===type)&&(!stage||p.stage===stage)&&words.every(s=>t.includes(s));
    });
    return json({items:items.map(({steps,input,output,limit,...summary})=>summary),total:items.length,order:pins,types:[...new Set(all.map(x=>x.kind))],stages:[...new Set(all.map(x=>x.stage))]});
  }
  if(path.startsWith('modules/')){
    const key=path.slice('modules/'.length);
    if(visible(key))return json(snapshot(key));
  }
  return json({error:'项目不可用'},404);
}
