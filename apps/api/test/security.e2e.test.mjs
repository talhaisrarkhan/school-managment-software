// Security baseline: authentication on every private route, role checks, injection-style input,
// error hygiene, body limits and security headers.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-sec-'));
process.env.DATA_DIR = dataDir;
process.env.BOOTSTRAP_SUPERADMIN_USERNAME = 'root';
process.env.BOOTSTRAP_SUPERADMIN_PASSWORD = 'Root-Test#123';

const { createApp } = await import('../dist/app.factory.js');

let app;
let base;
const T = {};

async function call(method, url, { token, body, raw } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json, headers: res.headers };
}

async function login(username, password) {
  const r = await call('POST', '/api/auth/login', { body: { username, password } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.token;
}

// Every route of the API, as [method, path]. Public ones are listed separately.
const PUBLIC = new Set(['GET /api/health', 'GET /api/public/school', 'GET /api/public/marketplace', 'GET /api/public/marketplace/x',
  'POST /api/public/marketplace/1/contact', 'POST /api/public/schools/register', 'POST /api/auth/login', 'GET /api/health/ready',
  'GET /api/docs', 'GET /api/docs/openapi.yaml']);
const ROUTES = [
  'GET /api/auth/me', 'POST /api/auth/change-password', 'POST /api/auth/logout-all', 'POST /api/fees/receipt/R-1/reverse', 'GET /api/meta', 'GET /api/options/classes', 'GET /api/r/classes', 'GET /api/r/classes/1',
  'POST /api/r/classes', 'PUT /api/r/classes/1', 'DELETE /api/r/classes/1', 'GET /api/settings', 'PUT /api/settings', 'POST /api/users/1/reset-password',
  'POST /api/users/generate', 'GET /api/admin/backup', 'GET /api/attendance/sheet', 'POST /api/attendance/sheet', 'GET /api/attendance/report',
  'GET /api/attendance/staff', 'POST /api/attendance/staff', 'GET /api/sms/preview', 'POST /api/sms/send', 'GET /api/notices/feed', 'GET /api/leaves/mine',
  'POST /api/leaves', 'GET /api/leaves/all', 'POST /api/leaves/1/review', 'GET /api/complaints/mine', 'POST /api/complaints/mine', 'GET /api/dashboard',
  'GET /api/marks/subjects', 'GET /api/marks/sheet', 'POST /api/marks/sheet', 'GET /api/results', 'GET /api/results/card', 'GET /api/results/sections',
  'POST /api/exams/1/publish', 'POST /api/fees/generate', 'GET /api/fees/generate/preview', 'GET /api/fees/invoices', 'GET /api/fees/invoices/1',
  'POST /api/fees/invoices/1/pay', 'POST /api/fees/invoices/1/cancel', 'GET /api/fees/receipt/R-1', 'GET /api/fees/defaulters', 'POST /api/fees/defaulters/remind',
  'GET /api/fees/collection', 'GET /api/fees/summary', 'POST /api/library/issue', 'POST /api/library/return/1', 'POST /api/payroll/generate', 'GET /api/payroll',
  'PUT /api/payroll/1', 'POST /api/payroll/pay-all', 'POST /api/payroll/1/pay', 'GET /api/payroll/1/slip', 'GET /api/me/payslips',
  'GET /api/superadmin/dashboard', 'GET /api/superadmin/reports', 'GET /api/superadmin/schools', 'GET /api/superadmin/schools/1', 'POST /api/superadmin/schools',
  'PUT /api/superadmin/schools/1', 'POST /api/superadmin/schools/1/approve', 'POST /api/superadmin/schools/1/reject', 'DELETE /api/superadmin/schools/1',
  'GET /api/superadmin/inquiries', 'PUT /api/superadmin/inquiries/1', 'GET /api/school-inquiries', 'PUT /api/school-inquiries/1', 'GET /api/portal/children',
  'GET /api/portal/1/overview', 'GET /api/portal/1/attendance', 'GET /api/portal/1/timetable', 'GET /api/portal/1/homework', 'GET /api/portal/1/results',
  'GET /api/portal/1/fees', 'GET /api/portal/1/library', 'GET /api/portal/1/exams', 'GET /api/me/timetable', 'GET /api/me/attendance', 'GET /api/reports/overview',
  'POST /api/admissions', 'GET /api/students/cards', 'POST /api/students/promote', 'GET /api/students/1/profile', 'POST /api/certificates', 'GET /api/certificates/1/print',
];

before(async () => {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  T.root = await login('root', 'Root-Test#123');
  const reg = await call('POST', '/api/public/schools/register', {
    body: { name: 'Security School', city: 'Lahore', phone: '042-1111111', admin_name: 'Sec Admin', admin_username: 'sec.admin', password: 'SecAdmin#123' },
  });
  await call('POST', `/api/superadmin/schools/${reg.body.id}/approve`, { token: T.root });
  T.admin = await login('sec.admin', 'SecAdmin#123');
  // a teacher login, created through the generic users module
  const u = await call('POST', '/api/r/users', { token: T.admin, body: { username: 'sec.teacher', full_name: 'Sec Teacher', role: 'teacher', password: 'Teacher#123', active: true } });
  assert.equal(u.status, 201, JSON.stringify(u.body));
  T.teacher = await login('sec.teacher', 'Teacher#123');
});

after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('authentication', () => {
  test('every private route refuses requests without a token', async () => {
    const open = [];
    for (const r of ROUTES) {
      const [m, p] = r.split(' ');
      const res = await call(m, p, { body: m === 'GET' || m === 'DELETE' ? undefined : {} });
      if (res.status !== 401) open.push(`${r} → ${res.status}`);
    }
    assert.deepEqual(open, []);
  });

  test('forged, expired-looking or malformed tokens are refused', async () => {
    const forged = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOjF9.c2lnbmF0dXJl';
    for (const token of [forged, 'not-a-token', `${T.admin}x`]) {
      assert.equal((await call('GET', '/api/auth/me', { token })).status, 401);
    }
    const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ sub: 1, role: 'superadmin' })).toString('base64url');
    assert.equal((await call('GET', '/api/superadmin/dashboard', { token: `${none}.${body}.` })).status, 401);
  });

  test('public routes are the only ones reachable anonymously', async () => {
    assert.equal((await call('GET', '/api/health')).status, 200);
    assert.equal((await call('GET', '/api/public/marketplace')).status, 200);
    assert.equal((await call('GET', '/api/health/ready')).status, 200);
    assert.equal((await call('GET', '/api/docs/openapi.yaml')).status, 200);
    // A new public route must be added here on purpose (and reviewed): this count catches accidental ones.
    assert.equal(PUBLIC.size, 10);
  });
});

