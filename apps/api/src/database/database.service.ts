import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { appConfig } from '../config/app.config.js';
import type { AuthUser } from '../common/roles.js';

/** A result row. Columns vary per query, so rows are loosely typed. */
export type Row = Record<string, any>;

function norm(v: unknown): SQLInputValue {
  if (v === undefined || v === '') return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as SQLInputValue;
}

/**
 * Single SQLite connection (Node's built-in driver: no native build, no DB server).
 * Every query uses bound parameters; identifiers only ever come from server-side definitions.
 */
/** Columns added to existing tables after their first release (server-defined identifiers only). */
const ADDED_COLUMNS = {
  schools: {
    logo_url: 'TEXT',
    cover_image_url: 'TEXT',
    gallery: 'TEXT',
    source_url: 'TEXT',
    is_claimed: 'INTEGER NOT NULL DEFAULT 1',
  },
};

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

  /** Create missing tables and indexes. Safe to run on every start. */
  migrate() {
    this.connection.exec(fs.readFileSync(path.join(import.meta.dirname, 'schema.sql'), 'utf8'));
    this.addMissingColumns('schools', ADDED_COLUMNS.schools);
  }

  /** CREATE TABLE IF NOT EXISTS leaves older tables as they were: add columns introduced since. */
  private addMissingColumns(table: string, columns: Record<string, string>) {
    const have = new Set(this.all<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name));
    for (const [name, type] of Object.entries(columns)) {
      if (!have.has(name)) this.connection.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
    }
  }

  /** Drop every table and recreate the schema (clean reset). */
  wipe() {
    this.connection.exec('PRAGMA foreign_keys = OFF');
    for (const { name } of this.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")) {
      this.connection.exec(`DROP TABLE IF EXISTS "${String(name).replaceAll('"', '""')}"`);
    }
    this.connection.exec('PRAGMA foreign_keys = ON');
    this.migrate();
    this.logger.warn('Database wiped and clean schema recreated.');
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

  getSetting = (key: string, fallback: string | null = null, schoolId = 0): string => {
    const row = this.get<{ value: string } | undefined>(
      'SELECT value FROM school_settings WHERE school_id = ? AND key = ?',
      schoolId,
      key,
    );
    return (row ? row.value : fallback) as string;
  };

  allSettings = (schoolId = 0): Record<string, string> =>
    Object.fromEntries(
      this.all<{ key: string; value: string }>('SELECT key, value FROM school_settings WHERE school_id = ?', schoolId)
        .map((r) => [r.key, r.value]),
    );

  setSetting = (key: string, value: unknown, schoolId = 0) => {
    this.run(
      'INSERT INTO school_settings (school_id, key, value) VALUES (?, ?, ?) ON CONFLICT(school_id, key) DO UPDATE SET value = excluded.value',
      schoolId,
      key,
      String(value ?? ''),
    );
  };

  /** Append to the audit log. Every change in the system goes through here. */
  audit = (
    user: Pick<AuthUser, 'id' | 'username' | 'school_id'> | null | undefined,
    action: string,
    entity?: string | null,
    entityId?: number | null,
    details?: unknown,
  ) => {
    this.run(
      'INSERT INTO audit_log (school_id, user_id, username, action, entity, entity_id, details) VALUES (?, ?, ?, ?, ?, ?, ?)',
      user?.school_id ?? null,
      user?.id ?? null,
      user?.username ?? null,
      action,
      entity ?? null,
      entityId ?? null,
      details ? JSON.stringify(details).slice(0, 2000) : null,
    );
  };

  /** Write a consistent copy of the database to `file` (online backup). */
  backupTo(file: string) {
    this.connection.exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`);
  }
}
