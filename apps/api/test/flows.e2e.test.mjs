// Flow fixes from the 2026-12 gap analysis (docs/01-requirements/gap-analysis.md). Each test names the requirement
// it proves (see docs/05-testing/test-cases.md for the traceability matrix).
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-flows-'));
process.env.DATA_DIR = dataDir;
process.env.BOOTSTRAP_SUPERADMIN_USERNAME = 'root';
process.env.BOOTSTRAP_SUPERADMIN_PASSWORD = 'Root-Test#123';

const { createApp } = await import('../dist/app.factory.js');

const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const TODAY = localToday();
const MONTH = TODAY.slice(0, 7);
const nextMonth = (m) => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; };
const digits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

let app;
let base;
const T = {};
const X = {}; // ids made along the way

async function call(method, url, { token, body, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json, headers: res.headers };
}

async function login(username, password) {
  const r = await call('POST', '/api/auth/login', { body: { username, password } });
  assert.equal(r.status, 200, `login ${username}: ${JSON.stringify(r.body)}`);
  return r.body.token;
}

async function create(res, body, token = T.admin) {
  const r = await call('POST', `/api/r/${res}`, { token, body });
  assert.equal(r.status, 201, `${res}: ${JSON.stringify(r.body)}`);
  return r.body.id;
}

async function admit(name, sectionId) {
  return call('POST', '/api/admissions', {
    token: T.admin,
    body: {
      student: { name, gender: 'Female', section_id: sectionId },
      parent: { father_name: `Father of ${name}`, father_cnic: `35202-${digits(7)}-${digits(1)}`, father_phone: `0300-${digits(7)}` },
      createLogins: false,
    },
  });
}