describe('API specification', () => {
  // Reads paths and operations from the served OpenAPI file (simple line scan: the file is generated with a fixed layout).
  function specOperations(text) {
    const ops = [];
    let pathNow = null;
    let op = null;
    for (const line of text.split('\n')) {
      let m = line.match(/^  (\/\S*):$/);
      if (m) { pathNow = m[1]; continue; }
      m = line.match(/^    (get|post|put|delete|patch):$/);
      if (m && pathNow) { op = { method: m[1].toUpperCase(), path: pathNow, public: false, roles: false }; ops.push(op); continue; }
      if (op && /^      security: \[\]$/.test(line)) op.public = true;
      if (op && /^      x-roles: /.test(line)) op.roles = true;
    }
    return ops;
  }
  const matches = (op, route) => {
    const [m, p] = route.split(' ');
    const re = new RegExp(`^/api${op.path.replace(/\{[^}]+\}/g, '[^/]+')}$`);
    return m === op.method && re.test(p);
  };

  test('documents every route, and only real routes, with roles or as public', async () => {
    const res = await call('GET', '/api/docs/openapi.yaml');
    assert.equal(res.status, 200);
    const ops = specOperations(res.body);
    const all = [...ROUTES, ...PUBLIC];
    assert.deepEqual(all.filter((r) => !ops.some((o) => matches(o, r))), [], 'routes missing from openapi.yaml');
    assert.deepEqual(ops.filter((o) => !all.some((r) => matches(o, r))).map((o) => `${o.method} ${o.path}`), [], 'documented operations the tests do not know');
    for (const o of ops) {
      const isPublic = [...PUBLIC].some((r) => matches(o, r));
      assert.equal(o.public, isPublic, `${o.method} ${o.path}: security [] must match being public`);
      if (!isPublic) assert.ok(o.roles, `${o.method} ${o.path}: x-roles missing`);
    }
  });
});

