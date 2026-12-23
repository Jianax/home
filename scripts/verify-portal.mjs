import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,sep} from 'node:path';
import worker from '../release/pages/_worker.js';
import {paths,extras} from '../portal/v2/static.mjs';
import {order} from '../portal/v2/products.mjs';
import {version,release} from '../release/pages/server/version.mjs';

const dir=resolve('release/pages');
const files=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile()).map(f=>resolve(f.parentPath,f.name).slice(dir.length+1).split(sep).join('/'));
const read=path=>readFileSync(resolve(dir,path),'utf8');
const env={ASSETS:{fetch(req){
  const file=new URL(req.url).pathname.slice(1);
  const path=file.endsWith('/')||file===''?file+'index.html':file;
  return files.includes(path)?new Response(readFileSync(resolve(dir,path))):new Response('Missing',{status:404});
}}};
const get=async path=>worker.fetch(new Request('https://example.org'+path),env);
assert.equal(version,execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
assert.equal(release,JSON.parse(readFileSync('package.json','utf8')).version);
assert.deepEqual(await (await get('/version.json')).json(),{revision:version,release});
for(const path of ['login','session','admin/requests','admin/accounts','space/list','space/key','media/review/film/1/video']){
 assert.equal((await get('/api/portal/'+path)).status,404,'Unbound environment must not serve '+path);
}
const noDatabase=await worker.fetch(new Request('https://www.jclaw.top/api/portal/catalog'),{...env,PORTAL_READY:'1'});
assert.equal(noDatabase.status,503,'If enabled, the managed catalog must not republish withdrawn items after a binding failure.');
const validFiles=new Set(['_routes.json','_worker.js','index.html','tv/index.html','settings/link-policy.js','server/config-api.js','server/products.mjs','server/catalog-api.mjs','server/static.mjs','server/version.mjs',...paths.map(name=>'v2/'+name)]);
for(const name of extras)validFiles.add(name);
validFiles.add('private/panel.js');
validFiles.add('private/editor.js');
assert.equal((await get('/private/editor.js')).status,404);
assert.equal((await get('/api/portal/admin/editor.js')).status,404);
assert.equal((await get('/private/panel.js')).status,404);
assert.equal((await get('/api/portal/admin/panel.js')).status,404);
for(const part of ['api','base','credentials','identity','administration','space','publishing','delivery'])validFiles.add('server/cloud/'+part+'.mjs');
for(const id of order)validFiles.add('modules/'+id+'/manifest.mjs');
assert.deepEqual(new Set(files),validFiles);
for(const file of files.filter(name=>/\.(?:html|m?js|css|json)$/.test(name))){
 assert.doesNotMatch(read(file),/SCREENING_FILES|__screening|JCLAW-宣传素材|media[\\/]selection\.json|_ready[\\/]/i,'Preview-only input in '+file);
 assert.doesNotMatch(read(file),/@example\.test|本机演练|jclaw_isolated|lab:code|sample-r[23]|provisionOwner|\.sqlite\b|secret=|-----BEGIN .*PRIVATE KEY-----|\.scratch[\/\\]|[.]webm\b/i,'Unexpected private or test string in '+file);
}
for(const id of order){
  assert.equal((await get('/__screening/'+id+'/video')).status,404);
  assert.equal((await get('/modules/'+id+'/manifest.mjs')).status,404);
  assert.equal((await get('/modules/'+id+'/detail.js')).status,200);
  assert.equal((await get('/modules/'+id+'/style.css')).status,200);
}
for(const path of ['/','/catalog','/modules/review','/modules/linxu']){
 const r=await get(path);assert.equal(r.status,200);
 assert.match(r.headers.get('cache-control'),/\bno-transform\b/,'Unmodified portal HTML is required by the first-party script policy');
 assert.match(r.headers.get('content-security-policy'),/script-src 'self';/);
 const html=await r.text();assert.ok(html.includes('data-theme="dark"'));assert.ok(html.includes(version));
 assert.ok(html.includes('rel="preload" as="image" href="/v2/assets/wordmark.png?v='+version+'"'));
 assert.ok(html.includes('/v2/app.js?v='+version));
 assert.ok(html.includes('/home/layout.css?v='+version));
 assert.ok(html.indexOf('theme-head.js')<html.indexOf('rel="stylesheet"'));
}
for(const name of paths) assert.equal((await get('/v2/'+name)).status,200,name);
for(const source of ['v2/app.js','v2/media.js','private/panel.js','modules/review/detail.js']){
  assert.ok(read(source).includes('ui.js?v='+version),source);
}
for(const path of ['/missing','/modules/missing','/api/portal/admin','/api/portal/download/review','/admin','/media/clinical/local.mp4','/server/products.mjs','/_worker.js','/v2/admin.js'])assert.equal((await get(path)).status,404,path);
const api=await(await get('/api/portal/catalog')).json();
assert.equal(api.items.length,8);
for(const p of api.items){
  assert.ok(!p.canDownload&&!p.media.video&&!p.media.poster&&!p.media.image&&!p.media.captions);
  if(['linxu','matrix','writing','ezctd'].includes(p.id)){
    assert.equal(p.status,'planned');
    assert.ok(!p.url&&!p.action&&!p.requestable&&!p.authorized);
  }
}
assert.match(await(await get('/tv/')).text(),/返回首页/);
assert.doesNotMatch((await get('/tv/')).headers.get('cache-control'),/no-transform/);
assert.doesNotMatch((await get('/v2/app.js')).headers.get('cache-control'),/no-transform/);
assert.equal((await get('/api/config')).status,503,'TV fails closed when bindings are missing');
assert.match(read('tv/index.html'),/JCLAW TV/);
console.log('Verified Pages routes, access boundaries, dark bootstrap, independent TV,',files.length,'allowlisted files.');
