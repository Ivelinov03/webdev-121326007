import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRecommendation,geminiClient,FALLBACK} from '../services/labRecommendation.js';
import {createFlow,validateFlow,exchangeCode,createGoogleAccounts} from '../services/googleService.js';
import {createBookingService,sofiaNow,validDate,future} from '../services/bookingService.js';
import {createMcpService} from '../services/mcpService.js';
import {positiveId,text,requireUser} from '../services/errors.js';
import {handle} from '../mcp-server/server.js';
const student={id:1,email:'student@example.test',role:'student'},staff={id:2,role:'staff'};
const labs=[{id:1,name:'Robotics',equipment:'GPU',location:'Room 1'}];
test('AC-14: model-selected lab displays stored data and sends only permitted fields',async()=>{
 let input;const recommend=createRecommendation({getAllLabs:async()=>labs},async i=>{input=i;return {labId:1,name:'Untrusted'};});
 assert.deepEqual(await recommend(student,'Train a model'),{lab:labs[0]});assert.equal(input.description,'Train a model');assert.deepEqual(input.labs,[{id:1,name:'Robotics',equipment:'GPU'}]);assert.equal(input.user,undefined);
 await assert.rejects(recommend(null,'task'),{status:401});await assert.rejects(recommend(student,''),{status:400});
});
test('AC-15 AC-16: timeout, failures, malformed and unknown model responses give deterministic fallback',async()=>{
 for(const client of [()=>{throw new Error('Synchronous failure');},async()=>{throw new Error('429');},async()=>({labId:99}),async()=>({labId:'1'}),async()=>null,()=>new Promise(()=>{})]){
  assert.deepEqual(await createRecommendation({getAllLabs:async()=>labs},client,10)(student,'task'),{error:FALLBACK});
 }
 const savedKey=process.env.GEMINI_API_KEY;delete process.env.GEMINI_API_KEY;
 assert.deepEqual(await createRecommendation({getAllLabs:async()=>labs})(student,'task'),{error:FALLBACK});
 if(savedKey)process.env.GEMINI_API_KEY=savedKey;
});
test('Gemini HTTP adapter validates failures and parses only structured output',async()=>{
 const oldFetch=global.fetch, oldKey=process.env.GEMINI_API_KEY,oldModel=process.env.GEMINI_MODEL;
 process.env.GEMINI_API_KEY='test-key';process.env.GEMINI_MODEL='test-model';
 try{
  global.fetch=async(url,options)=>{assert.match(url,/test-model:generateContent$/);assert.equal(options.headers['x-goog-api-key'],'test-key');return new Response(JSON.stringify({candidates:[{content:{parts:[{text:'{"labId":1}'}]}}]}));};
  assert.deepEqual(await geminiClient({description:'task',labs,signal:new AbortController().signal}),{labId:1});
  global.fetch=async()=>new Response('{}',{status:429});await assert.rejects(geminiClient({description:'task',labs}));
  global.fetch=async()=>new Response('{}');await assert.rejects(geminiClient({description:'task',labs}));
 }finally{global.fetch=oldFetch;if(oldKey)process.env.GEMINI_API_KEY=oldKey;else delete process.env.GEMINI_API_KEY;if(oldModel)process.env.GEMINI_MODEL=oldModel;else delete process.env.GEMINI_MODEL;}
});
test('Google state, PKCE, expiration and explicit link guard',()=>{
 const config={clientId:'client',clientSecret:'secret',publicUrl:'http://localhost:3000'};
 assert.throws(()=>createFlow('login',null,{}),{status:503});assert.throws(()=>createFlow('link',null,config),{status:401});
 const {flow,url}=createFlow('link',student,config),params=new URL(url).searchParams;
 assert.equal(params.get('code_challenge'),crypto.createHash('sha256').update(flow.verifier).digest('base64url'));assert.equal(params.get('code_challenge_method'),'S256');
 validateFlow(flow,flow.state,student);
 for(const [f,s,u,n] of [[undefined,'x',student],[flow,'wrong',student],[flow,flow.state,null],[flow,flow.state,{id:5}],[flow,flow.state,student,flow.created+600001],[flow,flow.state,student,flow.created-1]])assert.throws(()=>validateFlow(f,s,u,n));
 const login=createFlow('login',null,config);validateFlow(login.flow,login.flow.state,null);
});
test('Google ID token signature, audience, issuer and nonce are verified using mocked provider',async()=>{
 const {generateKeyPair,SignJWT,exportJWK}=await import('jose');const {privateKey,publicKey}=await generateKeyPair('RS256');const jwk=await exportJWK(publicKey);jwk.kid='test';jwk.alg='RS256';
 const flow={nonce:'nonce',verifier:'verifier'},config={clientId:'client',clientSecret:'secret',publicUrl:'http://localhost:3000'};
 let nonce='nonce',audience='client',issuer='https://accounts.google.com',status=200;
 const oldFetch=global.fetch;
 global.fetch=async(url,options)=>{
  if(String(url).includes('/certs'))return new Response(JSON.stringify({keys:[jwk]}),{headers:{'Content-Type':'application/json'}});
  assert.equal(new URLSearchParams(options.body).get('code_verifier'),'verifier');
  const token=await new SignJWT({nonce,email:'student@example.test',email_verified:true}).setProtectedHeader({alg:'RS256',kid:'test'}).setSubject('123').setIssuer(issuer).setAudience(audience).setIssuedAt().setExpirationTime('5m').sign(privateKey);
  return new Response(JSON.stringify({id_token:token}),{status});
 };
 try{
  assert.equal((await exchangeCode('code',flow,config)).sub,'123');
  nonce='wrong';await assert.rejects(exchangeCode('code',flow,config),{status:400});nonce='nonce';
  audience='wrong';await assert.rejects(exchangeCode('code',flow,config));audience='client';
  issuer='https://invalid.test';await assert.rejects(exchangeCode('code',flow,config));issuer='https://accounts.google.com';
  status=400;await assert.rejects(exchangeCode('code',flow,config),{status:502});await assert.rejects(exchangeCode('',flow,config),{status:400});
 }finally{global.fetch=oldFetch;}
});
test('Google account service rejects missing identity, unverified email and conflict errors',async()=>{
 const identity={sub:'sub',email:student.email,email_verified:true};
 for(const id of [null,{}, {...identity,email_verified:false},{...identity,sub:''},{...identity,email:'invalid'}])await assert.rejects(createGoogleAccounts({})(id,null,'login'),{status:403});
 await assert.rejects(createGoogleAccounts({})(identity,null,'link'),{status:401});
 await assert.rejects(createGoogleAccounts({resolveGoogle:async()=>{throw {code:'23505'};}})(identity,student,'link'),{status:409});
 const err=new Error('Database down');await assert.rejects(createGoogleAccounts({resolveGoogle:async()=>{throw err;}})(identity,null,'login'),err);
});
test('Booking service rejects invalid inputs before data writes and propagates infrastructure failures',async()=>{
 for(const id of [0,-1,'bad',null,{},1.5])assert.throws(()=>positiveId(id),{status:400});assert.equal(positiveId('2'),2);
 for(const value of [null,'','  ','x'.repeat(501)])assert.throws(()=>text(value,'name'),{status:400});assert.equal(text(' ok ','name'),'ok');
 for(const u of [null,{}, {id:0},{id:'1'}])assert.throws(()=>requireUser(u),{status:401});assert.throws(()=>requireUser(staff,'student'),{status:403});
 assert.equal(sofiaNow(new Date('2026-07-01T05:00:00Z')),'2026-07-01T08:00:00');assert.equal(sofiaNow(new Date('2026-01-01T06:00:00Z')),'2026-01-01T08:00:00');
 assert.equal(future('2026-01-01',8,new Date('2026-01-01T06:00:00Z')),false);assert.equal(validDate('2028-02-29'),'2028-02-29');
 for(const d of [null,'bad','2026-02-29','2026-99-99'])assert.throws(()=>validDate(d),{status:400});
 const down=new Error('Database down');const failing=async()=>{throw down;};
 const service=createBookingService({workstation:async()=>({id:1}),book:failing,addLab:failing,addWorkstation:failing});
 await assert.rejects(service.book(student,1,'2099-01-01',8),down);await assert.rejects(service.addLab(staff,{name:'Name',location:'Room',equipment:'PC'}),down);await assert.rejects(service.addWorkstation(staff,{labId:1,name:'Desk'}),down);
 await assert.rejects(service.addLab(staff),{status:400});await assert.rejects(service.addWorkstation(staff),{status:400});
 await assert.rejects(createBookingService({workstation:async()=>null}).book(student,1,'2099-01-01',8),{status:404});
});
test('AC-22: MCP rejects missing, expired and staff credentials before protected service access',async()=>{
 let called=false;const booking={mine:async()=>{called=true;}};
 const missing=createMcpService({resolve:async()=>null},booking);await assert.rejects(missing.call('a'.repeat(64),'my_bookings'),{status:401});
 const staffService=createMcpService({resolve:async()=>staff},booking);await assert.rejects(staffService.call('a'.repeat(64),'my_bookings'),{status:403});assert.equal(called,false);
 await assert.rejects(createMcpService({resolve:async()=>student},booking).call('a'.repeat(64),'unknown'),{status:400});
});
test('MCP protocol supports notifications, unknown methods and both lecture tools',async()=>{
 assert.equal(await handle({method:'notifications/initialized'}),undefined);
 assert.equal((await handle({id:1,method:'initialize'})).result.serverInfo.name,'lab-booking');
 assert.equal((await handle({id:2,method:'tools/list'})).result.tools.length,6);
 assert.equal((await handle({id:3,method:'wrong'})).error.code,-32601);
 assert.equal((await handle({id:4,method:'tools/call',params:{name:'wrong'}})).error.code,-32602);
 for(const [name,args] of [['find_lecture',{number:5}],['find_lecture',{number:99}],['search_lectures',{query:'web'}],['search_lectures',{query:'zzzznomatch'}],['search_lectures',{}],['my_bookings',{}]])assert.ok((await handle({id:5,method:'tools/call',params:{name,arguments:args}})).result.content);
});
