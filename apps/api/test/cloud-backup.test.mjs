// Cloud backup archive: round trip of the database and secret, and refusal of unsafe or foreign archives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-cb-'));
process.env.DATA_DIR = dataDir;
delete process.env.BLOB_READ_WRITE_TOKEN;
const { buildArchive, extractArchive, cloudBackupEnabled, restoreFromCloud } = await import('../dist/common/cloud-backup.js');

function archive(entries) {
  const parts = [Buffer.from('ILMORA-DATA-1\n', 'latin1')];
  for (const [rel, body] of entries) {
    const name = Buffer.from(rel);
    const head = Buffer.alloc(12);
    head.writeUInt32BE(name.length, 0);
    head.writeDoubleBE(body.length, 4);
    parts.push(head, name, body);
  }
  return zlib.gzipSync(Buffer.concat(parts));
}

test('is off without a token and restore is a no-op', async () => {
  assert.equal(cloudBackupEnabled, false);
  await restoreFromCloud();
});

test('database and secret survive a build → extract round trip', () => {
  const db = new DatabaseSync(path.join(dataDir, 'ilmora.db'));
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('kept')");
  fs.writeFileSync(path.join(dataDir, '.jwt-secret'), 'secret-value');
  const { data, files } = buildArchive();
  db.close();
  assert.equal(files, 2);
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-cb-out-'));
  assert.equal(extractArchive(data, target), 2);
  const copy = new DatabaseSync(path.join(target, 'ilmora.db'));
  assert.equal(copy.prepare('SELECT v FROM t').get().v, 'kept');
  copy.close();
  assert.equal(fs.readFileSync(path.join(target, '.jwt-secret'), 'utf8'), 'secret-value');
  fs.rmSync(target, { recursive: true, force: true });
});

test('archives with unsafe paths, fake databases or another format are refused', () => {
  const target = fs.mkdtempSync(path.join(os.tmpdir(), 'taleem360-cb-bad-'));
  for (const rel of ['../escape', '/abs', 'a/../../b', 'a\\b']) {
    assert.throws(() => extractArchive(archive([[rel, Buffer.from('x')]]), target), /bad file name/);
  }
  assert.throws(() => extractArchive(archive([['ilmora.db', Buffer.from('not sqlite at all')]]), target), /not a database/);
  assert.throws(() => extractArchive(zlib.gzipSync(Buffer.from('SOMETHING-ELSE\n')), target), /not an Taleem360 data file/);
  assert.deepEqual(fs.readdirSync(target), []);
  fs.rmSync(target, { recursive: true, force: true });
  fs.rmSync(dataDir, { recursive: true, force: true });
});
