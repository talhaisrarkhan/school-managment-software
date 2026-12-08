// End-to-end tests for the dual-nature platform: school signup → superadmin approval,
// public marketplace privacy, and tenant isolation between two schools.
// Runs against the compiled app (npm run build) with a throwaway DATA_DIR.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-e2e-'));
process.env.DATA_DIR = dataDir;
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.BOOTSTRAP_SUPERADMIN_USERNAME = 'root';
process.env.BOOTSTRAP_SUPERADMIN_PASSWORD = 'Root-Test#123';

const { createApp } = await import('../dist/app.factory.js');

let app;
let base;
const tokens = {};

async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json };
}

async function login(username, password) {
  const r = await call('POST', '/api/auth/login', { body: { username, password } });
  assert.equal(r.status, 200, `login ${username}: ${JSON.stringify(r.body)}`);
  return r.body.token;
}

const school = (n, extra = {}) => ({
  name: `Test School ${n}`, type: 'School', city: n === 'A' ? 'Lahore' : 'Karachi', province: 'Punjab',
  phone: '042-1234567', email: `office${n.toLowerCase()}@example.pk`, website: `school${n.toLowerCase()}.example.pk`,
  admin_name: `Admin ${n}`, admin_username: `admin.${n.toLowerCase()}`, admin_email: `head${n.toLowerCase()}@example.pk`,
  password: `School${n}#pass1`, ...extra,
});

before(async () => {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  tokens.root = await login('root', 'Root-Test#123');
});

after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('school signup and approval', () => {
  test('a pending registration is not public and cannot sign in', async () => {
    const r = await call('POST', '/api/public/schools/register', { body: school('A') });
    assert.equal(r.status, 201);
    assert.equal(r.body.status, 'Pending');

    const list = await call('GET', '/api/public/marketplace');
    assert.equal(list.body.schools.length, 0);
    assert.equal((await call('GET', `/api/public/marketplace/${r.body.slug}`)).status, 404);

    const pendingLogin = await call('POST', '/api/auth/login', { body: { username: 'admin.a', password: 'SchoolA#pass1' } });
    assert.equal(pendingLogin.status, 403);
    assert.match(pendingLogin.body.error, /awaiting/i);
  });

  test('registration status is not revealed without the right password', async () => {
    const r = await call('POST', '/api/auth/login', { body: { username: 'admin.a', password: 'wrong-password' } });
    assert.equal(r.status, 401);
    assert.doesNotMatch(JSON.stringify(r.body), /Test School A/);
  });

  test('duplicate admin usernames are rejected', async () => {
    const r = await call('POST', '/api/public/schools/register', { body: school('A', { name: 'Another name' }) });
    assert.equal(r.status, 409);
  });

  test('superadmin approves; the school admin can then sign in', async () => {
    const pending = await call('GET', '/api/superadmin/schools?status=Pending', { token: tokens.root });
    pending.body = pending.body.rows;
    assert.equal(pending.status, 200);
    const a = pending.body.find((s) => s.admin_username === 'admin.a');
    assert.ok(a, 'pending school listed');
    assert.equal((await call('POST', `/api/superadmin/schools/${a.id}/approve`, { token: tokens.root })).status, 200);
    tokens.a = await login('admin.a', 'SchoolA#pass1');

    assert.equal((await call('POST', '/api/public/schools/register', { body: school('B') })).status, 201);
    const b = (await call('GET', '/api/superadmin/schools?status=Pending', { token: tokens.root })).body.rows.find((s) => s.admin_username === 'admin.b');
    await call('POST', `/api/superadmin/schools/${b.id}/approve`, { token: tokens.root });
    tokens.b = await login('admin.b', 'SchoolB#pass1');
  });

  test('a rejected registration cannot sign in and sees the reason', async () => {
    await call('POST', '/api/public/schools/register', { body: school('C') });
    const c = (await call('GET', '/api/superadmin/schools?status=Pending', { token: tokens.root })).body.rows.find((s) => s.admin_username === 'admin.c');
    const rej = await call('POST', `/api/superadmin/schools/${c.id}/reject`, { token: tokens.root, body: { reason: 'Incomplete documents' } });
    assert.equal(rej.status, 200);
    const r = await call('POST', '/api/auth/login', { body: { username: 'admin.c', password: 'SchoolC#pass1' } });
    assert.equal(r.status, 403);
    assert.match(r.body.error, /Incomplete documents/);
  });
});

