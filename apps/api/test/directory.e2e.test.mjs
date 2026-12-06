// Marketplace directory: listings imported from official-site facts are public, unclaimed and safe,
// imported once, editable by the Superadmin and claimable by the school.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-dir-'));
process.env.DATA_DIR = dataDir;
process.env.DIRECTORY_SEED = 'abbottabad';
process.env.BOOTSTRAP_SUPERADMIN_USERNAME = 'root';
process.env.BOOTSTRAP_SUPERADMIN_PASSWORD = 'Root-Test#123';

const { createApp } = await import('../dist/app.factory.js');
const listingFile = JSON.parse(fs.readFileSync(new URL('../src/modules/platform/directory/abbottabad.json', import.meta.url), 'utf8'));

let app;
let base;
let root;

async function start() {
  ({ app } = await createApp({ logger: false }));
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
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

async function login(username, password) {
  const r = await call('POST', '/api/auth/login', { body: { username, password } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.token;
}

const abbottabad = async () => (await call('GET', '/api/public/marketplace?city=Abbottabad')).body.schools;

before(async () => {
  await start();
  root = await login('root', 'Root-Test#123');
});

after(async () => {
  await app?.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('import', () => {
  test('every listing in the file is on the marketplace, unclaimed, with its pictures', async () => {
    const schools = await abbottabad();
    assert.equal(schools.length, listingFile.listings.length);
    for (const s of schools) {
      assert.equal(s.is_claimed, 0, s.name);
      assert.match(s.source_url, /^https:\/\//);
      assert.match(s.cover_image_url, /^https:\/\//, `${s.name} has a cover picture`);
      assert.ok(Array.isArray(s.gallery));
    }
  });

  test('public output carries no admin or login fields', async () => {
    const r = await call('GET', '/api/public/marketplace/abbottabad-public-school-abbottabad');
    assert.equal(r.status, 200);
    for (const k of ['admin_username', 'admin_email', 'admin_phone', 'pending_password_hash', 'rejection_reason', 'approved_by']) {
      assert.ok(!(k in r.body), `${k} must not be public`);
    }
    assert.deepEqual(r.body.gallery, listingFile.listings[0].gallery);
  });

  test('a listing has no logins and no tenant data', async () => {
    const id = (await abbottabad())[0].id;
    const r = await call('GET', `/api/superadmin/schools/${id}`, { token: root });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.users, []);
  });

  test('a restart imports nothing twice, and a deleted listing stays deleted', async () => {
    const victim = (await abbottabad()).find((s) => s.slug === 'beaconhouse-shimla-hill-campus-abbottabad');
    assert.equal((await call('DELETE', `/api/superadmin/schools/${victim.id}`, { token: root })).status, 200);
    await app.close();
    await start();
    root = await login('root', 'Root-Test#123');
    const after = await abbottabad();
    assert.equal(after.length, listingFile.listings.length - 1);
    assert.ok(!after.some((s) => s.slug === victim.slug));
  });
});

describe('contact', () => {
  test('the Taleem360 contact form is refused for an unclaimed listing and nothing is stored', async () => {
    const s = (await abbottabad())[0];
    const r = await call('POST', `/api/public/marketplace/${s.id}/contact`, {
      body: { sender_name: 'Parent', sender_phone: '0300-1234567', message: 'Is admission open?' },
    });
    assert.equal(r.status, 400);
    assert.match(r.body.message ?? r.body.error ?? JSON.stringify(r.body), /contact it directly/);
    const inbox = await call('GET', '/api/superadmin/inquiries', { token: root });
    assert.equal(inbox.status, 200);
    assert.equal((inbox.body.rows ?? inbox.body).length, 0);
  });
});

describe('superadmin editing', () => {
  test('picture addresses must be https and well-formed', async () => {
    const id = (await abbottabad())[0].id;
    for (const bad of ['javascript:alert(1)', 'http://example.com/a.jpg', 'https://x.example/a.jpg" onerror="x', 'data:image/png;base64,AAAA']) {
      const r = await call('PUT', `/api/superadmin/schools/${id}`, { token: root, body: { cover_image_url: bad } });
      assert.equal(r.status, 400, `${bad} → ${r.status}`);
    }
    const many = Array.from({ length: 13 }, (_, i) => `https://example.com/${i}.jpg`);
    assert.equal((await call('PUT', `/api/superadmin/schools/${id}`, { token: root, body: { gallery: many } })).status, 400);
  });

  test('a partial edit changes only the pictures it names', async () => {
    const before = (await abbottabad())[0];
    const r = await call('PUT', `/api/superadmin/schools/${before.id}`, {
      token: root,
      body: { cover_image_url: 'https://example.com/new.jpg', gallery: ['https://example.com/g1.jpg'] },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const now = (await call('GET', `/api/public/marketplace/${before.slug}`)).body;
    assert.equal(now.cover_image_url, 'https://example.com/new.jpg');
    assert.deepEqual(now.gallery, ['https://example.com/g1.jpg']);
    assert.equal(now.description, before.description);
    assert.equal(now.logo_url, before.logo_url);
  });
});

describe('claiming', () => {
  test('giving a listing an admin login claims it: the school can sign in and receive inquiries', async () => {
    const s = (await abbottabad()).find((x) => x.slug === 'modernage-public-school-college-abbottabad');
    const r = await call('PUT', `/api/superadmin/schools/${s.id}`, {
      token: root,
      body: { admin_name: 'Office', admin_username: 'modernage.admin', password: 'Modern#2026pw' },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.school.is_claimed, 1);
    const token = await login('modernage.admin', 'Modern#2026pw');
    const me = (await call('GET', '/api/auth/me', { token })).body.user;
    assert.equal(me.school_id, s.id);
    const c = await call('POST', `/api/public/marketplace/${s.id}/contact`, {
      body: { sender_name: 'Parent', sender_phone: '0300-1234567', message: 'Is admission open?' },
    });
    assert.equal(c.status, 201, JSON.stringify(c.body));
    const inbox = await call('GET', '/api/school-inquiries', { token });
    assert.equal((inbox.body.rows ?? inbox.body).length, 1);
  });

  test("the claimed school's admin cannot edit other listings", async () => {
    const token = await login('modernage.admin', 'Modern#2026pw');
    const other = (await abbottabad()).find((x) => x.slug === 'abbottabad-public-school-abbottabad');
    assert.equal((await call('PUT', `/api/superadmin/schools/${other.id}`, { token, body: { name: 'Hijacked' } })).status, 403);
    assert.equal((await call('GET', `/api/public/marketplace/${other.slug}`)).body.name, 'Abbottabad Public School');
  });
});
