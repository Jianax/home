// Operator entry point for an already verified owner. Intentionally excluded from the Pages worker.
// A caller must supply a trusted D1 binding and privately collected initial secret in memory.
import {credentials,invitation,username as normalize} from '../portal/cloud/credentials.mjs';
import {uuid,sql,gate,event,batch} from '../portal/cloud/base.mjs';

export async function provisionOwner(db,{username,password}){
  const name=normalize(username),id=uuid(),invite=await invitation(),record=await credentials(password,true);
  await batch(db,[
    gate(db,'NOT EXISTS(SELECT 1 FROM accounts)'),
    sql(db,"INSERT INTO accounts(id,username,owner,status,salt,verifier,cost,created) VALUES(?,?,1,'pending',?,?,?,?)",id,name,record.salt,record.verifier,record.cost,Date.now()),
    sql(db,'INSERT INTO activations(user_id,digest,expires) VALUES(?,?,?)',id,invite.hashed,invite.expires),
    event(db,null,'owner-enrollment',id)
  ]);
  return {id,proof:invite.proof,expires:invite.expires};
}