describe('public marketplace', () => {
  test('lists approved schools city-wise without private fields', async () => {
    const r = await call('GET', '/api/public/marketplace');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.schools.map((s) => s.name).sort(), ['Test School A', 'Test School B']);
    assert.deepEqual(r.body.cities.map((c) => c.city).sort(), ['Karachi', 'Lahore']);
    const lahore = await call('GET', '/api/public/marketplace?city=Lahore');
    assert.deepEqual(lahore.body.schools.map((s) => s.name), ['Test School A']);

    const blob = JSON.stringify(r.body) + JSON.stringify((await call('GET', `/api/public/marketplace/${r.body.schools[0].slug}`)).body);
    for (const secret of ['admin_username', 'pending_password_hash', 'password', 'admin_email', 'admin_phone', 'rejection_reason', 'approved_by']) {
      assert.ok(!blob.includes(secret), `public payload must not contain ${secret}`);
    }
  });

  test('visitors can contact a school; only that school sees the inquiry', async () => {
    const a = (await call('GET', '/api/public/marketplace?city=Lahore')).body.schools[0];
    const r = await call('POST', `/api/public/marketplace/${a.id}/contact`, {
      body: { sender_name: 'Parent One', sender_phone: '0300-1234567', message: 'Is admission open for Class 5?' },
    });
    assert.equal(r.status, 201);
    const mine = await call('GET', '/api/school-inquiries', { token: tokens.a });
    assert.equal(mine.body.length, 1);
    const theirs = await call('GET', '/api/school-inquiries', { token: tokens.b });
    assert.equal(theirs.body.length, 0);
    const steal = await call('PUT', `/api/school-inquiries/${mine.body[0].id}`, { token: tokens.b, body: { status: 'Resolved' } });
    assert.equal(steal.status, 404);
  });

  test('contact form input is validated', async () => {
    const a = (await call('GET', '/api/public/marketplace?city=Lahore')).body.schools[0];
    const r = await call('POST', `/api/public/marketplace/${a.id}/contact`, { body: { sender_name: '', message: '' } });
    assert.equal(r.status, 400);
  });
});

describe('tenant isolation', () => {
  let classA;
  test('records created by school A are invisible to school B', async () => {
    const c = await call('POST', '/api/r/classes', { token: tokens.a, body: { name: 'Class 5', level: 'Primary', sort_order: 5 } });
    assert.equal(c.status, 201, JSON.stringify(c.body));
    classA = c.body.id;
    const listB = await call('GET', '/api/r/classes', { token: tokens.b });
    assert.equal(listB.status, 200);
    const rowsB = listB.body.rows ?? listB.body;
    assert.ok(!rowsB.some((r) => r.id === classA), 'B must not see A class');
    assert.equal((await call('GET', `/api/r/classes/${classA}`, { token: tokens.b })).status, 404);
  });

  test('school B cannot update or delete school A records', async () => {
    assert.equal((await call('PUT', `/api/r/classes/${classA}`, { token: tokens.b, body: { name: 'Hacked', level: 'Primary' } })).status, 404);
    assert.equal((await call('DELETE', `/api/r/classes/${classA}`, { token: tokens.b })).status, 404);
    const still = await call('GET', `/api/r/classes/${classA}`, { token: tokens.a });
    assert.equal(still.body.name ?? still.body.row?.name, 'Class 5');
  });

  test('school B cannot point its records at school A rows', async () => {
    const r = await call('POST', '/api/r/sections', { token: tokens.b, body: { class_id: classA, name: 'X', capacity: 30 } });
    assert.equal(r.status, 400);
  });

  test('school_id in the request body is ignored', async () => {
    const meA = (await call('GET', '/api/auth/me', { token: tokens.a })).body.user.school_id;
    const r = await call('POST', '/api/r/classes', { token: tokens.b, body: { name: 'Class 6', level: 'Primary', school_id: meA } });
    assert.equal(r.status, 201);
    const listA = await call('GET', '/api/r/classes', { token: tokens.a });
    assert.ok(!(listA.body.rows ?? listA.body).some((x) => x.name === 'Class 6'));
  });
});

