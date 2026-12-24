import {assetQuery} from './ui.js';

// Every mount owns exactly one host. Module code receives no account, network
// or navigation state. A failed import is retriable without reloading a page.
const retries=new Map();
export function mountPractice(host,key,onReady){
  const controller=new AbortController(),{signal}=controller;
  const path='/modules/'+encodeURIComponent(key)+'/example';
  let css,cleanup;
  host.className='practice';
  host.dataset.case=key;
  function stop(){
    css?.remove();
    try{cleanup?.()}catch{}
    cleanup=null;
  }
  async function start(){
    stop();
    host.innerHTML='<p role="status">正在加载互动示例…</p>';
    const n=retries.get(key)||0;
    const query=assetQuery+(n?(assetQuery?'&':'?')+'retry='+n:'');
    css=document.createElement('link');
    css.rel='stylesheet';css.href=path+'.css'+query;
    const ready=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject});
    document.head.append(css);
    try{
      const [module]=await Promise.all([import(path+'.js'+query),ready]);
      if(signal.aborted||!host.isConnected)return;
      cleanup=module.mount(host,{signal});
    }catch{
      if(signal.aborted)return;
      stop();retries.set(key,n+1);
      host.innerHTML='<p role="status">暂时无法加载此示例。</p><button type="button">重新加载示例</button>';
      host.querySelector('button').onclick=start;
    }finally{
      if(!signal.aborted&&host.isConnected)onReady?.();
    }
  }
  start();
  return ()=>{controller.abort();stop()};
}
