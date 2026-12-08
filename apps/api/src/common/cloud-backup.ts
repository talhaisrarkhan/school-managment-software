/**
 * The cloud copy of the former SQLite data (ilmora.db and the signing secret) in a PRIVATE Vercel Blob store.
 *
 * Before the move to PostgreSQL the API uploaded DATA_DIR there while running (Render free plan, no disk). It is now
 * only read: when the PostgreSQL database is still empty, restoreFromCloud() brings the last copy back so
 * legacy-import.ts can move its data across once. Nothing is uploaded any more; the old copy is left untouched.
 *
 * The copy is one gzip file: a consistent database snapshot (VACUUM INTO) plus the other files in DATA_DIR.
 */
import { Logger } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { resolveDataDir } from '../config/app.config.js';

const MAGIC = Buffer.from('ILMORA-DATA-1\n', 'latin1');
const SQLITE_HEADER = 'SQLite format 3\u0000';
const TMP_DIR = '.cloud-tmp';
const DB_FILE = 'ilmora.db';

const logger = new Logger('CloudBackup');
const token = process.env.BLOB_READ_WRITE_TOKEN || '';
const pathname = process.env.CLOUD_BACKUP_PATH || 'ilmora/data.bin';
const dataDir = resolveDataDir();
const blob = () => import('@vercel/blob');

export const cloudBackupEnabled = Boolean(token);

const skipFile = (name: string) => /-(wal|shm|journal)$/.test(name) || name.endsWith('.incoming') || name.endsWith('.tmp');

function listFiles(dir = dataDir, rel = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name === 'backups' || e.name === TMP_DIR) continue;
      out.push(...listFiles(path.join(dir, e.name), r));
    } else if (e.isFile() && !skipFile(e.name)) out.push(r);
  }
  return out.sort();
}

/** Builds a copy in the cloud format from DATA_DIR (kept for tests and for moving data by hand). */
export function buildArchive(): { data: Buffer; files: number } {
  const tmpDir = path.join(dataDir, TMP_DIR);
  fs.mkdirSync(tmpDir, { recursive: true });
  const chunks: Buffer[] = [MAGIC];
  let files = 0;
  try {
    for (const rel of listFiles()) {
      const abs = path.join(dataDir, rel);
      let body: Buffer;
      if (rel.endsWith('.db')) {
        const snap = path.join(tmpDir, `snap-${files}.db`);
        fs.rmSync(snap, { force: true });
        const conn = new DatabaseSync(abs);
        try {
          conn.exec('PRAGMA busy_timeout = 10000');
          conn.exec(`VACUUM INTO '${snap.replace(/'/g, "''")}'`);
        } finally {
          conn.close();
        }
        body = fs.readFileSync(snap);
      } else body = fs.readFileSync(abs);
      const name = Buffer.from(rel, 'utf8');
      const head = Buffer.alloc(12);
      head.writeUInt32BE(name.length, 0);
      head.writeDoubleBE(body.length, 4);
      chunks.push(head, name, body);
      files++;
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  return { data: zlib.gzipSync(Buffer.concat(chunks), { level: 6 }), files };
}

export function extractArchive(gz: Buffer, target = dataDir): number {
  const buf = zlib.gunzipSync(gz);
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('the cloud copy is not an Taleem360 data file');
  const entries: { rel: string; body: Buffer }[] = [];
  let at = MAGIC.length;
  while (at < buf.length) {
    const nameLen = buf.readUInt32BE(at);
    const size = buf.readDoubleBE(at + 4);
    const rel = buf.subarray(at + 12, at + 12 + nameLen).toString('utf8');
    at += 12 + nameLen;
    const body = buf.subarray(at, at + size);
    at += size;
    if (body.length !== size) throw new Error('the cloud copy is truncated');
    if (!rel || rel.startsWith('/') || rel.includes('\\') || rel.split('/').some((p) => p === '..' || p === '' || p === '.')) {
      throw new Error(`bad file name in the cloud copy: ${rel}`);
    }
    if (rel.endsWith('.db') && body.subarray(0, 16).toString('latin1') !== SQLITE_HEADER) throw new Error(`${rel} in the cloud copy is not a database`);
    entries.push({ rel, body });
  }
  // the database last: its presence is what marks the disk as restored
  entries.sort((a, b) => Number(a.rel === DB_FILE) - Number(b.rel === DB_FILE));
  for (const { rel, body } of entries) {
    const abs = path.join(target, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(`${abs}.incoming`, body, { mode: 0o600 });
    fs.renameSync(`${abs}.incoming`, abs);
  }
  return entries.length;
}

/**
 * Empty disk + token → download the last copy. Any failure other than "no copy yet" stops the start, so an
 * empty PostgreSQL database never starts taking new data while the old data could not be brought across.
 */
export async function restoreFromCloud(): Promise<void> {
  if (!cloudBackupEnabled) return;
  if (fs.existsSync(path.join(dataDir, DB_FILE))) {
    logger.log('Data already on disk, nothing to restore');
    return;
  }
  fs.mkdirSync(dataDir, { recursive: true });
  try {
    const { get, list } = await blob();
    // list() fails on a wrong token or store; get() alone would only say "not found" and start empty
    const listed = await list({ prefix: pathname, limit: 10, token, abortSignal: AbortSignal.timeout(60_000) });
    if (!listed.blobs.some((b) => b.pathname === pathname)) {
      logger.log('No copy in the store yet; starting with empty data');
      return;
    }
    const res = await get(pathname, { access: 'private', token, useCache: false, abortSignal: AbortSignal.timeout(300_000) });
    if (!res || res.statusCode !== 200 || !res.stream) throw new Error(`the store lists ${pathname} but did not return it`);
    const gz = Buffer.from(await new Response(res.stream).arrayBuffer());
    logger.log(`Restored ${extractArchive(gz)} files (${(gz.length / 1e6).toFixed(1)} MB)`);
  } catch (err) {
    logger.error(`Restore FAILED (${(err as Error).message}). Not starting with empty data; fix BLOB_READ_WRITE_TOKEN or the store and deploy again.`);
    process.exit(1);
  }
}
