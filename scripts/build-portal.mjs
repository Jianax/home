// Assemble an allowlisted Pages site. Keep dist/ as the standalone TV regression fixture.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,lstatSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join,dirname,relative,resolve} from 'node:path';
import {paths,extras,tvReturn} from '../portal/v2/static.mjs';
import {order} from '../portal/v2/products.mjs';

const base=fileURLToPath(new URL('../',import.meta.url));
const out=join(base,'release','pages');
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:base,encoding:'utf8'}).trim();
if(!/^[0-9a-f]{40}$/.test(revision))throw Error('Build requires a known commit');
const pkg=new Map();
function stage(src,dest,transform){
  const data=readFileSync(join(base,src));
  let payload=transform?Buffer.from(transform(data.toString('utf8'))):data;
  // Every public JS entry and all its imports use one revision so the browser never mixes module graphs.
  if(dest==='index.html'){
    payload=Buffer.from(payload.toString().replace(/((?:href|src)="\/(?:home|v2)\/[^"?]+)"/g,'$1?v='+revision+'"'));
  }else if(/^(v2|private|modules)\/.+\.js$/.test(dest)){
    payload=Buffer.from(payload.toString().replace(/((?:from\s+|import\()(['"])[^'"]+\.js)\2/g,'$1?v='+revision+'$2'));
  }
  pkg.set(dest,payload);
}
stage('portal/v2/public/index.html','index.html',text=>text.replace('<head>','<head>\n<meta name="jclaw-revision" content="'+revision+'">'));
stage('dist/index.html','tv/index.html',html=>{
  if(!html.includes('JCLAW TV')||!html.includes('<body>'))throw Error('Missing TV build');
  return html.replace('<body>','<body>'+tvReturn);
});
for (const name of paths) stage('portal/v2/public/'+name,'v2/'+name);
stage('portal/v2/edge.mjs','_worker.js');
for(const part of ['api','base','credentials','identity','administration','space','publishing','delivery'])stage('portal/cloud/'+part+'.mjs','server/cloud/'+part+'.mjs');
for(const name of extras)stage(name.startsWith('v2/')?'portal/v2/public/'+name.slice(3):'portal/'+name,name);
stage('portal/cloud/client/panel.js','private/panel.js');
stage('portal/cloud/client/editor.js','private/editor.js');
for(const id of order)stage('portal/modules/'+id+'/manifest.mjs','modules/'+id+'/manifest.mjs');
for(const name of ['products.mjs','catalog-api.mjs','static.mjs'])stage('portal/v2/'+name,'server/'+name);
stage('src/server/config-api.js','server/config-api.js');
stage('src/settings/link-policy.js','settings/link-policy.js');
const {version:release}=JSON.parse(readFileSync(join(base,'package.json'),'utf8'));
pkg.set('server/version.mjs',Buffer.from('export const version='+JSON.stringify(revision)+';\nexport const release='+JSON.stringify(release)+';\n'));
pkg.set('_routes.json',Buffer.from(JSON.stringify({version:1,include:['/*'],exclude:[]})));
const forbidden=/@asset-|clinical-88s|clinical-cover|@example\.com|jclaw[.]offline|jclaw[.]catalog[.]offline|role:|data-do="role|示例账户|切换身份|[.]zip\b|review-be-report-|[A-Z]:[\\/](?:Users|agent)[\\/]|linxu[.]|[.]mp4\b|操作口令/i;
for(const [key,bytes] of pkg){
  if(!/^[a-zA-Z0-9_/.-]+$/.test(key)||key.includes('..')||bytes.length>1_500_000)throw Error('Unrecognized public file '+key);
  if(!key.endsWith('.png')&&forbidden.test(bytes.toString('utf8')))throw Error('Local-only reference in '+key);
}
mkdirSync(out,{recursive:true});
function inspect(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isSymbolicLink())throw Error('No symlinks under output');
    if(entry.isDirectory())inspect(path);
    else if(!pkg.has(relative(out,path).replaceAll('\\','/')))throw Error('Unexpected build artifact, not deploying: '+entry.name);
  }
}
if(lstatSync(out).isSymbolicLink())throw Error('Unsafe output');
inspect(out);
for(const [name,bytes] of pkg){
  const where=resolve(out,name);
  mkdirSync(dirname(where),{recursive:true});writeFileSync(where,bytes);
}
console.log('Pages build',revision,':',pkg.size,'allowlisted files; no local media.');
