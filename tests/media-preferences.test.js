import {test} from 'node:test';
import assert from 'node:assert/strict';
import {project} from '../portal/v2/catalog-api.mjs';
import {products} from '../portal/v2/products.mjs';

const media={video:'/api/portal/media/workbench/film/1/video',poster:'/api/portal/media/workbench/film/1/poster',
  captions:'/api/portal/media/workbench/film/1/captions',duration:60,sourceEdition:'0.3.16'};
test('film-specific presentation preserves a true, false or omitted captions default without changing the image',()=>{
  for(const value of [false,true,undefined]){
    const item=project(products.workbench,{},{media:{...media,captionsDefault:value}});
    assert.equal(item.media.captionsDefault,value!==false);
    assert.equal(item.media.sourceEdition,'0.3.16');
    assert.equal(item.media.image,'');
    assert.equal(item.media.alt,'');
    assert.equal(item.edition,products.workbench.edition);
  }
});
test('film metadata is not projected without a video and a published module',()=>{
  for(const p of [project(products.linxu,{},{media}),project(products.workbench,{},{media:{sourceEdition:'0.3.16',captionsDefault:false}})]){
    assert.equal(p.media.video,'');
    assert.equal(p.media.sourceEdition,undefined);
    assert.equal(p.media.captionsDefault,undefined);
  }
  const malformed=project(products.workbench,{},{media:{...media,sourceEdition:'not a version',captionsDefault:'false'}});
  assert.equal(malformed.media.captionsDefault,true);assert.ok(!malformed.media.sourceEdition);
});
