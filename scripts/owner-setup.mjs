// Operator entry point for an already verified owner. Intentionally excluded from the Pages worker.
// A caller must supply a trusted D1 binding and privately collected initial secret in memory.
import {credentials,invitation,username as normalize,emailAddress,emailInvitation,lockedAccount} from '../portal/cloud/credentials.mjs';
import {uuid,sql,gate,event,batch,need,validId} from '../portal/cloud/base.mjs';

export async function provisionOwner(db,{username,password}){
  const name=normalize(username),id=uuid(),invite=await invitation(),record=await credentials(password,true);
  need(!name.includes('@'),400,'邮箱账户须通过邮箱邀请设置密码');
  await batch(db,[
    gate(db,'NOT EXISTS(SELECT 1 FROM accounts)'),
    sql(db,"INSERT INTO accounts(id,username,owner,status,salt,verifier,cost,created) VALUES(?,?,1,'pending',?,?,?,?)",id,name,record.salt,record.verifier,record.cost,Date.now()),
    sql(db,'INSERT INTO activations(user_id,digest,expires) VALUES(?,?,?)',id,invite.hashed,invite.expires),
    event(db,null,'owner-enrollment',id)
  ]);
  return {id,proof:invite.proof,expires:invite.expires};
}

// Out-of-band maintenance only. No public endpoint, no name-based promotion or implicit reset.
export async function recoverOwner(db,{id,username,revision,verified,password}){
  need(verified===true&&validId(id)&&Number.isSafeInteger(revision)&&revision>0);
  const name=normalize(username),next=await credentials(password,true),invite=await invitation();
  need(!name.includes('@'),400,'邮箱账户请单独签发重置链接');
  const now=Date.now();
  await batch(db,[
    gate(db,'EXISTS(SELECT 1 FROM accounts WHERE id=? AND username=? AND owner=1 AND revision=?)',id,name,revision),
    sql(db,"UPDATE accounts SET salt=?,verifier=?,cost=?,activated=NULL,status='pending',revision=revision+1 WHERE id=?",next.salt,next.verifier,next.cost,id),
    sql(db,'UPDATE sessions SET ended=? WHERE user_id=? AND ended IS NULL',now,id),
    sql(db,'INSERT OR REPLACE INTO activations(user_id,digest,expires,used) VALUES(?,?,?,NULL)',id,invite.hashed,invite.expires),
    event(db,null,'owner-recovery',id)
  ]);
  return {id,proof:invite.proof,expires:invite.expires};
}

// Trusted maintenance only. Reserving the unique slot never grants a session or sets a known password.
export async function inviteOwnerByEmail(db,{username,approved}){
  need(approved===true,403);
  const name=emailAddress(username),id=uuid(),invite=await emailInvitation(name,'setup'),record=lockedAccount();
  await batch(db,[
    gate(db,'NOT EXISTS(SELECT 1 FROM accounts)'),
    sql(db,"INSERT INTO accounts(id,username,owner,status,salt,verifier,cost,created) VALUES(?,?,1,'pending',?,?,?,?)",id,name,record.salt,record.verifier,record.cost,Date.now()),
    sql(db,'INSERT INTO activations(user_id,digest,expires) VALUES(?,?,?)',id,invite.hashed,invite.expires),
    event(db,null,'owner-enrollment',id)
  ]);
  return {id,proof:invite.proof,expires:invite.expires,purpose:invite.purpose};
}

export async function reissueOwnerEmail(db,{id,username,revision,status,verified}){
  need(verified===true&&validId(id)&&Number.isSafeInteger(revision)&&revision>0&&['active','pending'].includes(status));
  const name=emailAddress(username),invite=await emailInvitation(name,status==='active'?'reset':'setup');
  await batch(db,[
    gate(db,'EXISTS(SELECT 1 FROM accounts WHERE id=? AND username=? AND owner=1 AND status=? AND revision=?)',id,name,status,revision),
    sql(db,'UPDATE accounts SET revision=revision+1 WHERE id=?',id),
    sql(db,'INSERT OR REPLACE INTO activations(user_id,digest,expires,used) VALUES(?,?,?,NULL)',id,invite.hashed,invite.expires),
    event(db,null,'mail-link-issued',id)
  ]);
  return {id,proof:invite.proof,expires:invite.expires,purpose:invite.purpose};
}
