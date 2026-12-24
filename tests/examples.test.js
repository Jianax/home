import test from 'node:test';
import assert from 'node:assert/strict';
import {quiz} from '../portal/modules/learning/example.js';
import {readFileSync} from 'node:fs';
import {order,products} from '../portal/v2/products.mjs';
import {moduleFiles} from '../portal/v2/static.mjs';
test('training feedback includes a valid answer and rationale per case',()=>{
  assert.equal(quiz.length,3);
  for(const q of quiz)assert.ok(q.options[q.answer]&&q.why);
});
test('example bundles are isolated and loaded only for available tools',async()=>{
  for(const id of order){
    const dir='modules/'+id+'/';
    const mod=products[id];
    assert.equal(mod.navigation.lines.length,2);
    const live=mod.status!=='planned';
    for(const ext of ['js','css'])assert.equal(moduleFiles.includes(dir+'example.'+ext),live);
    if(!live){assert.equal(mod.navigation.plan.length,5);continue}
    const base=new URL('../portal/'+dir,import.meta.url);
    const js=readFileSync(new URL('example.js',base),'utf8');
    assert.doesNotMatch(js,/\b(?:window|localStorage|fetch|XMLHttpRequest|sessionStorage|import)\b|document\.(?:querySelector|getElementById)/);
    assert.equal(typeof (await import(new URL('example.js',base))).mount,'function');
    assert.ok(readFileSync(new URL('example.css',base),'utf8').startsWith('@scope (.practice[data-case='+id+'])'));
  }
});
