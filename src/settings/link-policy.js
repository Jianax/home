// Shared by the browser and API; only standalone previews allow loopback HTTP.
function validURL(raw, {allowLocal=true}={}) {
  const value=raw.trim();
  if(!value)return '';
  if(value.length>2048)throw Error('地址过长（最多 2048 字符）');
  let url;
  try {url=new URL(value);} catch {throw Error('请填写完整的 HTTPS 地址');}
  if(url.username||url.password)throw Error('地址中不能包含账号或密码');
  const loop=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(url.protocol!=='https:'&&!(allowLocal&&url.protocol==='http:'&&loop))
    throw Error(allowLocal?'请使用 HTTPS 或本机 HTTP 地址':'全站接入地址必须使用 HTTPS');
  if(url.href.length>2048)throw Error('地址过长（最多 2048 字符）');
  return url.href;
}

function normalizeChannelLinks(links,{count=7,allowLocal=false,names=[]}={}) {
  if(!Array.isArray(links)||links.length!==count)throw Error('频道配置数量不正确');
  return links.map((link,i)=>{
    if(!link||typeof link.url!=='string'||typeof link.enabled!=='boolean')
      throw Error('频道地址和启用状态格式不正确');
    const url=validURL(link.url,{allowLocal});
    if(link.enabled&&!url)throw Error((names[i]||`频道 ${i+1}`)+'：启用前请填写地址');
    return {url,enabled:link.enabled};
  });
}

export {validURL, normalizeChannelLinks};
