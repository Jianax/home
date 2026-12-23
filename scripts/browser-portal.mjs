// Serve the exact built Pages worker and only local assets to the browser regression.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import worker from '../release/pages/_worker.js';
import {mime,paths,extras} from '../portal/v2/static.mjs';

const available=new Set(['/','/tv/',...paths.map(p=>'/v2/'+p)]);
for(const name of extras)available.add('/'+name);
const env={
  SITE_CONFIG:{get:async()=>null},
  ADMIN_PASSWORD:randomUUID(),
  ASSETS:{async fetch(request){
    const path=new URL(request.url).pathname;
    if(!available.has(path))return new Response(null,{status:404});
    const local=path.endsWith('/')?path+'index.html':path;
    const data=await readFile(new URL('../release/pages'+local,import.meta.url));
    return new Response(data,{headers:{'content-type':mime[extname(local)]}});
  }}
};
if(!process.argv[2])throw Error('Pass a separate directory for browser evidence.');
const server=createServer(async (req,res)=>{
  try{
    if(req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){
      res.writeHead(403);res.end();return;
    }
    const out=await worker.fetch(new Request('http://'+req.headers.host+req.url),env);
    res.writeHead(out.status,Object.fromEntries(out.headers));
    res.end(new Uint8Array(await out.arrayBuffer()));
  }catch{res.writeHead(500);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
try{
  const child=spawn(process.execPath,['scripts/python.mjs','tests/site-browser.py','--url',url,'--artifacts',resolve(process.argv[2])],{stdio:'inherit'});
  process.exitCode=await new Promise((resolve,reject)=>{
    child.on('error',reject);child.on('exit',code=>resolve(code??1));
  });
}finally{server.close();server.closeAllConnections()}
