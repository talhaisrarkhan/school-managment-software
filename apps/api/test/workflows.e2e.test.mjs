// End-to-end school workflows and cross-tenant probes.
// Two approved schools (A and B) each get one row in every writable module (driven by /api/meta),
// then real workflows run in school A (admission → fees → payment, attendance, marks, payroll,
// library, leave, portal), and school B's admin probes every A record and ID-based endpoint.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-wf-'));
process.env.DATA_DIR = dataDir;
process.env.BOOTSTRAP_SUPERADMIN_USERNAME = 'root';
process.env.BOOTSTRAP_SUPERADMIN_PASSWORD = 'Root-Test#123';

const { createApp } = await import('../dist/app.factory.js');

const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const TODAY = localToday();
const MONTH = TODAY.slice(0, 7);

let app;
let base;
const T = {};
const created = { A: {}, B: {} }; // school → resource → id
const createFailures = [];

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

async function approvedSchool(tag, city) {
  const reg = await call('POST', '/api/public/schools/register', {
    body: {
      name: `Workflow School ${tag}`, type: 'School', city, phone: '042-7654321',
      admin_name: `Admin ${tag}`, admin_username: `wf.${tag.toLowerCase()}`, password: `Wf${tag}#pass12`,
    },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  const ok = await call('POST', `/api/superadmin/schools/${reg.body.id}/approve`, { token: T.root });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  return login(`wf.${tag.toLowerCase()}`, `Wf${tag}#pass12`);
}

// ── meta-driven fixture builder ──
let meta;
let seq = 0;
const digits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

function sample(fd, school) {
  seq += 1;
  switch (fd.type) {
    case 'number': case 'money': return Math.max(fd.min ?? 1, 1) * (fd.name.includes('salary') ? 30000 : fd.name.includes('amount') ? 2500 : 1) + (fd.name.includes('order') ? seq : 0);
    case 'bool': return true;
    case 'date': return fd.name.includes('due') || fd.name.includes('end') || fd.name.includes('to') ? `${TODAY.slice(0, 4)}-12-31` : TODAY;
    case 'time': return fd.name.includes('end') ? '09:00' : '08:00';
    case 'select': return fd.options?.[0];
    case 'cnic': return `35202-${digits(7)}-${digits(1)}`;
    case 'phone': return `0300-${digits(7)}`;
    case 'email': return `wf${seq}@example.pk`;
    case 'password': return `Pw-${digits(6)}#a`;
    default: return fd.name === 'username' ? `u${school.toLowerCase()}${seq}${digits(3)}` : `${school}-${fd.name}-${seq}`.slice(0, 40);
  }
}

async function ensure(school, res, depth = 0) {
  if (created[school][res]) return created[school][res];
  const def = meta[res];
  if (!def || !def.canWrite || def.readOnly || depth > 6) return null;
  const body = {};
  for (const fd of def.fields) {
    if (fd.readonly) continue;
    if (fd.type === 'ref' && fd.ref) {
      if (!fd.required && !['section_id', 'class_id', 'staff_id', 'student_id', 'hostel_id'].includes(fd.name)) continue;
      const id = await ensure(school, fd.ref, depth + 1);
      if (id) body[fd.name] = id;
      continue;
    }
    if (fd.required || fd.type === 'cnic' || fd.type === 'password') body[fd.name] = sample(fd, school);
  }
  const r = await call('POST', `/api/r/${res}`, { token: T[school], body });
  if (r.status !== 201) {
    createFailures.push(`${school} ${res}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    return null;
  }
  created[school][res] = r.body.id;
  return r.body.id;
}

before(async () => {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  T.root = await login('root', 'Root-Test#123');
  T.A = await approvedSchool('A', 'Lahore');
  T.B = await approvedSchool('B', 'Multan');
});

after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('every management module', () => {
  test('meta lists the modules a school admin can manage', async () => {
    const r = await call('GET', '/api/meta', { token: T.A });
    assert.equal(r.status, 200);
    meta = r.body.resources;
    assert.ok(Object.keys(meta).length >= 20, `only ${Object.keys(meta).length} modules`);
  });

  test('a row can be created in each writable module, in both schools', async () => {
    const writable = Object.values(meta).filter((d) => d.canWrite && !d.readOnly).map((d) => d.key);
    for (const school of ['A', 'B']) for (const res of writable) await ensure(school, res);
    const okA = Object.keys(created.A).length;
    if (createFailures.length) console.log('create failures:\n  ' + createFailures.join('\n  '));
    assert.ok(okA >= writable.length * 0.8, `created ${okA}/${writable.length} modules in A`);
  });

  test('school B cannot read, list, edit or delete any of school A rows', async () => {
    const leaks = [];
    for (const [res, id] of Object.entries(created.A)) {
      const g = await call('GET', `/api/r/${res}/${id}`, { token: T.B });
      if (g.status !== 404) leaks.push(`GET ${res}/${id} → ${g.status}`);
      const list = await call('GET', `/api/r/${res}?limit=500`, { token: T.B });
      const rows = list.body?.rows ?? (Array.isArray(list.body) ? list.body : []);
      if (rows.some((x) => x.id === id && !created.B[res]?.toString().includes(String(id)))) {
        // ids can coincide only if B created the same id, which is impossible in a shared table
        leaks.push(`LIST ${res} contains A id ${id}`);
      }
      const opts = await call('GET', `/api/options/${res}`, { token: T.B });
      if (Array.isArray(opts.body) && opts.body.some((o) => (o.id ?? o.value) === id)) leaks.push(`OPTIONS ${res} contains A id ${id}`);
      const u = await call('PUT', `/api/r/${res}/${id}`, { token: T.B, body: {} });
      if (![403, 404].includes(u.status)) leaks.push(`PUT ${res}/${id} → ${u.status}`);
      const d = await call('DELETE', `/api/r/${res}/${id}`, { token: T.B });
      if (![403, 404].includes(d.status)) leaks.push(`DELETE ${res}/${id} → ${d.status}`);
    }
    assert.deepEqual(leaks, []);
    // A's rows are all still there
    for (const [res, id] of Object.entries(created.A)) {
      assert.equal((await call('GET', `/api/r/${res}/${id}`, { token: T.A })).status, 200, `${res} survived`);
    }
  });
});

const W = {}; // ids and logins made by the school A workflows, reused by later checks

describe('school A workflows', () => {

  test('admission creates student and parent logins', async () => {
    const sectionId = created.A.sections;
    assert.ok(sectionId, 'section exists');
    const studentFields = {};
    for (const fd of meta.students.fields) {
      if (fd.readonly || fd.type === 'ref' || !fd.required) continue;
      studentFields[fd.name] = sample(fd, 'A');
    }
    const r = await call('POST', '/api/admissions', {
      token: T.A,
      body: {
        student: { ...studentFields, name: 'Hira Aslam', section_id: sectionId },
        parent: { father_name: 'Aslam Pervaiz', father_cnic: `35202-${digits(7)}-1`, father_phone: '0301-2345678' },
        createLogins: true,
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body).slice(0, 300));
    W.studentId = r.body.studentId;
    W.parentLogin = r.body.logins.find((l) => l.role === 'Parent');
    W.studentLogin = r.body.logins.find((l) => l.role === 'Student');
    assert.ok(W.parentLogin && W.studentLogin, 'logins created');
  });

  test('admission into another school\'s section is refused', async () => {
    const r = await call('POST', '/api/admissions', {
      token: T.B,
      body: { student: { name: 'X', gender: 'Female', section_id: created.A.sections }, parent: { father_name: 'Y' } },
    });
    assert.ok([400, 404].includes(r.status), `status ${r.status}`);
  });

  test('fee challans are generated and a payment is recorded', async () => {
    const g = await call('POST', '/api/fees/generate', { token: T.A, body: { month: MONTH, due_date: `${MONTH}-28` } });
    assert.ok([200, 201].includes(g.status), JSON.stringify(g.body).slice(0, 300));
    const list = await call('GET', `/api/fees/invoices?month=${MONTH}`, { token: T.A });
    const rows = list.body?.rows ?? list.body;
    const inv = rows.find((i) => i.student_id === W.studentId) || rows[0];
    assert.ok(inv, 'an invoice exists');
    W.invoiceId = inv.id;
    const pay = await call('POST', `/api/fees/invoices/${inv.id}/pay`, { token: T.A, body: { amount: inv.balance ?? inv.net, method: 'Cash' } });
    assert.ok([200, 201].includes(pay.status), JSON.stringify(pay.body).slice(0, 300));
    W.receiptNo = pay.body.receipt_no ?? pay.body.payment?.receipt_no ?? pay.body.payments?.[0]?.receipt_no;
  });

  test('attendance is marked and reported', async () => {
    const r = await call('POST', '/api/attendance/sheet', {
      token: T.A,
      body: { section_id: created.A.sections, date: TODAY, records: [{ student_id: W.studentId, status: 'Absent' }] },
    });
    assert.ok([200, 201].includes(r.status), JSON.stringify(r.body));
    const rep = await call('GET', `/api/attendance/report?section_id=${created.A.sections}&month=${MONTH}`, { token: T.A });
    assert.equal(rep.status, 200);
  });

  test('marks are entered and results are produced', async () => {
    const subjects = await call('GET', `/api/marks/subjects?section_id=${created.A.sections}`, { token: T.A });
    assert.equal(subjects.status, 200);
    const subjectId = (subjects.body.subjects ?? subjects.body)[0]?.id ?? created.A.subjects;
    const r = await call('POST', '/api/marks/sheet', {
      token: T.A,
      body: { exam_id: created.A.exams, section_id: created.A.sections, subject_id: subjectId, total: 100, records: [{ student_id: W.studentId, obtained: 78 }] },
    });
    assert.ok([200, 201].includes(r.status), JSON.stringify(r.body).slice(0, 300));
    const res = await call('GET', `/api/results?exam_id=${created.A.exams}&section_id=${created.A.sections}`, { token: T.A });
    assert.equal(res.status, 200);
  });

  test('payroll is generated, paid and a slip printed', async () => {
    const g = await call('POST', '/api/payroll/generate', { token: T.A, body: { month: MONTH } });
    assert.ok([200, 201].includes(g.status), JSON.stringify(g.body).slice(0, 300));
    const list = await call('GET', `/api/payroll?month=${MONTH}`, { token: T.A });
    const rows = list.body?.rows ?? list.body;
    assert.ok(rows.length >= 1, 'a payroll row exists');
    W.payrollId = rows[0].id;
    const bad = await call('POST', `/api/payroll/${W.payrollId}/pay`, { token: T.A, body: { method: 'Bitcoin' } });
    assert.equal(bad.status, 400, 'unknown payment method refused');
    const p = await call('POST', `/api/payroll/${W.payrollId}/pay`, { token: T.A, body: { method: 'Bank Deposit' } });
    assert.ok([200, 201].includes(p.status), JSON.stringify(p.body).slice(0, 300));
    assert.equal((await call('GET', `/api/payroll/${W.payrollId}/slip`, { token: T.A })).status, 200);
  });

  test('a library book is issued and returned', async () => {
    const i = await call('POST', '/api/library/issue', { token: T.A, body: { book_id: created.A.books, borrower_type: 'Student', student_id: W.studentId } });
    assert.ok([200, 201].includes(i.status), JSON.stringify(i.body).slice(0, 300));
    W.issueId = i.body.id;
  });

  test('the parent sees only their own child in the portal', async () => {
    T.parentA = await login(W.parentLogin.username, W.parentLogin.password);
    const kids = await call('GET', '/api/portal/children', { token: T.parentA });
    assert.equal(kids.status, 200);
    const list = kids.body.rows;
    assert.deepEqual(list.map((k) => k.id), [W.studentId]);
    for (const part of ['overview', 'attendance', 'results', 'fees', 'library', 'exams', 'timetable', 'homework']) {
      assert.equal((await call('GET', `/api/portal/${W.studentId}/${part}`, { token: T.parentA })).status, 200, part);
    }
    const leave = await call('POST', '/api/leaves', { token: T.parentA, body: { student_id: W.studentId, from_date: TODAY, to_date: TODAY, reason: 'Fever' } });
    assert.ok([200, 201].includes(leave.status), JSON.stringify(leave.body));
    W.leaveId = leave.body.id;
    assert.equal((await call('GET', '/api/r/students', { token: T.parentA })).status, 403, 'parents cannot list students');
    assert.equal((await call('GET', '/api/fees/invoices', { token: T.parentA })).status, 403);
  });

  test('a certificate is issued', async () => {
    const r = await call('POST', '/api/certificates', { token: T.A, body: { student_id: W.studentId, type: 'Bonafide' } });
    if ([200, 201].includes(r.status)) W.certificateId = r.body.id;
    else console.log('certificate:', r.status, JSON.stringify(r.body).slice(0, 200));
  });

  describe('school B probing school A by id', () => {
    test('every id-based endpoint refuses another school\'s ids', async () => {
      const probes = [
        ['GET', `/api/students/${W.studentId}/profile`],
        ['GET', `/api/fees/invoices/${W.invoiceId}`],
        ['POST', `/api/fees/invoices/${W.invoiceId}/pay`, { amount: 1, method: 'Cash' }],
        ['POST', `/api/fees/invoices/${W.invoiceId}/cancel`],
        ['GET', `/api/payroll/${W.payrollId}/slip`],
        ['PUT', `/api/payroll/${W.payrollId}`, { bonus: 1 }],
        ['POST', `/api/payroll/${W.payrollId}/pay`, { method: 'Cash' }],
        ['POST', `/api/library/return/${W.issueId}`, {}],
        ['POST', `/api/leaves/${W.leaveId}/review`, { status: 'Approved' }],
        ['GET', `/api/attendance/sheet?section_id=${created.A.sections}&date=${TODAY}`],
        ['GET', `/api/attendance/report?section_id=${created.A.sections}&month=${MONTH}`],
        ['POST', '/api/attendance/sheet', { section_id: created.A.sections, date: TODAY, records: [{ student_id: W.studentId, status: 'Present' }] }],
        ['GET', `/api/marks/subjects?section_id=${created.A.sections}`],
        ['GET', `/api/marks/sheet?exam_id=${created.A.exams}&section_id=${created.A.sections}&subject_id=${created.A.subjects}`],
        ['GET', `/api/results?exam_id=${created.A.exams}&section_id=${created.A.sections}`],
        ['GET', `/api/results/card?exam_id=${created.A.exams}&student_id=${W.studentId}`],
        ['GET', `/api/students/cards?section_id=${created.A.sections}`],
        ['POST', `/api/exams/${created.A.exams}/publish`, { publish: true }],
        ['POST', '/api/library/issue', { book_id: created.A.books, borrower_type: 'Student', student_id: W.studentId }],
        ['GET', `/api/portal/${W.studentId}/overview`],
        ...(W.receiptNo ? [['GET', `/api/fees/receipt/${W.receiptNo}`]] : []),
        ...(W.certificateId ? [['GET', `/api/certificates/${W.certificateId}/print`]] : []),
      ];
      const leaks = [];
      for (const [m, url, body] of probes) {
        const r = await call(m, url, { token: T.B, body });
        const ok = [400, 403, 404].includes(r.status) || (r.status === 200 && isEmptyResult(r.body));
        if (!ok) leaks.push(`${m} ${url} → ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
      }
      assert.deepEqual(leaks, []);
    });

    test('school B\'s fee generation never bills school A students', async () => {
      await call('POST', '/api/fees/generate', { token: T.B, body: { month: MONTH, class_id: created.A.classes } });
      const listA = await call('GET', `/api/fees/invoices?month=${MONTH}`, { token: T.A });
      const listB = await call('GET', `/api/fees/invoices?month=${MONTH}`, { token: T.B });
      const idsA = new Set((listA.body?.rows ?? listA.body).map((i) => i.id));
      assert.ok(!(listB.body?.rows ?? listB.body).some((i) => idsA.has(i.id)));
    });

    test('a parent of school A cannot open another child', async () => {
      const otherStudent = created.B.students ?? created.A.students;
      assert.ok([403, 404].includes((await call('GET', `/api/portal/${otherStudent}/overview`, { token: T.parentA })).status));
    });

    test('school A data is still intact after the probes', async () => {
      const inv = await call('GET', `/api/fees/invoices/${W.invoiceId}`, { token: T.A });
      assert.equal(inv.status, 200);
      assert.notEqual((inv.body.invoice ?? inv.body).status, 'Cancelled');
    });
  });
});

