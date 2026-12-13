import test from 'node:test';
import assert from 'node:assert/strict';
import {Pool} from 'pg';
import {spawn} from 'node:child_process';
if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const url=new URL(process.env.DATABASE_URL);url.pathname='/lab_booking_test';
process.env.DATABASE_URL=url.href;process.env.NODE_ENV='test';process.env.SESSION_SECRET='integration-test-secret-only';
process.env.SEED_STUDENT_PASSWORD='StudentPassword123!';process.env.SEED_STAFF_PASSWORD='StaffPassword123!';
const guard=new Pool({connectionString:url.href});
assert.equal((await guard.query('SELECT current_database()')).rows[0].current_database,'lab_booking_test');await guard.end();
const {default:db}=await import('../data/db.js');
const {default:migrate}=await import('../db/migrate.js');
const {default:seed}=await import('../db/seed.js');
const {default:app}=await import('../server.js');
const {createMcpService}=await import('../services/mcpService.js');
const {createBookingService}=await import('../services/bookingService.js');
const {default:bookingData}=await import('../data/bookingData.js');
const {default:mcpData}=await import('../data/mcpData.js');
const {createGoogleAccounts}=await import('../services/googleService.js');
const {default:googleData}=await import('../data/googleData.js');
const mcp=createMcpService(mcpData,createBookingService(bookingData));
let server,base,student,staff,workstation,lab,studentId,otherId;
const tomorrow=new Date(Date.now()+86400000*2).toISOString().slice(0,10);
function cookie(r){return r.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');}
async function request(path,client,method='GET',body){
 const r=await fetch(base+path,{method,headers:{...(client?{cookie:client.cookie,'x-csrf-token':client.csrf}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});
 const text=await r.text();let data;try{data=JSON.parse(text);}catch{data=text;}return {status:r.status,data,headers:r.headers};
}
async function login(email,password){const r=await fetch(base+'/api/csrf-token');const client={cookie:cookie(r),csrf:(await r.json()).csrfToken};const response=await request('/api/login',client,'POST',{email,password});assert.equal(response.status,200);client.cookie=response.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');client.csrf=response.data.csrfToken;return client;}
test.before(async()=>{
 await migrate();assert.notEqual(process.exitCode,1);await seed();assert.notEqual(process.exitCode,1);
 await db.query('DELETE FROM bookings');await db.query('DELETE FROM mcp_tokens');
 await db.query("UPDATE users SET google_id=NULL WHERE email='student@example.test'");
 await db.query("DELETE FROM users WHERE email IN ('google-new@example.test','other@example.test')");
 studentId=(await db.query("SELECT id FROM users WHERE email='student@example.test'")).rows[0].id;
 otherId=(await db.query("INSERT INTO users(email,role) VALUES('other@example.test','student') RETURNING id")).rows[0].id;
 lab=(await db.query('SELECT id FROM labs ORDER BY id LIMIT 1')).rows[0].id;
 workstation=(await db.query('SELECT id FROM workstations WHERE lab_id=$1 ORDER BY id LIMIT 1',[lab])).rows[0].id;
 await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve);});base=`http://127.0.0.1:${server.address().port}`;
 student=await login('student@example.test','StudentPassword123!');staff=await login('staff@example.test','StaffPassword123!');
});
test.after(async()=>{if(server)await new Promise(r=>server.close(r));app.locals.sessionStore.close();await db.pool.end();});
test('AC-1: available hours, Sofia time, invalid dates and past booking rejection',async()=>{
 const result=await request(`/api/slots?workstationId=${workstation}&date=${tomorrow}`,student);assert.equal(result.status,200);assert.deepEqual(result.data.map(x=>x.hour),[8,9,10,11,12,13,14,15,16,17]);
 for(const body of [{date:'2000-01-01',hour:8},{date:tomorrow,hour:18},{date:'2026-02-30',hour:10}])assert.ok([400,409].includes((await request('/api/bookings',student,'POST',{workstationId:workstation,...body})).status));
 assert.equal((await request('/api/slots?workstationId=0&date=bad',student)).status,400);
 assert.equal((await request(`/api/slots?workstationId=999999&date=${tomorrow}`,student)).status,404);
 assert.equal((await request(`/api/labs/${lab}/workstations`,student)).status,200);
});
test('AC-2 AC-3 AC-4: concurrent booking is unique, visible and cancellable',async()=>{
 const responses=await Promise.all([request('/api/bookings',student,'POST',{workstationId:workstation,date:tomorrow,hour:8}),request('/api/bookings',student,'POST',{workstationId:workstation,date:tomorrow,hour:8})]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);assert.equal(responses.find(r=>r.status===409).data.error,'This slot is already booked');
 const booking=responses.find(r=>r.status===201).data;
 assert.equal((await request('/api/bookings',student)).data.filter(b=>b.id===booking.id).length,1);
 assert.equal((await request(`/api/slots?workstationId=${workstation}&date=${tomorrow}`,student)).data.some(s=>s.hour===8),false);
 assert.equal((await request(`/api/bookings/${booking.id}`,student,'DELETE')).status,200);
 assert.equal((await request(`/api/slots?workstationId=${workstation}&date=${tomorrow}`,student)).data.some(s=>s.hour===8),true);
});
test('AC-5 AC-6: ownership and past cancellations preserve rows',async()=>{
 const other=(await db.query('INSERT INTO bookings(student_id,workstation_id,slot_date,hour) VALUES($1,$2,$3,9) RETURNING id',[otherId,workstation,tomorrow])).rows[0];
 assert.equal((await request(`/api/bookings/${other.id}`,student,'DELETE')).status,403);
 const past=(await db.query("INSERT INTO bookings(student_id,workstation_id,slot_date,hour) VALUES($1,$2,'2000-01-01',9) RETURNING id",[studentId,workstation])).rows[0];
 const response=await request(`/api/bookings/${past.id}`,student,'DELETE');assert.equal(response.status,409);assert.equal(response.data.error,'Only future bookings can be cancelled');
 assert.equal((await db.query('SELECT id FROM bookings WHERE id=ANY($1)',[[other.id,past.id]])).rowCount,2);
 assert.equal((await request('/api/bookings/999999',student,'DELETE')).status,404);
});
test('AC-7 AC-8 AC-9: staff creation, role guards and private booking lists',async()=>{
 const input={name:`Integration lab ${Date.now()}`,location:'Test room',equipment:'Test workstation'};
 assert.equal((await request('/api/labs',student,'POST',input)).status,403);
 assert.equal((await request('/api/workstations',student,'POST',{labId:lab,name:'Forbidden'})).status,403);
 const created=await request('/api/labs',staff,'POST',input);assert.equal(created.status,201);
 const station=await request('/api/workstations',staff,'POST',{labId:created.data.id,name:'Desk A'});assert.equal(station.status,201);
 assert.equal((await request(`/api/labs/${created.data.id}/workstations`,staff)).data[0].name,'Desk A');
 assert.equal((await request('/api/labs',staff,'POST',input)).status,409);
 assert.equal((await request('/api/workstations',staff,'POST',{labId:999999,name:'Missing'})).status,404);
 assert.equal((await request('/api/labs',staff,'POST',{name:' '})).status,400);
 assert.equal((await request('/api/staff/bookings',student)).status,403);
 const mine=(await request('/api/bookings',student)).data;assert.ok(mine.every(b=>b.student_id===studentId));
 assert.ok((await request('/api/staff/bookings',staff)).data.some(b=>b.student_id===otherId));
 assert.equal((await request('/api/bookings',staff,'POST',{workstationId:workstation,date:tomorrow,hour:10})).status,403);
});
test('AC-17 AC-18: explicit Google linking retains identity and rejects implicit/unverified linking',async()=>{
 const resolve=createGoogleAccounts(googleData),local={id:studentId,email:'student@example.test',role:'student'};
 const identity={sub:'verified-test-google-id',email:local.email,email_verified:true};
 await assert.rejects(resolve(identity,null,'login'),{status:409});
 await assert.rejects(resolve({...identity,email_verified:false},local,'link'),{status:403});
 await assert.rejects(resolve({...identity,email:'other@example.test'},local,'link'),{status:403});
 const before=(await db.query('SELECT id FROM bookings WHERE student_id=$1',[studentId])).rows;
 assert.deepEqual(await resolve(identity,local,'link'),local);assert.deepEqual(await resolve(identity,null,'login'),local);
 assert.deepEqual((await db.query('SELECT id FROM bookings WHERE student_id=$1',[studentId])).rows,before);
 const fresh=await resolve({sub:'new-google-id',email:'google-new@example.test',email_verified:true},null,'login');assert.equal(fresh.role,'student');
});
test('AC-19 AC-20 AC-22: MCP shares booking rules, rejects expired credentials and revokes on logout',async()=>{
 const response=await request('/api/mcp-token',student,'POST');assert.equal(response.status,200);const token=response.data.token;
 const transport=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['mcp-server/server.js'],{env:{...process.env,MCP_TOKEN:token},stdio:['pipe','pipe','pipe']});let out='',err='';
  const timer=setTimeout(()=>{child.kill();reject(new Error('MCP transport timeout'));},10000);
  child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);child.on('error',reject);child.on('close',code=>{clearTimeout(timer);code===0?resolve({out,err}):reject(new Error('MCP process failed'));});
  child.stdin.end('invalid json\n'+JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n'+JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'my_bookings',arguments:{userId:otherId}}})+'\n');
 });
 const replies=transport.out.trim().split('\n').map(JSON.parse);assert.equal(replies[0].error.code,-32700);assert.equal(replies[1].result.isError,false);assert.equal(transport.err,'');assert.ok(JSON.parse(replies[1].result.content[0].text).every(b=>b.student_id===studentId));
 const booked=await mcp.call(token,'book_slot',{workstationId:workstation,date:tomorrow,hour:11,userId:otherId});assert.equal(booked.student_id,studentId);
 assert.equal((await request('/api/bookings',student,'POST',{workstationId:workstation,date:tomorrow,hour:11})).status,409);
 const other=(await db.query('SELECT id FROM bookings WHERE student_id=$1',[otherId])).rows[0];await assert.rejects(mcp.call(token,'cancel_booking',{bookingId:other.id}),{status:403});
 assert.equal((await db.query('SELECT id FROM bookings WHERE id=$1',[other.id])).rowCount,1);
 assert.ok((await mcp.call(token,'my_bookings')).every(b=>b.student_id===studentId));
 assert.ok(!(await mcp.call(token,'list_free_slots',{workstationId:workstation,date:tomorrow})).some(s=>s.hour===11));
 await mcp.call(token,'cancel_booking',{bookingId:booked.id});
 await assert.rejects(mcp.call('', 'my_bookings'),{status:401});await assert.rejects(mcp.call('a'.repeat(64),'my_bookings'),{status:401});
 assert.equal((await request('/api/mcp-token',staff,'POST')).status,403);
 await db.query("UPDATE mcp_tokens SET expires_at=NOW()-INTERVAL '1 second'");await assert.rejects(mcp.call(token,'my_bookings'),{status:401});
 const token2=(await request('/api/mcp-token',student,'POST')).data.token;
 const csrfMissing=await request('/api/logout',{...student,csrf:'wrong'},'POST');assert.equal(csrfMissing.status,403);assert.equal((await request('/api/me',student)).status,200);
 assert.equal((await request('/api/logout',student,'POST')).status,200);await assert.rejects(mcp.call(token2,'my_bookings'),{status:401});
 assert.equal((await request('/api/me',student)).status,401);
});

