const fs=require('node:fs');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
process.chdir(path.join(__dirname,'..'));
if(!fs.existsSync('.env')){
  const password=crypto.randomBytes(24).toString('hex');
  const student=crypto.randomBytes(12).toString('base64url'),staff=crypto.randomBytes(12).toString('base64url');
  const publicUrl=process.env.CODESPACE_NAME ? `https://${process.env.CODESPACE_NAME}-3000.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev'}` : 'http://localhost:3000';
  const values={PORT:'3000',POSTGRES_PASSWORD:password,DATABASE_URL:`postgres://postgres:${password}@127.0.0.1:5433/lab_booking`,SESSION_SECRET:crypto.randomBytes(48).toString('hex'),SEED_STUDENT_PASSWORD:student,SEED_STAFF_PASSWORD:staff,PUBLIC_URL:publicUrl,GOOGLE_CLIENT_ID:process.env.GOOGLE_CLIENT_ID||'',GOOGLE_CLIENT_SECRET:process.env.GOOGLE_CLIENT_SECRET||'',GEMINI_API_KEY:process.env.GEMINI_API_KEY||'',GEMINI_MODEL:process.env.GEMINI_MODEL||''};
  fs.writeFileSync('.env',Object.entries(values).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join('\n')+'\n',{mode:0o600,flag:'wx'});
  fs.writeFileSync('.local-credentials.txt',`LOCAL DEVELOPMENT ACCOUNTS - DO NOT SHARE OR COMMIT\nstudent@example.test\n${student}\n\nstaff@example.test\n${staff}\n`,{mode:0o600,flag:'wx'});
  console.log('Created local configuration. Sign-in passwords are in .local-credentials.txt.');
}else console.log('Keeping existing .env and database volume.');
const config=require('node:util').parseEnv(fs.readFileSync('.env','utf8'));
const result=spawnSync('docker',['compose','up','-d','--build'],{stdio:'inherit',shell:false,env:{...process.env,...config}});
if(result.error || result.status!==0){console.error('Docker Compose could not start. Ensure Docker is running, then run npm run setup again.');process.exitCode=1;}
else console.log('Application starting on port 3000. In Codespaces, open port 3000 from Ports. Locally open http://localhost:3000.');