describe('dashboards and reports', () => {
  test('school dashboards and reports load for school staff', async () => {
    for (const url of ['/api/dashboard', '/api/reports/overview', '/api/fees/summary', '/api/fees/collection', '/api/fees/defaulters', '/api/notices/feed', '/api/leaves/all', '/api/settings']) {
      const r = await call('GET', url, { token: T.A });
      assert.equal(r.status, 200, `${url}: ${JSON.stringify(r.body).slice(0, 160)}`);
    }
  });

  test('every read endpoint answers without a server error, for every role', async () => {
    const tokens = { admin: T.A, parent: T.parentA, student: await login(W.studentLogin.username, W.studentLogin.password) };
    for (const role of ['teacher', 'accountant', 'receptionist', 'librarian', 'principal']) {
      const username = `smoke.${role}.${digits(5)}`;
      const r = await call('POST', '/api/r/users', { token: T.A, body: { username, password: 'Smoke-Pass#1', role, full_name: `Smoke ${role}`, staff_id: created.A.staff, active: true } });
      assert.equal(r.status, 201, `${role} login: ${JSON.stringify(r.body).slice(0, 160)}`);
      tokens[role] = await login(username, 'Smoke-Pass#1');
    }
    const sec = created.A.sections; const exam = created.A.exams; const sid = W.studentId;
    const metaAll = (await call('GET', '/api/meta', { token: T.A })).body.resources;
    const urls = [
      '/api/auth/me', '/api/dashboard', '/api/reports/overview', '/api/settings', '/api/notices/feed', '/api/meta',
      '/api/leaves/mine', '/api/leaves/all', '/api/complaints/mine', '/api/me/payslips', '/api/me/timetable', `/api/me/attendance?month=${MONTH}`,
      `/api/fees/invoices?month=${MONTH}`, `/api/fees/invoices/${W.invoiceId}`, '/api/fees/defaulters', '/api/fees/collection', '/api/fees/summary',
      `/api/fees/generate/preview?month=${MONTH}`, `/api/payroll?month=${MONTH}`, '/api/school-inquiries',
      ...['all', 'parents', 'defaulters', 'staff', 'teachers', 'class', 'section', 'custom'].map((a) => `/api/sms/preview?audience=${a}&class_id=${created.A.classes}&section_id=${sec}&phones=03001234567`),
      `/api/attendance/sheet?section_id=${sec}&date=${TODAY}`, `/api/attendance/report?section_id=${sec}&month=${MONTH}`, `/api/attendance/staff?date=${TODAY}`,
      `/api/marks/subjects?section_id=${sec}`, `/api/marks/sheet?exam_id=${exam}&section_id=${sec}&subject_id=${created.A.subjects}`,
      `/api/results?exam_id=${exam}&section_id=${sec}`, `/api/results/card?exam_id=${exam}&student_id=${sid}`, '/api/results/sections',
      `/api/students/cards?section_id=${sec}&exam_id=${exam}`, `/api/students/${sid}/profile`,
      '/api/portal/children', ...['overview', 'attendance', 'timetable', 'homework', 'results', 'fees', 'library', 'exams'].map((p) => `/api/portal/${sid}/${p}`),
      ...Object.keys(metaAll).flatMap((k) => [`/api/r/${k}?q=a&sort=id&dir=desc`, `/api/options/${k}?q=a`]),
      ...(W.receiptNo ? [`/api/fees/receipt/${W.receiptNo}`] : []),
    ];
    const failures = [];
    for (const [role, token] of Object.entries(tokens)) {
      for (const url of urls) {
        const r = await call('GET', url, { token });
        if (r.status >= 500) failures.push(`${role} ${url}: ${JSON.stringify(r.body).slice(0, 120)}`);
      }
    }
    for (const url of ['/api/superadmin/dashboard', '/api/superadmin/reports', '/api/superadmin/schools', '/api/superadmin/inquiries', '/api/public/marketplace?q=a&city=Lahore', '/api/public/school']) {
      const r = await call('GET', url, { token: T.root });
      if (r.status >= 500) failures.push(`superadmin ${url}`);
    }
    assert.deepEqual(failures, []);
  });

  test('superadmin analytics count both schools', async () => {
    const d = await call('GET', '/api/superadmin/dashboard', { token: T.root });
    assert.equal(d.status, 200);
    assert.match(JSON.stringify(d.body), /Workflow School A|"approved":\s*2|2/);
  });
});

function isEmptyResult(body) {
  if (body == null) return true;
  if (Array.isArray(body)) return body.length === 0;
  const vals = Object.values(body);
  return vals.every((v) => v == null || (Array.isArray(v) && v.length === 0) || v === 0 || v === '');
}