test('HTTP health, protected pages, Google failure flows and session cookie policy',async()=>{
 assert.equal((await request('/health')).data.status,'ok');
 const active=await login('student@example.test','StudentPassword123!');
 assert.equal((await request('/',active)).headers.get('location'),'/labs');
 assert.equal((await request('/login',active)).headers.get('location'),'/labs');
 assert.equal((await request('/api/recommendations',active,'POST',{description:'task'})).data.error,'Recommendations are unavailable. Please choose a lab from the list.');
 const bad=await request('/auth/google/callback?state=bad&code=x');assert.equal(bad.status,302);assert.match(bad.headers.get('location'),/authError=/);
 process.env.GOOGLE_CLIENT_ID='test-client';process.env.GOOGLE_CLIENT_SECRET='test-secret';process.env.PUBLIC_URL=base;
 const start=await request('/api/google/start',active,'POST',{link:true});assert.equal(start.status,200);assert.equal(new URL(start.data.url).searchParams.get('code_challenge_method'),'S256');
 const rejected=await request('/auth/google/callback?state=wrong&code=x',active);assert.equal(rejected.status,302);assert.match(rejected.headers.get('location'),/^\/labs\?authError=/);
 delete process.env.GOOGLE_CLIENT_ID;delete process.env.GOOGLE_CLIENT_SECRET;delete process.env.PUBLIC_URL;
 const csrf=await fetch(base+'/api/csrf-token');assert.match(csrf.headers.get('set-cookie'),/HttpOnly/);assert.match(csrf.headers.get('set-cookie'),/SameSite=Lax/);
});