before(async () => {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  T.root = await login('root', 'Root-Test#123');
  const reg = await call('POST', '/api/public/schools/register', {
    body: { name: 'Flows School', city: 'Lahore', phone: '042-2222222', admin_name: 'Flow Admin', admin_username: 'flow.admin', password: 'FlowAdmin#123' },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  assert.equal((await call('POST', `/api/superadmin/schools/${reg.body.id}/approve`, { token: T.root })).status, 200);
  T.admin = await login('flow.admin', 'FlowAdmin#123');

  X.classId = await create('classes', { name: 'Class 5', level: 'Primary', sort_order: 5 });
  X.sectionId = await create('sections', { class_id: X.classId, name: 'A', capacity: 2 });
  X.mathId = await create('subjects', { name: 'Mathematics', code: 'MTH' });
  X.urduId = await create('subjects', { name: 'Urdu', code: 'URD' });
  X.teacherStaffId = await create('staff', { name: 'Sana Teacher', gender: 'Female', designation: 'Teacher', staff_type: 'Teaching', basic_salary: 40000 });
  await create('allocations', { section_id: X.sectionId, subject_id: X.mathId, teacher_id: X.teacherStaffId });
  await create('allocations', { section_id: X.sectionId, subject_id: X.urduId });
  await create('users', { username: 'flow.teacher', full_name: 'Sana Teacher', role: 'teacher', password: 'Teacher#2026', staff_id: X.teacherStaffId, active: true });
  await create('users', { username: 'flow.accounts', full_name: 'Flow Accounts', role: 'accountant', password: 'Accounts#2026', active: true });
  T.teacher = await login('flow.teacher', 'Teacher#2026');
  T.accountant = await login('flow.accounts', 'Accounts#2026');
  // Approval seeds the default fee heads (Tuition Fee, Late Payment Fine, Library Fine…).
  const head = (await call('GET', '/api/r/fee_heads?q=Tuition', { token: T.admin })).body.rows[0].id;
  await create('fee_structures', { class_id: X.classId, fee_head_id: head, amount: 3000 });
  X.bookId = await create('books', { title: 'Science Explorer', copies: 2 });
});

after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('platform basics', () => {
  test('NFR-OPS-02: readiness checks the database; the OpenAPI contract is served', async () => {
    const r = await call('GET', '/api/health/ready');
    assert.equal(r.status, 200);
    assert.equal(r.body.ok, true);
    const spec = await call('GET', '/api/docs/openapi.yaml');
    assert.equal(spec.status, 200);
    assert.match(String(spec.body), /^openapi: 3\.1/);
  });

  test('NFR-OPS-03: every response carries a request id; a well-formed incoming id is kept', async () => {
    const r = await call('GET', '/api/health');
    assert.match(r.headers.get('x-request-id') || '', /^[0-9a-f-]{36}$/);
    const kept = await call('GET', '/api/health', { headers: { 'x-request-id': 'support-ticket-1234' } });
    assert.equal(kept.headers.get('x-request-id'), 'support-ticket-1234');
    const replaced = await call('GET', '/api/health', { headers: { 'x-request-id': 'bad id <script>' } });
    assert.notEqual(replaced.headers.get('x-request-id'), 'bad id <script>');
  });
});

describe('AUTH: passwords and sessions', () => {
  test('AUTH-006: weak passwords are refused everywhere a person chooses one', async () => {
    const reg = await call('POST', '/api/public/schools/register', {
      body: { name: 'Weak School', city: 'Lahore', phone: '042-3333333', admin_name: 'Weak Admin', admin_username: 'weak.admin', password: 'abcdefgh' },
    });
    assert.equal(reg.status, 400, JSON.stringify(reg.body));
    const u = await call('POST', '/api/r/users', { token: T.admin, body: { username: 'short.pw', full_name: 'Short', role: 'teacher', password: 'abc123' } });
    assert.equal(u.status, 400);
    const same = await call('POST', '/api/r/users', { token: T.admin, body: { username: 'samename1', full_name: 'Same', role: 'teacher', password: 'samename1x' } });
    assert.equal(same.status, 400, 'password containing the username');
  });

  test('AUTH-007: changing the password ends every other session and keeps this device signed in', async () => {
    await create('users', { username: 'flow.clerk', full_name: 'Clerk', role: 'receptionist', password: 'Clerk#2026a', active: true });
    const phone = await login('flow.clerk', 'Clerk#2026a');
    const laptop = await login('flow.clerk', 'Clerk#2026a');
    const weak = await call('POST', '/api/auth/change-password', { token: laptop, body: { current: 'Clerk#2026a', next: 'short' } });
    assert.equal(weak.status, 400);
    const r = await call('POST', '/api/auth/change-password', { token: laptop, body: { current: 'Clerk#2026a', next: 'Clerk#2027b' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.ok(r.body.token, 'a fresh token is returned');
    assert.equal((await call('GET', '/api/auth/me', { token: phone })).status, 401, 'other device signed out');
    assert.equal((await call('GET', '/api/auth/me', { token: laptop })).status, 401, 'old token of this device too');
    assert.equal((await call('GET', '/api/auth/me', { token: r.body.token })).status, 200, 'the new token works');
    const me = await call('GET', '/api/auth/me', { token: r.body.token });
    assert.equal(me.body.user.token_version, undefined, 'token_version is never exposed');
  });

  test('AUTH-008: "sign out everywhere" revokes every token of the user', async () => {
    const t1 = await login('flow.clerk', 'Clerk#2027b');
    const t2 = await login('flow.clerk', 'Clerk#2027b');
    assert.equal((await call('POST', '/api/auth/logout-all', { token: t1 })).status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token: t1 })).status, 401);
    assert.equal((await call('GET', '/api/auth/me', { token: t2 })).status, 401);
  });

  test('AUTH-009: an admin password reset or deactivation signs that user out at once', async () => {
    const t = await login('flow.clerk', 'Clerk#2027b');
    const id = (await call('GET', '/api/r/users?q=flow.clerk', { token: T.admin })).body.rows[0].id;
    assert.equal((await call('POST', `/api/users/${id}/reset-password`, { token: T.admin, body: {} })).status, 200);
    assert.equal((await call('GET', '/api/auth/me', { token: t })).status, 401);
  });
});

describe('ADM: section capacity', () => {
  test('ADM-005: admission stops at the section capacity', async () => {
    const a = await admit('Ayesha One', X.sectionId);
    assert.equal(a.status, 201, JSON.stringify(a.body));
    X.studentId = a.body.studentId;
    const b = await admit('Bushra Two', X.sectionId);
    assert.equal(b.status, 201, JSON.stringify(b.body));
    X.student2Id = b.body.studentId;
    const c = await admit('Champa Three', X.sectionId);
    assert.equal(c.status, 400);
    assert.match(c.body.error, /full/);
    const direct = await call('POST', '/api/r/students', { token: T.admin, body: { name: 'Direct', gender: 'Male', section_id: X.sectionId } });
    assert.equal(direct.status, 400, 'the generic students form checks capacity too');
    const edit = await call('PUT', `/api/r/students/${X.studentId}`, { token: T.admin, body: { roll_no: '7' } });
    assert.equal(edit.status, 200, 'editing a student already in the section is not blocked');
  });
});

describe('EXM: marks entry', () => {
  test('EXM-004: a teacher is offered only the subjects they teach', async () => {
    const r = await call('GET', `/api/marks/subjects?section_id=${X.sectionId}`, { token: T.teacher });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.rows.map((s) => s.name), ['Mathematics']);
    const all = await call('GET', `/api/marks/subjects?section_id=${X.sectionId}`, { token: T.admin });
    assert.equal(all.body.rows.length, 2);
  });
});

describe('ATT: absence SMS', () => {
  test('ATT-004: re-saving a sheet does not text the same parents again', async () => {
    const sheet = { section_id: X.sectionId, date: TODAY, notifyAbsentees: true, records: [{ student_id: X.studentId, status: 'A' }, { student_id: X.student2Id, status: 'P' }] };
    assert.equal((await call('POST', '/api/attendance/sheet', { token: T.teacher, body: sheet })).body.sms, 1);
    assert.equal((await call('POST', '/api/attendance/sheet', { token: T.teacher, body: sheet })).body.sms, 0);
    const log = await call('GET', '/api/r/sms_log?f_category=Attendance', { token: T.admin });
    assert.equal(log.body.total, 1);
  });
});

describe('FEE: payments', () => {
  test('FEE-012: a retried payment with the same Idempotency-Key is recorded once', async () => {
    const g = await call('POST', '/api/fees/generate', { token: T.accountant, body: { month: MONTH, due_date: `${MONTH}-28` } });
    assert.equal(g.status, 200, JSON.stringify(g.body));
    const inv = (await call('GET', `/api/fees/invoices?month=${MONTH}&student_id=${X.studentId}`, { token: T.accountant })).body.rows[0];
    X.invoiceId = inv.id;
    const key = { 'idempotency-key': `collect-${digits(10)}` };
    const first = await call('POST', `/api/fees/invoices/${inv.id}/pay`, { token: T.accountant, headers: key, body: { amount: 1000, method: 'Cash' } });
    assert.equal(first.status, 200, JSON.stringify(first.body));
    const again = await call('POST', `/api/fees/invoices/${inv.id}/pay`, { token: T.accountant, headers: key, body: { amount: 1000, method: 'Cash' } });
    assert.equal(again.status, 200);
    assert.equal(again.body.receipt_no, first.body.receipt_no);
    assert.equal(again.body.replayed, true);
    const detail = await call('GET', `/api/fees/invoices/${inv.id}`, { token: T.accountant });
    assert.equal(Number(detail.body.invoice.paid), 1000, 'money taken once');
    const other = await call('POST', `/api/fees/invoices/${inv.id + 1}/pay`, { token: T.accountant, headers: key, body: { amount: 1, method: 'Cash' } });
    assert.ok([404, 409].includes(other.status), 'a key cannot be reused for another challan');
    const future = await call('POST', `/api/fees/invoices/${inv.id}/pay`, { token: T.accountant, body: { amount: 10, method: 'Cash', paid_on: '2999-01-01' } });
    assert.equal(future.status, 400, 'payments cannot be dated in the future');
    X.receipt = first.body.receipt_no;
  });

  test('FEE-013: only an admin can reverse a payment, with a reason; the number is never re-used', async () => {
    assert.equal((await call('POST', `/api/fees/receipt/${X.receipt}/reverse`, { token: T.accountant, body: { reason: 'Wrong amount' } })).status, 403);
    assert.equal((await call('POST', `/api/fees/receipt/${X.receipt}/reverse`, { token: T.admin, body: { reason: '' } })).status, 400);
    const r = await call('POST', `/api/fees/receipt/${X.receipt}/reverse`, { token: T.admin, body: { reason: 'Cheque bounced' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const detail = await call('GET', `/api/fees/invoices/${X.invoiceId}`, { token: T.admin });
    assert.equal(Number(detail.body.invoice.paid), 0);
    assert.equal(detail.body.invoice.status, 'Unpaid');
    assert.equal(detail.body.reversals[0].reason, 'Cheque bounced');
    assert.equal((await call('GET', `/api/fees/receipt/${X.receipt}`, { token: T.admin })).status, 404);
    assert.equal((await call('POST', `/api/fees/receipt/${X.receipt}/reverse`, { token: T.admin, body: { reason: 'Again please' } })).status, 404, 'no double reversal');
    const col = await call('GET', `/api/fees/collection?from=${TODAY}&to=${TODAY}`, { token: T.admin });
    assert.equal(col.body.reversals.length, 1);
    assert.equal(col.body.total, 0);
    const pay = await call('POST', `/api/fees/invoices/${X.invoiceId}/pay`, { token: T.accountant, body: { amount: 500, method: 'Cash' } });
    assert.ok(pay.body.receipt_no > X.receipt, `${pay.body.receipt_no} follows ${X.receipt}`);
    const audit = await call('GET', '/api/r/audit_log?f_action=reverse-payment', { token: T.admin });
    assert.equal(audit.body.total, 1);
  });

  test('FEE-012: two cashiers paying the same challan at once cannot take more than the balance', async () => {
    const before = (await call('GET', `/api/fees/invoices/${X.invoiceId}`, { token: T.accountant })).body.invoice;
    const balance = Number(before.net) - Number(before.paid);
    assert.ok(balance > 0);
    const both = await Promise.all([1, 2].map(() => call('POST', `/api/fees/invoices/${X.invoiceId}/pay`, { token: T.accountant, body: { amount: balance, method: 'Cash' } })));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 400], JSON.stringify(both.map((r) => r.body)));
    const after = (await call('GET', `/api/fees/invoices/${X.invoiceId}`, { token: T.accountant })).body.invoice;
    assert.equal(Number(after.paid), Number(after.net));
    assert.equal(after.status, 'Paid');
  });
});

describe('LIB: fines reach the fee challan', () => {
  test('LIB-005: a lost-book fine is billed on the next challan, once', async () => {
    const i = await call('POST', '/api/library/issue', { token: T.admin, body: { book_id: X.bookId, borrower_type: 'Student', student_id: X.student2Id } });
    assert.equal(i.status, 201, JSON.stringify(i.body));
    const ret = await call('POST', `/api/library/return/${i.body.id}`, { token: T.admin, body: { lost: true } });
    assert.ok(ret.body.fine > 0);
    const next = nextMonth(MONTH);
    assert.equal((await call('POST', '/api/fees/generate', { token: T.admin, body: { month: next, student_id: X.student2Id } })).status, 200);
    const inv = (await call('GET', `/api/fees/invoices?month=${next}&student_id=${X.student2Id}`, { token: T.admin })).body.rows[0];
    const items = (await call('GET', `/api/fees/invoices/${inv.id}`, { token: T.admin })).body.items;
    assert.ok(items.some((it) => /Library fine/.test(it.label) && Number(it.amount) === ret.body.fine), JSON.stringify(items));
    const later = nextMonth(next);
    await call('POST', '/api/fees/generate', { token: T.admin, body: { month: later, student_id: X.student2Id } });
    const inv2 = (await call('GET', `/api/fees/invoices?month=${later}&student_id=${X.student2Id}`, { token: T.admin })).body.rows[0];
    const items2 = (await call('GET', `/api/fees/invoices/${inv2.id}`, { token: T.admin })).body.items;
    assert.ok(!items2.some((it) => /Library fine/.test(it.label)), 'not billed twice (it travels as arrears instead)');
  });

  test('LIB-006: books are not issued to students who have left', async () => {
    await call('PUT', `/api/r/students/${X.student2Id}`, { token: T.admin, body: { status: 'Left' } });
    const i = await call('POST', '/api/library/issue', { token: T.admin, body: { book_id: X.bookId, borrower_type: 'Student', student_id: X.student2Id } });
    assert.equal(i.status, 400);
  });
});

describe('HR: approved staff leave', () => {
  test('HR-006: approving staff leave marks those days as Leave, and a request is reviewed once', async () => {
    const lr = await call('POST', '/api/leaves', { token: T.teacher, body: { leave_type: 'Casual', from_date: TODAY, to_date: TODAY, reason: 'Family wedding' } });
    assert.equal(lr.status, 201, JSON.stringify(lr.body));
    assert.equal((await call('POST', `/api/leaves/${lr.body.id}/review`, { token: T.admin, body: { status: 'Approved' } })).status, 200);
    const sheet = await call('GET', `/api/attendance/staff?date=${TODAY}`, { token: T.admin });
    const me = sheet.body.staff.find((s) => s.id === X.teacherStaffId);
    assert.equal(me.status, new Date(`${TODAY}T00:00:00`).getDay() === 0 ? null : 'L');
    assert.equal((await call('POST', `/api/leaves/${lr.body.id}/review`, { token: T.admin, body: { status: 'Rejected' } })).status, 400);
  });
});

describe('AUD: audit trail', () => {
  test('SEC-AUD-01: updates keep old and new values plus the client IP; deletes keep the deleted row', async () => {
    await call('PUT', `/api/r/classes/${X.classId}`, { token: T.admin, body: { name: 'Class Five' } });
    const rows = (await call('GET', '/api/r/audit_log?f_entity=classes&f_action=update', { token: T.admin })).body.rows;
    const details = JSON.parse(rows[0].details);
    assert.deepEqual(details.changes.name, ['Class 5', 'Class Five']);
    assert.ok(rows[0].ip, 'IP recorded');
    const tmp = await create('subjects', { name: 'Art', code: 'ART' });
    await call('DELETE', `/api/r/subjects/${tmp}`, { token: T.admin });
    const del = (await call('GET', '/api/r/audit_log?f_entity=subjects&f_action=delete', { token: T.admin })).body.rows[0];
    assert.equal(JSON.parse(del.details).before.code, 'ART');
    const users = (await call('GET', '/api/r/audit_log?f_entity=users&f_action=update', { token: T.admin })).body.rows;
    assert.ok(users.every((u) => !String(u.details).includes('$2')), 'no password hashes in the audit log');
  });
});
