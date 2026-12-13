import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {Pool} from 'pg';
if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is required');
const url=new URL(process.env.DATABASE_URL);url.pathname='/lab_booking_test';process.env.DATABASE_URL=url.href;process.env.NODE_ENV='test';process.env.SESSION_SECRET='browser-test-session-only';process.env.SEED_STUDENT_PASSWORD='StudentPassword123!';process.env.SEED_STAFF_PASSWORD='StaffPassword123!';
delete process.env.GEMINI_API_KEY;delete process.env.GOOGLE_CLIENT_ID;
const guard=new Pool({connectionString:url.href});assert.equal((await guard.query('SELECT current_database()')).rows[0].current_database,'lab_booking_test');await guard.end();
const {default:db}=await import('../data/db.js');const {default:migrate}=await import('../db/migrate.js');const {default:seed}=await import('../db/seed.js');const {default:app}=await import('../server.js');
let server,browser,base;
const evidence=path.resolve('docs/evidence');fs.mkdirSync(evidence,{recursive:true});
test.before(async()=>{await migrate();await db.query('DELETE FROM labs');await seed();server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`;browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:process.platform==='win32'?{channel:'chrome'}:{})});});
test.after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));app.locals.sessionStore.close();await db.pool.end();});
async function start(width){const page=await browser.newPage({viewport:{width,height:900}});await page.coverage.startJSCoverage({resetOnNavigation:false});return page;}
async function finish(page){const entries=await page.coverage.stopJSCoverage();if(process.env.NODE_V8_COVERAGE){const result=entries.filter(e=>e.url.includes('/static/app.js')).map((e,i)=>({scriptId:String(i),url:path.resolve('public/app.js'),functions:e.functions}));fs.writeFileSync(path.join(process.env.NODE_V8_COVERAGE,`coverage-browser-${Date.now()}-${Math.random()}.json`),JSON.stringify({result}));}await page.close();}
async function signIn(page,email,password){await page.goto(base+'/login');await page.locator('#email').fill(email);await page.locator('#password').fill(password);await page.locator('#password').press('Enter');await page.waitForURL('**/labs');await page.locator('#labs-list .card').first().waitFor();}
for(const width of [380,768,1280])test(`Responsive UI ${width}px: sign-in, labs, booking, cancellation and logout`,async()=>{
 const page=await start(width),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base+'/login');await page.screenshot({path:path.join(evidence,`login-${width}.png`),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#email').fill('student@example.test');await page.locator('#password').fill('wrong');await page.locator('#password').press('Enter');await page.getByText('Invalid email or password',{exact:true}).waitFor();
  await signIn(page,'student@example.test','StudentPassword123!');await page.screenshot({path:path.join(evidence,`labs-${width}.png`),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.locator('#description').fill('Machine learning');await page.locator('#recommend-form button').click();await page.getByText('Recommendations are unavailable. Please choose a lab from the list.',{exact:true}).waitFor();
  await page.locator('#labs-list button').first().click();await page.locator('#slot-date').fill(new Date(Date.now()+86400000*2).toISOString().slice(0,10));await page.locator('#slots-form button').click();await page.locator('#slots-list button').first().waitFor();await page.locator('#slots-list button').first().click();await page.getByText('Booked. You can find this slot in My bookings.',{exact:true}).waitFor();
  await page.locator('#bookings-tab').click();await page.locator('#bookings-list .card').first().waitFor();assert.ok((await page.locator('#bookings-list h3').first().textContent()).length>0);
  await page.screenshot({path:path.join(evidence,`bookings-${width}.png`),fullPage:true});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Cancel booking',exact:true}).first().click();await page.getByText('Booking cancelled.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Account',exact:true}).click();await page.locator('#mcp-token').click();await page.getByText('Token created. Copy it now; signing out revokes it.',{exact:true}).waitFor();assert.equal((await page.locator('#token-output').inputValue()).length,64);
  await page.locator('#google-link').click();await page.getByText('Google sign-in is not configured',{exact:true}).waitFor();
  await page.locator('#logout-btn').click();await page.waitForURL('**/login');assert.deepEqual(errors,[]);
 }finally{await finish(page);}
});
test('Staff UI: create lab and workstation, view bookings, role-specific controls',async()=>{
 const page=await start(1280);try{await signIn(page,'staff@example.test','StaffPassword123!');assert.equal(await page.locator('#bookings-tab').isVisible(),false);await page.locator('#staff-tab').click();await page.locator('#lab-name').fill('Browser test lab');await page.locator('#lab-location').fill('Building D, Room 10');await page.locator('#lab-equipment').fill('GPU workstation');await page.locator('#lab-form button').click();await page.getByText('Lab added.',{exact:true}).waitFor();await page.locator('#staff-lab').selectOption({label:'Browser test lab'});await page.locator('#workstation-name').fill('Desk 1');await page.locator('#workstation-form button').click();await page.getByText('Workstation added.',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'staff-1280.png'),fullPage:true});}finally{await finish(page);}
});
test('UI states: loading, empty, error, success and recommendation progress/fallback',async()=>{
 const page=await start(768);try{
  await signIn(page,'student@example.test','StudentPassword123!');
  await page.route('**/api/labs',async route=>{await new Promise(r=>setTimeout(r,700));await route.fulfill({json:[]});});
  await page.locator('#reload-labs').click();await page.getByText('Loading labs…',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'state-loading.png'),fullPage:true});
  await page.getByText('No labs available. Please check again later.',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'state-empty.png'),fullPage:true});
  await page.unroute('**/api/labs');await page.route('**/api/labs',route=>route.fulfill({status:503,json:{error:'Labs are temporarily unavailable. Please try again.'}}));
  await page.locator('#reload-labs').click();await page.getByText('Labs are temporarily unavailable. Please try again.',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'state-error.png'),fullPage:true});
  await page.unroute('**/api/labs');await page.locator('#reload-labs').click();await page.locator('#labs-list .card').first().waitFor();await page.screenshot({path:path.join(evidence,'state-success.png'),fullPage:true});
  await page.route('**/api/recommendations',async route=>{await new Promise(r=>setTimeout(r,700));await route.fulfill({json:{error:'Recommendations are unavailable. Please choose a lab from the list.'}});});
  await page.locator('#description').fill('GPU project');await page.locator('#recommend-form button').click();await page.getByText('Finding a lab…',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'recommendation-thinking.png'),fullPage:true});
  await page.getByText('Recommendations are unavailable. Please choose a lab from the list.',{exact:true}).waitFor();await page.screenshot({path:path.join(evidence,'recommendation-fallback.png'),fullPage:true});
 }finally{await finish(page);}
});
test('Keyboard-only core flow: sign in, choose workstation, book and sign out',async()=>{
 const page=await start(1280);
 async function tabTo(selector){for(let i=0;i<80;i++){if(await page.evaluate(s=>document.activeElement?.matches(s),selector))return;await page.keyboard.press('Tab');}throw new Error('Keyboard could not reach '+selector);}
 try{
  await page.goto(base+'/login');await tabTo('#email');await page.keyboard.type('student@example.test');await page.keyboard.press('Tab');await page.keyboard.type('StudentPassword123!');await page.keyboard.press('Enter');await page.waitForURL('**/labs');await page.locator('#labs-list .card').first().waitFor();
  await tabTo('#labs-list button');await page.keyboard.press('Enter');await page.locator('#workstation option').first().waitFor({state:'attached'});await tabTo('#slot-date');
  await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');
  assert.ok(Number((await page.locator('#slot-date').inputValue()).slice(0,4)) > new Date().getFullYear());await tabTo('#slots-form button');await page.keyboard.press('Enter');await page.locator('#slots-list button').first().waitFor();await tabTo('#slots-list button');await page.keyboard.press('Enter');await page.getByText('Booked. You can find this slot in My bookings.',{exact:true}).waitFor();
  await tabTo('#logout-btn');await page.keyboard.press('Enter');await page.waitForURL('**/login');
 }finally{await finish(page);}
});
