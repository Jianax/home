import clinical,{publication as clinicalRelease} from '../modules/clinical/manifest.mjs';
import workbench,{publication as workbenchRelease} from '../modules/workbench/manifest.mjs';
import review,{publication as reviewRelease} from '../modules/review/manifest.mjs';
import learning,{publication as learningRelease} from '../modules/learning/manifest.mjs';
import matrix,{publication as matrixRelease} from '../modules/matrix/manifest.mjs';
import ezctd,{publication as ezctdRelease} from '../modules/ezctd/manifest.mjs';
import linxu,{publication as linxuRelease} from '../modules/linxu/manifest.mjs';
import writing,{publication as writingRelease} from '../modules/writing/manifest.mjs';
export const records=[clinical,workbench,review,learning,matrix,ezctd,linxu,writing];
export const products = Object.freeze(Object.fromEntries(records.map(row=>[row.id,Object.freeze(row)])));
export const order = records.map(({id})=>id);
export const mediaFields = Object.freeze({image:'',alt:'',video:'',poster:'',captions:'',duration:0});

export const editions=Object.freeze(Object.fromEntries([['clinical',clinicalRelease],['workbench',workbenchRelease],['review',reviewRelease],['learning',learningRelease],['matrix',matrixRelease],['ezctd',ezctdRelease],['linxu',linxuRelease],['writing',writingRelease]].map(([id,data])=>[id,data.edition||('page-'+data.revision)])));
