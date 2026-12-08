/**
 * One-time move from the former SQLite database (DATA_DIR/ilmora.db) to PostgreSQL.
 *
 * Runs at start only while the PostgreSQL database has no schools and no users. If the SQLite file is not on disk,
 * the last cloud copy is fetched first (cloud-backup.ts, BLOB_READ_WRITE_TOKEN). Every table is copied with its ids in
 * one transaction, so a failed import leaves PostgreSQL empty and is retried on the next start. The SQLite file is
 * opened read-only and left as it was.
 */
import { Logger } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import { restoreFromCloud } from '../common/cloud-backup.js';
import type { DatabaseService } from './database.service.js';

const logger = new Logger('LegacyImport');
const BATCH = 500;
const NUMERIC_TYPES = new Set(['integer', 'numeric', 'bigint', 'smallint', 'double precision', 'real']);

export function legacyFile(dataDir: string): string {
  return process.env.LEGACY_SQLITE_PATH || path.join(dataDir, 'ilmora.db');
}

export async function importLegacySqlite(db: DatabaseService, dataDir: string): Promise<{ tables: number; rows: number } | null> {
  if (process.env.LEGACY_IMPORT === 'off') return null;
  if ((await db.num('SELECT (SELECT COUNT(*) FROM schools) + (SELECT COUNT(*) FROM users) AS n')) > 0) return null;

  const file = legacyFile(dataDir);
  if (!fs.existsSync(file)) await restoreFromCloud();
  if (!fs.existsSync(file)) return null;

  const { DatabaseSync } = await import('node:sqlite');
  const lite = new DatabaseSync(file, { readOnly: true });
  try {
    const liteTables = new Set(
      (lite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((t) => t.name),
    );
    // PostgreSQL tables in creation order: parents before the tables that reference them.
    const tables = await db.all<{ name: string }>(
      `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'r' AND n.nspname = current_schema() ORDER BY c.oid`,
    );
    const columns = await db.all<{ table_name: string; column_name: string; data_type: string; is_identity: string; is_nullable: string }>(
      `SELECT table_name, column_name, data_type, is_identity, is_nullable FROM information_schema.columns WHERE table_schema = current_schema()`,
    );

    let copiedTables = 0;
    let copiedRows = 0;
    await db.tx(async () => {
      for (const { name } of tables) {
        if (!liteTables.has(name)) continue;
        const liteCols = new Set((lite.prepare(`PRAGMA table_info("${name.replaceAll('"', '""')}")`).all() as { name: string }[]).map((c) => c.name));
        const cols = columns.filter((c) => c.table_name === name && liteCols.has(c.column_name));
        if (!cols.length) continue;
        const rows = lite.prepare(`SELECT ${cols.map((c) => `"${c.column_name}"`).join(', ')} FROM "${name}"`).all() as Record<string, unknown>[];
        const numeric = cols.map((c) => NUMERIC_TYPES.has(c.data_type));
        for (let i = 0; i < rows.length; i += BATCH) {
          const chunk = rows.slice(i, i + BATCH);
          const params: unknown[] = [];
          const values = chunk.map((r) =>
            `(${cols.map((c, j) => {
              let v = r[c.column_name];
              if (typeof v === 'bigint') v = Number(v);
              // SQLite kept '' in number columns; PostgreSQL needs a number or NULL
              if (numeric[j] && (v === '' || (typeof v === 'string' && !Number.isFinite(Number(v))))) v = c.is_nullable === 'YES' ? null : 0;
              params.push(v ?? null);
              return `$${params.length}`;
            }).join(', ')})`,
          );
          await db.rawQuery(`INSERT INTO ${name} (${cols.map((c) => c.column_name).join(', ')}) VALUES ${values.join(', ')}`, params);
        }
        if (cols.some((c) => c.column_name === 'id' && c.is_identity === 'YES')) {
          await db.rawQuery(`SELECT setval(pg_get_serial_sequence('${name}', 'id'), GREATEST((SELECT COALESCE(MAX(id), 0) FROM ${name}), 1), (SELECT COUNT(*) > 0 FROM ${name}))`, []);
        }
        copiedTables++;
        copiedRows += rows.length;
      }
      await db.audit(null, 'import', 'system', null, { from: path.basename(file), tables: copiedTables, rows: copiedRows });
    });
    return { tables: copiedTables, rows: copiedRows };
  } catch (err) {
    logger.error(`Import from ${path.basename(file)} failed: ${(err as Error).message}`);
    throw err;
  } finally {
    lite.close();
  }
}
