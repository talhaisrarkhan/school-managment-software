// PostgreSQL layer: placeholder conversion, transactions, and the one-time import of a former SQLite database.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-pg-'));
process.env.DATA_DIR = dataDir;

// A database in the old SQLite format, as a school had it before the move.
const legacy = new DatabaseSync(path.join(dataDir, 'ilmora.db'));
legacy.exec(fs.readFileSync(new URL('./fixtures/legacy-sqlite-schema.sql', import.meta.url), 'utf8'));
legacy.exec(`
  INSERT INTO schools (id, slug, name, city, status, student_count) VALUES (7, 'old-school', 'Old School', 'Abbottabad', 'Approved', '');
  INSERT INTO school_settings (school_id, key, value) VALUES (7, 'late_fee', '50');
  INSERT INTO classes (id, school_id, name, level, sort_order) VALUES (40, 7, 'Class 1', 'Primary', '');
`);
legacy.prepare("INSERT INTO users (id, username, password_hash, role, full_name, school_id) VALUES (12, 'Admin.Old', ?, 'admin', 'Old Admin', 7)")
  .run(bcrypt.hashSync('Old-Pass#1', 4));
legacy.close();

const { createApp } = await import('../dist/app.factory.js');
const { DatabaseService, toPgPlaceholders } = await import('../dist/database/database.service.js');

let app;
let base;
let db;

async function start() {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  db = app.get(DatabaseService);
}

async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

before(start);
after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('query layer', () => {
  test('? placeholders become $n, except inside quoted text', () => {
    assert.equal(toPgPlaceholders('SELECT * FROM t WHERE a = ? AND b IN (?, ?)'), 'SELECT * FROM t WHERE a = $1 AND b IN ($2, $3)');
    assert.equal(toPgPlaceholders("SELECT '?' AS q, \"is?\" FROM t WHERE c = ?"), "SELECT '?' AS q, \"is?\" FROM t WHERE c = $1");
    assert.equal(toPgPlaceholders("SELECT 'it''s ?' WHERE x = ?"), "SELECT 'it''s ?' WHERE x = $1");
  });

  test('a failed transaction leaves nothing behind; concurrent transactions both commit', async () => {
    await assert.rejects(db.tx(async () => {
      await db.insert('classes', { school_id: 7, name: 'Rolled back', level: 'Primary' });
      throw new Error('stop');
    }), /stop/);
    assert.equal(await db.num("SELECT COUNT(*) n FROM classes WHERE name = 'Rolled back'"), 0);

    await Promise.all(['Parallel A', 'Parallel B'].map((name) => db.tx(async () => {
      await db.insert('classes', { school_id: 7, name, level: 'Primary' });
      await db.num('SELECT COUNT(*) n FROM classes');
    })));
    assert.equal(await db.num("SELECT COUNT(*) n FROM classes WHERE name LIKE 'Parallel %'"), 2);
  });

  test('counts and money come back as numbers', async () => {
    const row = await db.get('SELECT COUNT(*) AS n, CAST(12.5 AS NUMERIC) AS money, to_int(?) AS roll', '7b');
    assert.deepEqual(row, { n: 1, money: 12.5, roll: 7 });
  });
});

describe('import from the former SQLite database', () => {
  test('schools, users, settings and classes arrive with their ids', async () => {
    assert.equal((await db.get('SELECT name FROM schools WHERE id = 7')).name, 'Old School');
    assert.equal(await db.num('SELECT student_count AS n FROM schools WHERE id = 7'), 0);
    assert.equal(await db.getSetting('late_fee', null, 7), '50');
    assert.equal((await db.get('SELECT sort_order FROM classes WHERE id = 40')).sort_order, 0);
    assert.equal((await db.get("SELECT action FROM audit_log WHERE action = 'import'")).action, 'import');
  });

  test('old passwords still work and usernames stay case-insensitive', async () => {
    const r = await call('POST', '/api/auth/login', { body: { username: 'admin.old', password: 'Old-Pass#1' } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.user.id, 12);
    const classes = await call('GET', '/api/r/classes', { token: r.body.token });
    assert.ok(classes.body.rows.some((c) => c.id === 40));
  });

  test('new rows continue after the imported ids', async () => {
    const id = await db.insert('classes', { school_id: 7, name: 'Class 2', level: 'Primary' });
    assert.ok(id > 40, `new id ${id} must follow the imported ones`);
  });

  test('a restart does not import again', async () => {
    const before = await db.num('SELECT COUNT(*) n FROM classes');
    await app.close();
    await start();
    assert.equal(await db.num('SELECT COUNT(*) n FROM classes'), before);
    assert.equal(await db.num("SELECT COUNT(*) n FROM audit_log WHERE action = 'import'"), 1);
  });
});

describe('database errors become friendly answers', () => {
  let token;
  before(async () => {
    token = (await call('POST', '/api/auth/login', { body: { username: 'admin.old', password: 'Old-Pass#1' } })).body.token;
  });

  test('a duplicate username (any letter case) is a 409 naming the field', async () => {
    const r = await call('POST', '/api/r/users', { token, body: { username: 'ADMIN.OLD', password: 'Another#123', role: 'teacher', full_name: 'Copy' } });
    assert.equal(r.status, 409, JSON.stringify(r.body));
    assert.match(r.body.error, /username/);
  });

  test('a non-numeric value where a number is expected is a 400, not a 500', async () => {
    const r = await call('GET', '/api/attendance/report?section_id=abc&month=2026-01', { token });
    assert.ok(r.status >= 400 && r.status < 500, String(r.status));
  });
});

describe('connection settings', () => {
  test('sslmode=require is kept as a verified TLS connection', async () => {
    const { withStrictSsl } = await import('../dist/database/drivers.js');
    assert.equal(withStrictSsl('postgresql://u:p@h/db?sslmode=require'), 'postgresql://u:p@h/db?sslmode=verify-full');
    assert.equal(withStrictSsl('postgresql://u:p@h/db?sslmode=disable'), 'postgresql://u:p@h/db?sslmode=disable');
  });

  test('on Render the API refuses to start without DATABASE_URL', async () => {
    const { openDriver } = await import('../dist/database/drivers.js');
    process.env.RENDER = 'true';
    try {
      await assert.rejects(openDriver(undefined, dataDir), /DATABASE_URL is not set/);
    } finally {
      delete process.env.RENDER;
    }
  });
});
