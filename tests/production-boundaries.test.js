import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Pages has production-only bindings and keeps preview separate',()=>{
  const cfg=JSON.parse(read('wrangler.jsonc'));
  assert.equal(cfg.name,'jclaw-home');
  assert.equal(cfg.pages_build_output_dir,'./release/pages');
  for(const isolated of [cfg,cfg.env.preview]){
    for(const k of ['kv_namespaces','d1_databases','r2_buckets'])assert.deepEqual(isolated[k],[]);
    assert.equal(isolated.vars.PORTAL_READY,'0');
  }
  const prod=cfg.env.production;
  assert.deepEqual(prod.kv_namespaces.map(x=>x.binding),['SITE_CONFIG']);
  assert.deepEqual(prod.d1_databases.map(x=>[x.binding,x.database_name]),[['PORTAL_DB','jclaw-portal']]);
  assert.deepEqual(prod.r2_buckets,[{binding:'PORTAL_FILES',bucket_name:'jclaw-portal-files'}]);
  assert.ok(['0','1'].includes(prod.vars.PORTAL_READY));
  assert.deepEqual(Object.keys(prod.vars).sort(),['PORTAL_EVENT_DAYS','PORTAL_MEDIA_LIMIT','PORTAL_READY']);
  assert.equal(prod.vars.PORTAL_EVENT_DAYS,'30');
  assert.equal(prod.vars.PORTAL_MEDIA_LIMIT,String(90*1024*1024));
  assert.doesNotMatch(JSON.stringify(cfg),/pass(word)?|secret|api[_-]?token/i);
});

test('a new database has no sample identities and the workspace transition is additive',()=>{
  const db=new DatabaseSync(':memory:');
  try{
    for(const name of ['0001_identity','0002_workspace','0003_pending','0004_publishing']){
      db.exec(read('migrations/'+name+'.sql'));
    }
    assert.equal(db.prepare('SELECT MAX(version) v FROM schema_mark').get().v,4);
    db.exec(read('migrations/0005_workspace_modules.sql'));
    assert.equal(db.prepare('SELECT MAX(version) v FROM schema_mark').get().v,5);
    db.exec(read('migrations/0006_film_imports.sql'));
    assert.equal(db.prepare('SELECT MAX(version) v FROM schema_mark').get().v,6);
    const applications=read('migrations/0007_applications.sql');
    db.exec(applications);
    db.exec(applications);
    assert.equal(db.prepare('SELECT MAX(version) v FROM schema_mark').get().v,7);
    db.exec(read('migrations/0008_delivery.sql'));
    assert.equal(db.prepare('SELECT MAX(version) v FROM schema_mark').get().v,8);
    for(const table of ['delivery_jobs','delivery_agent']){
      assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
    }
    for(const table of ['receipts','application_notes','site_outbox']){
      assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
    }
    assert.doesNotMatch(applications,/@|UPDATE accounts|DROP TABLE|DELETE FROM/i);
    assert.equal(db.prepare('SELECT count(*) n FROM film_imports').get().n,0);
    for(const table of ['accounts','grants','sessions','activations','space_versions','reservations','media_assets']){
      assert.equal(db.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
    }
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
    const col=db.prepare('PRAGMA table_info(reservations)').all().find(c=>c.name==='module');
    assert.equal(col.notnull,1);assert.equal(col.dflt_value,"'review'");
    assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');
  }finally{db.close()}
});
