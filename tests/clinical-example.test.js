import test from 'node:test';
import assert from 'node:assert/strict';
import {supplies} from '../portal/modules/clinical/example.js';
test('period counts, withdrawals, reserve and packs are calculated separately',()=>{
  const a=supplies({people:32,periods:2,points:20,loss:2,reserve:5,pack:50});
  assert.deepEqual(a.attendance,[32,30]);
  assert.equal(a.base,1240);
  assert.equal(a.spare,62);
  assert.equal(a.boxes,27);
  assert.equal(a.stock,1350);
  assert.equal(supplies({people:24,periods:4,points:15,loss:0,reserve:0,pack:60}).stock,1440);
});
