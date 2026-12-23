import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogResponse,project} from '../portal/v2/catalog-api.mjs';
import {records,products} from '../portal/v2/products.mjs';

test('conflicting or mistyped grants cannot surface a download, explicit authorized grant may',()=>{
  for(const cap of [{authorized:false,download:true},{authorized:'false',download:true},{download:true},{authorized:true,download:'true'}]){
    assert.equal(project(products.review,{},cap).canDownload,false);
  }
  const ok=project(products.review,{},{authorized:true,download:true});
  assert.equal(ok.authorized,true);assert.equal(ok.requestable,false);assert.equal(ok.canDownload,true);
});

const get=async path=>catalogResponse(new Request('http://127.0.0.1/api/portal/'+path));
test('published launch order, deliberate selection and text search',async()=>{
 const list=await(await get('catalog')).json();
 assert.deepEqual(list.items.map(x=>x.id),['clinical','workbench','review','learning','matrix','ezctd','linxu','writing']);
 assert.deepEqual((await(await get('catalog?q=审核&stage=报告交付&type=Skill')).json()).items.map(x=>x.id),['review']);
 assert.equal(list.items[0].url,'https://cth.jclaw.top/home');
 assert.equal(list.items[1].url,'https://be-workbench.jclaw.top/');
 assert.equal(list.items[3].url,'https://cv.jclaw.top/');
 assert.equal(list.items[2].edition,'v3.3.58 预览版');
 assert.doesNotMatch(JSON.stringify(list),/\.mp4|\.zip|\.sha256|github\.com|example\.com|password|@asset|role:/i);
});
test('planned capability cannot be elevated even by a mistaken override or grant',async()=>{
 for(const id of ['matrix','ezctd','linxu','writing']){
  const item=project(products[id],{status:'open',url:'https://example.invalid/',action:'立即打开',download:'x',request:true},{authorized:true});
  assert.equal(item.status,'planned');assert.equal(item.url,undefined);assert.equal(item.action,undefined);
  assert.equal(item.requestable,false);assert.equal(item.canDownload,false);
  const response=await get('modules/'+id);assert.equal(response.status,200);
  assert.doesNotMatch(JSON.stringify(await response.json()),/https?:|mailto:|\.zip|@/i);
  assert.equal((await get('download/'+id)).status,404);
 }
 assert.equal((await get('modules/constructor')).status,404);
 assert.equal((await get('admin')).status,404);
});
test('home composition never widens catalog visibility or exposes local data',async()=>{
 const c={order:['matrix','clinical','clinical','unknown'],hidden:['matrix'],overrides:{clinical:{summary:'用一句话介绍'}}};
 const home=await(await catalogResponse(new Request('https://example.org/api/portal/home'),c)).json();
 assert.deepEqual(home.items.map(x=>x.id),['clinical']);assert.equal(home.items[0].summary,'用一句话介绍');
 assert.equal((await catalogResponse(new Request('https://example.org/api/portal/modules/matrix'),c)).status,404);
 assert.equal(new Set(records.map(x=>x.id)).size,records.length);
});
