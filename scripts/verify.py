from pathlib import Path
import hashlib,json,subprocess
R=Path(__file__).resolve().parents[1]
manifest=json.loads((R/'src/animations/sites/manifest.json').read_text(encoding='utf-8'))
assert len(manifest)==7
assert sum(s['sceneCount'] for s in manifest)==16
for site in manifest:
 for name in ['index.js','renderers.js','manifest.json','README.md']:
  assert (R/'src/animations/sites'/site['directory']/name).is_file()
for p in (R/'src').rglob('*.js'):
 subprocess.run(['node','--check',str(p)],check=True,capture_output=True)
subprocess.run(['node','--check',str(R/'dist/runtime.check.js')],check=True)
shell=(R/'src/shell.template.html').read_text(encoding='utf-8')
dev=shell.replace('<style>__STYLES__</style>','<link rel="stylesheet" href="src/styles/s10.css"><link rel="stylesheet" href="src/styles/refinements.css"><link rel="stylesheet" href="src/styles/tv-shell.css">').replace('<script>__SCRIPTS__</script>','<script type="module" src="src/runtime.js"></script>')
assert (R/'index.html').read_text(encoding='utf-8')==dev,'Development entry differs from built TV shell'
assert (R/'dist/settings/link-policy.js').read_bytes()==(R/'src/settings/link-policy.js').read_bytes(),'API policy missing from build'
archive=R/'archive/reuse/cinematic-original'
for name,want in json.loads((archive/'EXPECTED.json').read_text(encoding='utf-8')).items():
 assert hashlib.sha256((archive/'assets/programmes'/name).read_bytes()).hexdigest()==want,name
for source in json.loads((archive/'MANIFEST.json').read_text(encoding='utf-8'))['sources']:
 assert hashlib.sha256((R/source['path']).read_bytes()).hexdigest()==source['sha256'],source['path']
checks=R/'baseline/checksums.json'
if checks.exists():
 for path,want in json.loads(checks.read_text(encoding='utf-8')).items():
  assert hashlib.sha256((R/path).read_bytes()).hexdigest()==want,path
print('Verified syntax, seven site boundaries, 16 scenes, entry/API policy parity and baseline/archive hashes')
