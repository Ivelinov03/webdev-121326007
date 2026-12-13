const fs=require('node:fs');
const path=require('node:path');
const summary=JSON.parse(fs.readFileSync(path.join(__dirname,'../coverage/coverage-summary.json'),'utf8'));
let failed=false;
for(const file of fs.readdirSync(path.join(__dirname,'../services')).filter(f=>f.endsWith('.js'))){
  if(!Object.keys(summary).some(key=>key.replaceAll('\\','/').endsWith('/services/'+file))){console.error('Missing coverage for '+file);failed=true;}
}
for(const [file,counts] of Object.entries(summary)){
  if(!file.replaceAll('\\','/').includes('/services/'))continue;
  for(const metric of ['lines','branches','functions'])if(counts[metric].pct<100){console.error(`${path.basename(file)}: ${metric} ${counts[metric].pct}% (required 100%)`);failed=true;}
}
if(failed)process.exitCode=1;else console.log('Service coverage gate: 100% lines, branches and functions.');
