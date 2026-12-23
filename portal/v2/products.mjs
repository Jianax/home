import * as clinical from '../modules/clinical/manifest.mjs';
import * as workbench from '../modules/workbench/manifest.mjs';
import * as review from '../modules/review/manifest.mjs';
import * as learning from '../modules/learning/manifest.mjs';
import * as matrix from '../modules/matrix/manifest.mjs';
import * as ezctd from '../modules/ezctd/manifest.mjs';
import * as linxu from '../modules/linxu/manifest.mjs';
import * as writing from '../modules/writing/manifest.mjs';
const kinds=new Set(['opinion','file']);
const assert=(condition,id)=>{if(!condition)throw Error('Invalid module registration: '+String(id))};
const text=v=>typeof v==='string'&&v.trim().length>0;

export function createRegistry(entries){
  assert(Array.isArray(entries)&&entries.length,'directory');
  const products=Object.create(null),editions=Object.create(null),policies=Object.create(null);
  const scopeLabels=Object.create(null),filmExceptions=Object.create(null);
  for(const entry of entries){
    const {id,product:p,publication,access}=entry||{};
    assert(typeof id==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(id)&&!Object.hasOwn(Object.prototype,id)&&!Object.hasOwn(products,id),id);
    assert(p?.id===id&&text(p.name)&&text(p.summary)&&text(p.kind)&&text(p.stage),id);
    assert(['open','member','planned'].includes(p.status)&&Number.isSafeInteger(publication?.revision)&&publication.revision>0,id);
    if(p.status==='member'){
      const workspace=access?.scope===id+':workspace';
      assert((workspace||access?.scope===id+':use')&&text(access?.label),id);
      const list=access.kinds??[];
      assert(Array.isArray(list)&&list.every(k=>kinds.has(k))&&new Set(list).size===list.length,id);
      assert(workspace?list.length>0&&text(access.capability):!list.length&&!access.capability,id);
      assert(!Object.hasOwn(scopeLabels,access.scope),id);
      policies[id]=Object.freeze({scope:access.scope,label:access.label,kinds:Object.freeze([...list]),capability:access.capability||''});
      scopeLabels[access.scope]=access.label;
    }else{
      assert(access===undefined&&!p.requestable&&!p.download,id);
      if(p.status==='planned')assert(!p.url&&!p.action&&!publication.video&&!publication.image&&!publication.captions&&!publication.poster,id);
    }
    if(publication.filmException){
      const f=publication.filmException;
      assert(text(f.label)&&typeof f.sourceEdition==='string'&&
        ((f.mode==='preview'&&p.status==='planned')||(f.mode==='historical'&&p.status==='member'&&f.sourceEdition&&f.sourceEdition!==publication.edition)),id);
      filmExceptions[id]=Object.freeze({...f});
    }
    products[id]=Object.freeze({...p});
    editions[id]=publication.edition||('page-'+publication.revision);
  }
  return Object.freeze({products:Object.freeze(products),order:Object.freeze(entries.map(e=>e.id)),
    editions:Object.freeze(editions),policies:Object.freeze(policies),scopeLabels:Object.freeze(scopeLabels),
    filmExceptions:Object.freeze(filmExceptions)});
}

export const entries=Object.freeze([
  ['clinical',clinical],
  ['workbench',workbench],
  ['review',review],
  ['learning',learning],
  ['matrix',matrix],
  ['ezctd',ezctd],
  ['linxu',linxu],
  ['writing',writing],
].map(([id,source])=>Object.freeze({id,product:source.default,publication:source.publication,access:source.access})));
export const registry=createRegistry(entries);
export const {products,order,editions}=registry;
export const records=Object.freeze(order.map(id=>products[id]));
export const mediaFields=Object.freeze({image:'',alt:'',video:'',poster:'',captions:'',duration:0});
