import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registry} from '../portal/v2/products.mjs';
import {project} from '../portal/v2/catalog-api.mjs';
import * as publishing from '../portal/cloud/publishing.mjs';

test('TV is an icon only; the label is accessible and there is no text tooltip',()=>{
  const source=readFileSync(new URL('../portal/v2/public/ui.js',import.meta.url),'utf8');
  assert.match(source,/<a href="\/tv\/" class="tv" aria-label="JCLAW TV">['"]\+icon\('tv'\)\+['"]<\/a>/);
  assert.doesNotMatch(source,/title="JCLAW TV"/);
});

test('the one approved trailer has no business capabilities and cannot be repurposed for other planned items',()=>{
  assert.equal(typeof publishing.permittedFilm,'function');
  const film={mode:'preview',scope:'public',appliesTo:'page-1',sourceEdition:'',receipt:'verified',video:'video',poster:'poster',captions:'captions',duration:50,captionsDefault:true,label:'临序 · 模拟演示 · 待上线'};
  assert.ok(publishing.permittedFilm(registry,'linxu',film,film));
  for(const id of ['matrix','ezctd','writing'])assert.ok(!publishing.permittedFilm(registry,id,film,film));
  for(const bad of [{video:'another'},{poster:'another'},{captions:'another'},{scope:'members'},{mode:'standard'},{appliesTo:'page-2'},{receipt:'silent'}]){
    assert.ok(!publishing.permittedFilm(registry,'linxu',{...film,...bad},film));
  }
  assert.ok(!publishing.permittedFilm(registry,'linxu',film,null));
  const media={video:'/api/portal/media/linxu/film/1/video',poster:'/api/portal/media/linxu/film/1/poster',captions:'/api/portal/media/linxu/film/1/captions',mode:'preview',label:'临序 · 待上线'};
  const row=project(registry.products.linxu,{}, {approvedPreview:true,media,download:true,authorized:true});
  assert.equal(row.media.video,media.video);assert.equal(row.status,'planned');
  assert.ok(!row.requestable&&!row.url&&!row.authorized&&!row.action&&!row.canDownload);
  assert.equal(project(registry.products.linxu,{},{media}).media.video,'');
  assert.equal(project(registry.products.matrix,{},{media,approvedPreview:true}).media.video,'');
});
test('an older demo requires a matching receipt, edition and historical label',()=>{
  const film={mode:'historical',scope:'public',sourceEdition:'3.3.27',appliesTo:'3.3.58',label:'v3.3.27 历史演示 · 当前为 v3.3.58 预览版',video:'v',poster:'p',captions:'c',duration:98,captionsDefault:false,receipt:'signed'};
  assert.equal(typeof publishing.permittedFilm,'function');
  assert.ok(publishing.permittedFilm(registry,'review',film,film));
  assert.ok(!publishing.permittedFilm(registry,'review',film,null));
  for(const fields of [{mode:'standard'},{label:'当前版本'},{appliesTo:'3.3.27'},{sourceEdition:'3.3.58'},{receipt:null}]){
    const bad={...film,...fields};
    assert.ok(!publishing.permittedFilm(registry,'review',bad,bad));
  }
});
