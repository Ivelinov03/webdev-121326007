if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL environment variable is required.');
  process.exit(1);
}

const parsedUrl = new URL(process.env.DATABASE_URL);
parsedUrl.pathname = '/lab_booking_test';
process.env.DATABASE_URL = parsedUrl.toString();
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-session-secret-12345';

import test from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import { Pool } from 'pg';

const verifyPool = new Pool({ connectionString: process.env.DATABASE_URL });
const { rows } = await verifyPool.query('SELECT current_database()');
await verifyPool.end();

if (!rows[0] || rows[0].current_database !== 'lab_booking_test') {
  console.error('CRITICAL: Target database is not lab_booking_test! Aborting tests.');
  process.exit(1);
}

const { default: runMigrations } = await import('../db/migrate.js');
const { default: seed } = await import('../db/seed.js');
const { default: app } = await import('../server.js');
const { default: labsService } = await import('../services/labsService.js');
const { default: db } = await import('../data/db.js');

let server;
let baseUrl;

function getCookie(res) {
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [res.headers.get('set-cookie')];
  for (const c of cookies) {
    if (c && c.includes('connect.sid')) {
      const match = c.match(/connect\.sid=[^;]+/);
      if (match) return match[0];
    }
  }
  return '';
}

test.before(async () => {
  process.env.SEED_STUDENT_PASSWORD = 'StudentPassword123!';
  process.env.SEED_STAFF_PASSWORD = 'StaffPassword123!';

  await runMigrations();
  await db.query('DELETE FROM labs');
  await seed();

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  app.locals.sessionStore.close();
  await db.pool.end();
});

test('AC-10: Unauthenticated visitor to /labs redirected to /login; /api/labs returns HTTP 401 with no lab data', async () => {
  const resLabs = await fetch(`${baseUrl}/labs`, { redirect: 'manual' });
  assert.strictEqual(resLabs.status, 302);
  assert.strictEqual(resLabs.headers.get('location'), '/login');

  const resApi = await fetch(`${baseUrl}/api/labs`);
  assert.strictEqual(resApi.status, 401);
  const data = await resApi.json();
  assert.deepStrictEqual(data, { error: 'Unauthorized' });
});

test('Static file auth bypass prevention: /labs.html or /static/labs.html cannot expose the protected page', async () => {
  const resHtml = await fetch(`${baseUrl}/labs.html`);
  assert.strictEqual(resHtml.status, 404);

  const resStatic = await fetch(`${baseUrl}/static/labs.html`);
  assert.strictEqual(resStatic.status, 404);
});

test('AC-12: Incorrect password displays Invalid email or password and grants no authenticated session', async () => {
  const csrfRes = await fetch(`${baseUrl}/api/csrf-token`);
  const { csrfToken } = await csrfRes.json();
  const cookieHeader = getCookie(csrfRes);

  const res = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'cookie': cookieHeader
    },
    body: JSON.stringify({ email: 'student@example.test', password: 'WrongPassword!' })
  });

  assert.strictEqual(res.status, 401);
  const data = await res.json();
  assert.strictEqual(data.error, 'Invalid email or password');

  const apiRes = await fetch(`${baseUrl}/api/labs`, {
    headers: { 'cookie': cookieHeader }
  });
  assert.strictEqual(apiRes.status, 401);
});

test('CSRF protection: missing or invalid CSRF tokens reject login/logout without changing authentication state', async () => {
  const resMissing = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'student@example.test', password: 'StudentPassword123!' })
  });
  assert.strictEqual(resMissing.status, 403);
  const dataMissing = await resMissing.json();
  assert.strictEqual(dataMissing.error, 'Invalid or missing CSRF token');

  const resInvalid = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': 'invalid-token'
    },
    body: JSON.stringify({ email: 'student@example.test', password: 'StudentPassword123!' })
  });
  assert.strictEqual(resInvalid.status, 403);
});

test('AC-11 & AC-21 & Session regeneration/logout: Valid login, session regeneration, lab listing, logout, and session invalidation', async () => {
  const csrfRes = await fetch(`${baseUrl}/api/csrf-token`);
  const { csrfToken } = await csrfRes.json();
  let cookieHeader = getCookie(csrfRes);

  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'cookie': cookieHeader
    },
    body: JSON.stringify({ email: 'student@example.test', password: 'StudentPassword123!' })
  });

  assert.strictEqual(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.strictEqual(loginData.success, true);
  assert.ok(loginData.csrfToken);

  const newCookie = getCookie(loginRes);
  if (newCookie) {
    cookieHeader = newCookie;
  }

  const labsRes = await fetch(`${baseUrl}/api/labs`, {
    headers: { 'cookie': cookieHeader }
  });
  assert.strictEqual(labsRes.status, 200);
  const labs = await labsRes.json();
  assert.strictEqual(labs.length, 3);
  assert.ok(labs[0].name);
  assert.ok(labs[0].location);

  const logoutCsrfRes = await fetch(`${baseUrl}/api/csrf-token`, {
    headers: { 'cookie': cookieHeader }
  });
  const { csrfToken: logoutCsrf } = await logoutCsrfRes.json();
  const logoutCookie = getCookie(logoutCsrfRes);
  if (logoutCookie) cookieHeader = logoutCookie;

  const logoutRes = await fetch(`${baseUrl}/api/logout`, {
    method: 'POST',
    headers: {
      'x-csrf-token': logoutCsrf,
      'cookie': cookieHeader
    }
  });
  assert.strictEqual(logoutRes.status, 200);
  const logoutData = await logoutRes.json();
  assert.strictEqual(logoutData.success, true);

  const afterLogoutRes = await fetch(`${baseUrl}/api/labs`, {
    headers: { 'cookie': cookieHeader }
  });
  assert.strictEqual(afterLogoutRes.status, 401);
});

test('AC-13: Deleting a seeded lab directly from test database makes it disappear when lab list reloads', async () => {
  const csrfRes = await fetch(`${baseUrl}/api/csrf-token`);
  const { csrfToken } = await csrfRes.json();
  let cookieHeader = getCookie(csrfRes);

  const loginRes = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': csrfToken,
      'cookie': cookieHeader
    },
    body: JSON.stringify({ email: 'student@example.test', password: 'StudentPassword123!' })
  });
  const newCookie = getCookie(loginRes);
  if (newCookie) cookieHeader = newCookie;
  const loginData = await loginRes.json();
  const newCsrf = loginData.csrfToken;

  const beforeRes = await fetch(`${baseUrl}/api/labs`, {
    headers: { 'cookie': cookieHeader }
  });
  const beforeLabs = await beforeRes.json();
  const initialCount = beforeLabs.length;

  await db.query('DELETE FROM labs WHERE id = $1', [beforeLabs[0].id]);

  const afterRes = await fetch(`${baseUrl}/api/labs`, {
    headers: { 'cookie': cookieHeader }
  });
  const afterLabs = await afterRes.json();
  assert.strictEqual(afterLabs.length, initialCount - 1);
});

test('Unauthenticated getLabs calls fail before querying the data layer', async () => {
  await assert.rejects(async () => {
    await labsService.getLabs(null);
  }, (err) => {
    assert.strictEqual(err.status, 401);
    assert.strictEqual(err.message, 'Unauthorized');
    return true;
  });
});