describe('school settings', () => {
  test('profile changes appear on the marketplace listing of that school only', async () => {
    const r = await call('PUT', '/api/settings', { token: tokens.a, body: { tagline: 'Learning with joy', website: 'newsite.example.pk' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const list = (await call('GET', '/api/public/marketplace')).body.schools;
    const a = list.find((s) => s.name === 'Test School A');
    const b = list.find((s) => s.name === 'Test School B');
    assert.equal(a.tagline, 'Learning with joy');
    assert.equal(a.website, 'https://newsite.example.pk');
    assert.notEqual(b.tagline, 'Learning with joy');
  });

  test('a script URL is refused as the website', async () => {
    const r = await call('PUT', '/api/settings', { token: tokens.a, body: { website: 'javascript:alert(1)' } });
    assert.equal(r.status, 400);
  });
});

describe('superadmin authorization', () => {
  test('school users and visitors cannot reach superadmin endpoints', async () => {
    assert.equal((await call('GET', '/api/superadmin/dashboard')).status, 401);
    assert.equal((await call('GET', '/api/superadmin/dashboard', { token: tokens.a })).status, 403);
    assert.equal((await call('GET', '/api/superadmin/schools', { token: tokens.a })).status, 403);
  });

  test('only the superadmin can download the full database backup', async () => {
    assert.equal((await call('GET', '/api/admin/backup', { token: tokens.a })).status, 403);
    const res = await fetch(`${base}/api/admin/backup`, { headers: { authorization: `Bearer ${tokens.root}` } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-disposition'), /taleem360-backup-.*\.json\.gz/);
    const dump = JSON.parse(zlib.gunzipSync(Buffer.from(await res.arrayBuffer())).toString('utf8'));
    assert.equal(dump.format, 'taleem360-backup');
    assert.ok(dump.tables.schools.length >= 2 && Array.isArray(dump.tables.fee_invoices));
  });

  test('superadmin cannot read school management data directly', async () => {
    assert.equal((await call('GET', '/api/r/classes', { token: tokens.root })).status, 403);
  });

  test('dashboard and reports return platform analytics', async () => {
    const d = await call('GET', '/api/superadmin/dashboard', { token: tokens.root });
    assert.equal(d.status, 200);
    const r = await call('GET', '/api/superadmin/reports', { token: tokens.root });
    assert.equal(r.status, 200);
  });
});

describe('editing a school', () => {
  test('a one-field update leaves every other field unchanged', async () => {
    const before = (await call('GET', '/api/superadmin/schools?q=Test School B', { token: tokens.root })).body.rows[0];
    const r = await call('PUT', `/api/superadmin/schools/${before.id}`, { token: tokens.root, body: { is_featured: true } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const after = r.body.school;
    assert.equal(after.is_featured, 1);
    for (const k of ['name', 'city', 'phone', 'email', 'website', 'admin_name', 'admin_username', 'admin_email', 'status']) {
      assert.equal(after[k], before[k], `${k} must be preserved`);
    }
  });

  test('invalid edits are rejected', async () => {
    const s = (await call('GET', '/api/superadmin/schools?q=Test School B', { token: tokens.root })).body.rows[0];
    assert.equal((await call('PUT', `/api/superadmin/schools/${s.id}`, { token: tokens.root, body: { status: 'Deleted' } })).status, 400);
    assert.equal((await call('PUT', `/api/superadmin/schools/${s.id}`, { token: tokens.root, body: { logo_color: 'red' } })).status, 400);
  });
});

describe('suspension and deletion', () => {
  test('suspending a school revokes its open sessions and hides it from the marketplace', async () => {
    const a = (await call('GET', '/api/superadmin/schools?q=Test School A', { token: tokens.root })).body.rows[0];
    const r = await call('PUT', `/api/superadmin/schools/${a.id}`, { token: tokens.root, body: { status: 'Suspended' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((await call('GET', '/api/auth/me', { token: tokens.a })).status, 401);
    assert.equal((await call('GET', '/api/public/marketplace?city=Lahore')).body.schools.length, 0);
  });

  test('deleting a school removes its users and data', async () => {
    const b = (await call('GET', '/api/superadmin/schools?q=Test School B', { token: tokens.root })).body.rows[0];
    assert.equal((await call('DELETE', `/api/superadmin/schools/${b.id}`, { token: tokens.root })).status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token: tokens.b })).status, 401);
    const again = await call('POST', '/api/auth/login', { body: { username: 'admin.b', password: 'SchoolB#pass1' } });
    assert.equal(again.status, 401);
  });
});
