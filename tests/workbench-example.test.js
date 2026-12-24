import test from 'node:test';
import assert from 'node:assert/strict';
import {series,metrics,trace} from '../portal/modules/workbench/example.js';
test('trapezoid area uses actual time gaps and peak uses first maximum',()=>{
  assert.deepEqual(metrics([[0,0],[1,6],[3,6],[5,0]]),{peak:6,time:1,area:21});
  assert.deepEqual(series(1,0),trace[0].map(r=>[r[0],r[1]]));
  for(const [i,[,value]] of series(2,-1).entries())
    assert.equal(value,trace.reduce((sum,s)=>sum+s[i][2],0)/trace.length);
});
