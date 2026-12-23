import {validURL, normalizeChannelLinks} from './link-policy.js';
const KEY = 'jclaw-s10-programmes-2';
const defaultPicture = {scan:true,vig:true,bri:1,speed:1,autohide:true,autoplay:true,immersive:false};

function normalizeLinks(links,channels){
  return normalizeChannelLinks(links,{count:channels.length,allowLocal:true,names:channels.map(ch=>ch.name)});
}

function createSettings(channels,storage){
  const defaults=()=>channels.map(c=>({url:c.url,enabled:c.enabled}));
  const config={links:defaults(),pic:{...defaultPicture}};
  let warning='';
  try{
    const saved=JSON.parse(storage.getItem(KEY)||'null');
    if(saved&&Array.isArray(saved.links)&&saved.links.length===channels.length){
      config.links=normalizeLinks(saved.links,channels);
      if(saved.pic&&typeof saved.pic==='object'){
        for(const k of ['scan','vig','autohide','autoplay','immersive'])if(typeof saved.pic[k]==='boolean')config.pic[k]=saved.pic[k];
        config.pic.bri=Math.max(.7,Math.min(1.25,Number(saved.pic.bri)||1));
        config.pic.speed=[.5,.75,1,1.25].includes(saved.pic.speed)?saved.pic.speed:1;
      }
    }
  }catch(e){warning='浏览器保存不可用或旧设置无效；当前页面仍可使用。';}
  return {
    config,warning,defaults,
    draft:()=>config.links.map(link=>({...link})),
    changed:draft=>!!draft&&JSON.stringify(draft)!==JSON.stringify(config.links),
    validate:draft=>normalizeLinks(draft,channels),
    commitLinks:draft=>{
      const links=normalizeLinks(draft,channels);
      try{storage.setItem(KEY,JSON.stringify({...config,links}));}
      catch{throw Error('浏览器拒绝保存；修改仍保留在草稿中。');}
      config.links=links;return links.map(link=>({...link}));
    },
    saveLinks:draft=>{config.links=normalizeLinks(draft,channels);return config.links.map(link=>({...link}));},
    persist:()=>{try{storage.setItem(KEY,JSON.stringify(config));return true}catch(e){return false}}
  };
}

export { createSettings, validURL };
