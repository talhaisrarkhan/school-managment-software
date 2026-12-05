import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { appConfig } from '../config/app.config.js';
import type { AuthUser } from '../common/roles.js';

/** A result row. Columns vary per query, so rows are loosely typed. */
export type Row = Record<string, any>;

// Columns added after the first release; ALTER TABLE brings older databases up to date.
const ADDED_COLUMNS: [table: string, column: string, type: string][] = [['leave_requests', 'review_remarks', 'TEXT']];

// node:sqlite rejects undefined and booleans, so every bound value is normalised.
function norm(v: unknown): SQLInputValue {
  if (v === undefined || v === '') return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as SQLInputValue;
}

/**
 * Single SQLite connection (Node's built-in driver: no native build, no DB server).
 * Every query uses bound parameters; identifiers only ever come from server-side definitions.
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  readonly connection: DatabaseSync;
  private depth = 0;

  constructor(@Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>) {
    this.connection = new DatabaseSync(config.dbPath);
    this.connection.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    this.migrate();
  }

  get dataDir() {
    return this.config.dataDir;
  }

  onModuleDestroy() {
    if (this.connection.isOpen) this.connection.close();
  }

  /** Create missing tables and columns. Safe to run on every start. */
  migrate() {
    this.connection.exec(fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8'));
    for (const [table, column, type] of ADDED_COLUMNS) {
      const has = this.connection.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
      if (!has) this.connection.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }

  /** Drop every table and recreate the schema (demo reset only). */
  wipe() {
    this.connection.exec('PRAGMA foreign_keys = OFF');
    for (const { name } of this.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")) {
      this.connection.exec(`DROP TABLE IF EXISTS "${String(name).replaceAll('"', '""')}"`);
    }
    this.connection.exec('PRAGMA foreign_keys = ON');
    this.migrate();
    this.logger.warn('Database wiped and schema recreated.');
  }

  // Arrow properties so services can destructure them: const { all, get } = this.db;
  all = <T = Row>(sql: string, ...params: unknown[]): T[] => this.connection.prepare(sql).all(...params.map(norm)) as T[];
  get = <T = any>(sql: string, ...params: unknown[]): T => this.connection.prepare(sql).get(...params.map(norm)) as T;
  run = (sql: string, ...params: unknown[]) => this.connection.prepare(sql).run(...params.map(norm));
  /** COUNT/SUM helper: the `n` column of the first row, or 0. */
  num = (sql: string, ...params: unknown[]): number => Number(this.get(sql, ...params)?.n ?? 0);

  /** INSERT a row object and return the new id. Column names must come from server code, never from requests. */
  insert = (table: string, row: Row): number => {
    const cols = Object.keys(row);
    const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
    return Number(this.run(sql, ...cols.map((c) => row[c])).lastInsertRowid);
  };

  /** Run fn inside a transaction; nested calls join the outer one. */
  tx = <T>(fn: () => T): T => {
    if (this.depth > 0) return fn();
    this.connection.exec('BEGIN IMMEDIATE');
    this.depth++;
    try {
      const result = fn();
      this.connection.exec('COMMIT');
      return result;
    } catch (err) {
      this.connection.exec('ROLLBACK');
      throw err;
    } finally {
      this.depth--;
    }
  };

  getSetting = (key: string, fallback: string | null = null): string => {
    const row = this.get<{ value: string } | undefined>('SELECT value FROM settings WHERE key = ?', key);
    return (row ? row.value : fallback) as string;
  };

  allSettings = (): Record<string, string> =>
    Object.fromEntries(this.all<{ key: string; value: string }>('SELECT key, value FROM settings').map((r) => [r.key, r.value]));

  setSetting = (key: string, value: unknown) => {
    this.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value ?? ''));
  };

  /** Append to the audit log. Every change in the system goes through here. */
  audit = (user: Pick<AuthUser, 'id' | 'username'> | null | undefined, action: string, entity?: string | null, entityId?: number | null, details?: unknown) => {
    this.run(
      'INSERT INTO audit_log (user_id, username, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)',
      user?.id ?? null, user?.username ?? null, action, entity ?? null, entityId ?? null,
      details ? JSON.stringify(details).slice(0, 2000) : null,
    );
  };

  /** Write a consistent copy of the database to `file` (online backup). */
  backupTo(file: string) {
    this.connection.exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`);
  }
}