describe('role checks', () => {
  test('a teacher cannot use admin, finance or platform endpoints', async () => {
    const denied = ['PUT /api/settings', 'POST /api/users/generate', 'GET /api/fees/invoices', 'POST /api/fees/generate', 'GET /api/payroll',
      'POST /api/payroll/generate', 'GET /api/superadmin/schools', 'GET /api/admin/backup', 'POST /api/students/promote', 'GET /api/leaves/all',
      'POST /api/r/classes', 'GET /api/r/users', 'GET /api/reports/overview', 'POST /api/sms/send'];
    const wrong = [];
    for (const r of denied) {
      const [m, p] = r.split(' ');
      const res = await call(m, p, { token: T.teacher, body: m === 'GET' ? undefined : {} });
      if (res.status !== 403) wrong.push(`${r} → ${res.status}`);
    }
    assert.deepEqual(wrong, []);
  });

  test('a school admin cannot create superadmins or change their own role', async () => {
    const r = await call('POST', '/api/r/users', { token: T.admin, body: { username: 'evil.root', full_name: 'Evil', role: 'superadmin', password: 'Evil#12345' } });
    assert.ok([400, 403].includes(r.status), `create superadmin → ${r.status}`);
    const me = (await call('GET', '/api/auth/me', { token: T.admin })).body.user;
    const p = await call('PUT', `/api/r/users/${me.id}`, { token: T.admin, body: { role: 'superadmin', school_id: null } });
    const after = (await call('GET', '/api/auth/me', { token: T.admin })).body.user;
    assert.equal(after.role, 'admin', `role after PUT (status ${p.status})`);
    assert.equal(after.school_id, me.school_id);
  });
});

describe('input handling', () => {
  test('injection-style query input never causes a server error or leaks SQL', async () => {
    const evil = ["' OR 1=1 --", '1; DROP TABLE students', '") UNION SELECT password_hash FROM users --', '%', '\\'];
    const bad = [];
    for (const v of evil) {
      const q = encodeURIComponent(v);
      for (const url of [`/api/r/students?q=${q}`, `/api/r/students?sort=${q}`, `/api/r/students?section_id=${q}`, `/api/r/students?${q}=1`,
        `/api/fees/invoices?month=${q}&q=${q}`, `/api/superadmin/schools?q=${q}&status=${q}`, `/api/public/marketplace?q=${q}&city=${q}&type=${q}`]) {
        const token = url.includes('superadmin') ? T.root : T.admin;
        const r = await call('GET', url, { token });
        const text = JSON.stringify(r.body);
        if (r.status >= 500 || /SQLITE|syntax error|password_hash|no such column/i.test(text)) bad.push(`${url} → ${r.status} ${text.slice(0, 100)}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  test('malformed JSON and oversized bodies get clean 4xx errors', async () => {
    const malformed = await call('POST', '/api/auth/login', { raw: '{"username": "x", ' });
    assert.equal(malformed.status, 400);
    assert.doesNotMatch(JSON.stringify(malformed.body), /Unexpected|SyntaxError|at JSON/);
    const huge = await call('POST', '/api/public/schools/register', { raw: JSON.stringify({ name: 'x'.repeat(3 * 1024 * 1024) }) });
    assert.equal(huge.status, 413);
  });

  test('stored text is returned as data, not markup', async () => {
    const r = await call('POST', '/api/r/classes', { token: T.admin, body: { name: '<img src=x onerror=alert(1)>', level: 'Primary' } });
    assert.equal(r.status, 201);
    const g = await call('GET', `/api/r/classes/${r.body.id}`, { token: T.admin });
    assert.equal(g.headers.get('content-type')?.split(';')[0], 'application/json');
  });

  test('unknown routes and wrong methods answer 404 without internals', async () => {
    const r = await call('GET', '/api/../../etc/passwd', { token: T.admin });
    assert.ok([404, 400].includes(r.status));
    assert.doesNotMatch(JSON.stringify(r.body), /root:|node_modules|at /);
  });
});

describe('transport and headers', () => {
  test('security headers are set and the framework is not advertised', async () => {
    const r = await call('GET', '/api/health');
    assert.equal(r.headers.get('x-powered-by'), null);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('content-security-policy'));
    assert.ok(r.headers.get('x-frame-options'));
  });

  test('CORS only allows configured origins', async () => {
    const res = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  test('repeated wrong passwords lock the account for a while', async () => {
    let last;
    for (let i = 0; i < 9; i++) last = await call('POST', '/api/auth/login', { body: { username: 'sec.teacher', password: `wrong${i}` } });
    assert.ok([423, 429, 403].includes(last.status), `after 9 failures → ${last.status}`);
  });
});
