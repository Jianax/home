import {spawnSync} from 'node:child_process';
const commands=process.platform==='win32'?[['py',['-3']],['python',[]],['python3',[]]]:[['python3',[]],['python',[]]];
for(const [command,prefix] of commands){
  const result=spawnSync(command,[...prefix,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}});
  if(result.error?.code==='ENOENT')continue;
  if(result.error){console.error(result.error.message);process.exit(1);}
  process.exit(result.status??1);
}
console.error('Python 3 is required. Install it or make python3, python, or py available on PATH.');
process.exit(1);
