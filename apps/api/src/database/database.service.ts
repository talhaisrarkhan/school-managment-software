import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { appConfig } from '../config/app.config.js';
import { currentIp } from '../common/request-context.js';
import type { AuthUser } from '../common/roles.js';
import { openDriver, type Driver, type Queryable } from './drivers.js';
import { importLegacySqlite } from './legacy-import.js';

/** A result row. Columns vary per query, so rows are loosely typed. */
export type Row = Record<string, any>;

function norm(v: unknown): unknown {
  if (v === undefined || v === '') return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

const pgSqlCache = new Map<string, string>();

/**
 * The services write SQLite-style `?` placeholders; PostgreSQL wants $1, $2… Question marks inside quoted strings
 * or identifiers are left alone.
 */
export function toPgPlaceholders(sql: string): string {
  const cached = pgSqlCache.get(sql);
  if (cached) return cached;
  let out = '';
  let n = 0;
  let quote: string | null = null;
  for (const ch of sql) {
    if (quote) {
      if (ch === quote) quote = null;
      out += ch;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      out += ch;
    } else out += ch === '?' ? `$${++n}` : ch;
  }
  if (pgSqlCache.size < 5000) pgSqlCache.set(sql, out);
  return out;
}

/**
 * PostgreSQL access for the whole API: a Neon/Postgres server when DATABASE_URL is set, otherwise an embedded
 * Postgres (PGlite) in DATA_DIR/pgdata, so a single computer still needs no database server.
 * Every query uses bound parameters; identifiers only ever come from server-side definitions.
 * Inside tx() every query of the same async flow runs on the transaction's own connection.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private driver!: Driver;
  private readonly txClient = new AsyncLocalStorage<Queryable>();

  constructor(@Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>) {}

  get dataDir() {
    return this.config.dataDir;
  }

  /** Which database this process uses (for logs and the health check; never includes credentials). */
  get kind() {
    return this.driver?.kind ?? 'none';
  }

  async onModuleInit() {
    this.driver = await openDriver(this.config.databaseUrl, this.config.dataDir);
    await this.migrate();
    const imported = await importLegacySqlite(this, this.config.dataDir);
    if (imported) this.logger.log(`Imported ${imported.rows} rows from the previous SQLite database (${imported.tables} tables).`);
  }

  async onModuleDestroy() {
    await this.driver?.close();
  }

  /** Create missing tables, indexes and helper functions. Safe to run on every start. */
  async migrate() {
    await this.driver.exec(fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8'));
  }

  /** Drop every table and recreate the schema (clean reset; used by tests and local resets). */
  async wipe() {
    const tables = await this.all<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = current_schema()");
    if (tables.length) await this.driver.exec(`DROP TABLE IF EXISTS ${tables.map((t) => `"${t.tablename.replaceAll('"', '""')}"`).join(', ')} CASCADE`);
    await this.migrate();
    this.logger.warn('Database wiped and clean schema recreated.');
  }

  private q(): Queryable {
    return this.txClient.getStore() ?? this.driver;
  }

  private async query(sql: string, params: unknown[]) {
    return await this.q().query(toPgPlaceholders(sql), params.map(norm));
  }

  /** PostgreSQL-native query ($1 placeholders, values passed as they are). For bulk work such as the legacy import. */
  rawQuery = (sql: string, params: unknown[]) => this.q().query(sql, params);

  // Arrow properties so services can destructure them: const { all, get } = this.db;
  all = async <T = Row>(sql: string, ...params: unknown[]): Promise<T[]> => (await this.query(sql, params)).rows as T[];
  get = async <T = any>(sql: string, ...params: unknown[]): Promise<T> => (await this.query(sql, params)).rows[0] as T;
  run = async (sql: string, ...params: unknown[]): Promise<{ changes: number }> => ({ changes: (await this.query(sql, params)).rowCount });
  /** COUNT/SUM helper: the `n` column of the first row, or 0. */
  num = async (sql: string, ...params: unknown[]): Promise<number> => Number((await this.get(sql, ...params))?.n ?? 0);

  /** INSERT a row object and return the new id (0 for tables without one). Column names must come from server code. */
  insert = async (table: string, row: Row): Promise<number> => {
    const cols = Object.keys(row);
    const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')}) RETURNING *`;
    const created = await this.get(sql, ...cols.map((c) => row[c]));
    return Number(created?.id ?? 0);
  };

  /** Run fn inside a transaction; nested calls join the outer one. */
  tx = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (this.txClient.getStore()) return await fn();
    return await this.driver.transaction((client) => this.txClient.run(client, fn));
  };

  getSetting = async (key: string, fallback: string | null = null, schoolId = 0): Promise<string> => {
    const row = await this.get<{ value: string } | undefined>('SELECT value FROM school_settings WHERE school_id = ? AND key = ?', schoolId, key);
    return (row ? row.value : fallback) as string;
  };

  allSettings = async (schoolId = 0): Promise<Record<string, string>> =>
    Object.fromEntries(
      (await this.all<{ key: string; value: string }>('SELECT key, value FROM school_settings WHERE school_id = ?', schoolId)).map((r) => [r.key, r.value]),
    );

  setSetting = async (key: string, value: unknown, schoolId = 0) => {
    await this.run(
      'INSERT INTO school_settings (school_id, key, value) VALUES (?, ?, ?) ON CONFLICT(school_id, key) DO UPDATE SET value = excluded.value',
      schoolId,
      key,
      String(value ?? ''),
    );
  };

  /** Append to the audit log. Every change in the system goes through here. */
  audit = async (
    user: Pick<AuthUser, 'id' | 'username' | 'school_id'> | null | undefined,
    action: string,
    entity?: string | null,
    entityId?: number | null,
    details?: unknown,
  ) => {
    await this.run(
      'INSERT INTO audit_log (school_id, user_id, username, action, entity, entity_id, details, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      user?.school_id ?? null,
      user?.id ?? null,
      user?.username ?? null,
      action,
      entity ?? null,
      entityId ?? null,
      details ? JSON.stringify(details).slice(0, 4000) : null,
      currentIp(),
    );
  };

  /**
   * Next number of a per-school document series (receipts…), starting after `seedSql` (bound to the school id) the
   * first time. Call inside a transaction: the row lock makes concurrent callers wait for each other.
   */
  nextNumber = async (schoolId: number, kind: string, seedSql: string): Promise<number> => {
    const row = await this.get<{ n: number }>(
      `INSERT INTO doc_counters (school_id, kind, n) VALUES (?, ?, COALESCE((${seedSql}), 0) + 1)
       ON CONFLICT (school_id, kind) DO UPDATE SET n = doc_counters.n + 1 RETURNING n`,
      schoolId, kind, schoolId,
    );
    return Number(row.n);
  };

  /** Every table of the schema with all its rows, in creation order (used by the superadmin backup). */
  async dumpAll(): Promise<Record<string, Row[]>> {
    const tables = await this.all<{ name: string }>(
      `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE c.relkind = 'r' AND n.nspname = current_schema() ORDER BY c.oid`,
    );
    return await this.tx(async () => {
      await this.run('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'); // one consistent snapshot
      const out: Record<string, Row[]> = {};
      for (const { name } of tables) out[name] = await this.all(`SELECT * FROM "${name.replaceAll('"', '""')}" ORDER BY 1`);
      return out;
    });
  }
}
