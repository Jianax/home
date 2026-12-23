import test from 'node:test';
import assert from 'node:assert/strict';
import * as identities from '../portal/cloud/credentials.mjs';

test('personal passwords require eight code points in every new credential',async()=>{
  const seven='界'.repeat(6)+'😀';
  const eight=seven+'x';
  await assert.rejects(identities.credentials(seven),e=>e.status===400);
  const row=await identities.credentials(eight);
  assert.equal(identities.minimumPasswordLength,8);
  assert.equal(row.cost,600000);
  assert.equal(await identities.validPassword(eight,row),true);
  assert.equal(await identities.validPassword(seven,row),false);
  await assert.rejects(identities.credentials(' '.repeat(8)),e=>e.status===400);
});

test('email identities use one login spelling and preserve distinct mailbox tags',()=>{
  assert.equal(identities.username('  First.Last+Study@Research.Example  '),'first.last+study@research.example');
  assert.equal(identities.username('a@dept.research.example'),'a@dept.research.example');
  assert.notEqual(identities.username('first+team@research.example'),identities.username('first@research.example'));
  assert.equal(identities.username('legacy-name'),'legacy-name');
  for (const invalid of ['@invalid.example','a@local','a b@research.example','a@x..example',
    '.demo@research.example','a@@research.example','ab@-domain.example','a@domain-.example',
    'x@y.example\r\ncc:other@x.example','a..b@research.example','a'.repeat(65)+'@research.example']){
    assert.throws(()=>identities.username(invalid));
  }
});
test('setup and reset links are bound to the selected account, purpose and expiry',async()=>{
  const email='owner@research.example',now=Date.now();
  const setup=await identities.emailInvitation(email,'setup');
  const reset=await identities.emailInvitation(email,'reset');
  assert.match(setup.proof,/^[a-zA-Z0-9_-]{43}$/);
  assert.notEqual(setup.proof,setup.hashed);
  assert.ok(setup.expires>now+23*3600000 && setup.expires<=Date.now()+24*3600000);
  assert.ok(reset.expires>now && reset.expires<=Date.now()+3600000);
  assert.equal(await identities.emailDigest(email,'setup',setup.proof),setup.hashed);
  assert.notEqual(await identities.emailDigest(email,'reset',setup.proof),setup.hashed);
  assert.notEqual(await identities.emailDigest('other@research.example','setup',setup.proof),setup.hashed);
  assert.notEqual(await identities.digest(setup.proof),setup.hashed);
  await assert.rejects(identities.emailInvitation('legacy-name','setup'));
});
