// One encrypted, user-bound work item per request. Keys are fetched after server-side authorization.
import {request} from './client.js';
const database='jclaw-private-v1';
const result=job=>new Promise((ok,no)=>{job.onsuccess=()=>ok(job.result);job.onerror=()=>no(job.error)});
async function open(){
  const db=indexedDB.open(database,1);
  db.onupgradeneeded=()=>db.result.createObjectStore('outbox');
  return result(db);
}
async function run(mode,fn){
  const db=await open();
  try{
    const tx=db.transaction('outbox',mode);
    const committed=new Promise((ok,no)=>{tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});
    const [value]=await Promise.all([fn(tx.objectStore('outbox')),committed]);return value;
  }finally{db.close()}
}
const encode=new TextEncoder();
export async function queueFor(user,module){
  const {material}=await request('modules/'+encodeURIComponent(module)+'/space/key',{owner:user});
  const raw=Uint8Array.from(atob(material.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
  raw.fill(0);
  const prefix=module+':'+user+':';
  const algorithm=(iv,id)=>({name:'AES-GCM',iv,additionalData:encode.encode(prefix+id)});
  return {
    async save(job){
      if(job.owner!==user||job.module!==module)throw Error('Outbox context changed');
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const {bytes,...meta}=job;
      const header=encode.encode(JSON.stringify(meta)+'\n');
      const data=new Uint8Array(header.length+bytes.byteLength);
      data.set(header);data.set(bytes,header.length);
      const cipher=await crypto.subtle.encrypt(algorithm(iv,job.change),key,data);
      await run('readwrite',s=>result(s.put({iv,cipher},prefix+job.change)));
    },
    async pending(){
      const keys=await run('readonly',s=>result(s.getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'))));
      const list=[];
      for(const name of keys){
        const packed=await run('readonly',s=>result(s.get(name)));if(!packed)continue;
        const raw=new Uint8Array(await crypto.subtle.decrypt(algorithm(packed.iv,name.slice(prefix.length)),key,packed.cipher));
        const i=raw.indexOf(10);
        const meta=JSON.parse(new TextDecoder().decode(raw.slice(0,i)));
        if(meta.owner===user&&(meta.module===module||(!meta.module&&module==='review'))){
          list.push({...meta,module,bytes:raw.slice(i+1)});
        }
      }
      return list.sort((a,b)=>a.at-b.at);
    },
    forget:change=>run('readwrite',s=>result(s.delete(prefix+change)))
  };
}
