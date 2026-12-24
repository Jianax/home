import test from 'node:test';
import assert from 'node:assert/strict';
import {buildNotes} from '../portal/modules/review/example.js';
test('review decisions are traceable, pending is explicit, confirmed exceptions do not become corrections',()=>{
  const report=buildNotes(['修改','待复核','无需修改']);
  assert.match(report,/表 4/);
  assert.match(report,/待复核/);
  assert.equal(report.split('无需修改').length,2);
});
