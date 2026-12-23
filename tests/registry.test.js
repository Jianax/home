import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as catalog from '../portal/v2/products.mjs';
import {catalogResponse} from '../portal/v2/catalog-api.mjs';

test('one trusted registration per folder and product, supported actions only',()=>{
  assert.equal(typeof catalog.createRegistry,'function');
  const {createRegistry,entries,registry}=catalog;
  assert.deepEqual(registry.order,['clinical','workbench','review','learning','matrix','ezctd','linxu','writing']);
  assert.deepEqual(Object.keys(registry.scopeLabels).sort(),['learning:use','review:workspace','workbench:use']);
  assert.deepEqual(registry.policies.review.kinds,['opinion','file']);
  assert.ok(Object.isFrozen(registry.policies.review.kinds));
  const sample=entries.find(x=>x.id==='review');
  for(const invalid of [
    null,{id:'review'}, {...sample,id:'missing'}, {...sample,publication:undefined},
    {...sample,access:null},{...sample,access:{...sample.access,scope:'clinical:workspace'}},
    {...sample,access:{...sample.access,scope:'review:download'}},
    {...sample,access:{...sample.access,kinds:['anything']}},
    {...sample,product:{...sample.product,status:'planned'}},
  ])assert.throws(()=>createRegistry([invalid]));
  assert.throws(()=>createRegistry([...entries,sample]));
});

test('additional module is discoverable without changing the selected homepage',async()=>{
  assert.equal(typeof catalog.createRegistry,'function');
  const {entries,createRegistry}=catalog,source=entries.find(x=>x.id==='review');
  const additional={...source,id:'aux',product:{...source.product,id:'aux',name:'Auxiliary'},access:{...source.access,scope:'aux:workspace'}};
  const registry=createRegistry([...entries,additional]);
  const query=async path=>(await catalogResponse(new Request('https://example.org/api/portal/'+path),{registry,order:catalog.order})).json();
  assert.equal((await query('catalog')).total,9);
  assert.deepEqual((await query('home')).items.map(p=>p.id),catalog.order);
  assert.equal((await query('modules/aux')).name,'Auxiliary');
  assert.equal(catalog.order.length,8);
});
