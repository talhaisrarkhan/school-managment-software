/**
 * The two ways the API reaches PostgreSQL, behind one small interface:
 *  - DATABASE_URL set   → a connection pool to that server (Neon in production, any PostgreSQL 14+ works);
 *  - DATABASE_URL unset → PGlite, PostgreSQL compiled to WebAssembly, stored in DATA_DIR/pgdata
 *                          ('memory://' for throw-away databases in tests). One computer needs no database server.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface QueryResult {
  rows: Record<string, any>[];
  rowCount: number;
}

export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
}

export interface Driver extends Queryable {
  readonly kind: 'postgres' | 'pglite';
  /** Run several statements (no parameters), e.g. the schema file. */
  exec(sql: string): Promise<void>;
  /** BEGIN … COMMIT on one connection; ROLLBACK when fn throws. */
  transaction<T>(fn: (client: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// COUNT/SUM return bigint and money columns are NUMERIC: both are read as JavaScript numbers.
const INT8 = 20;
const NUMERIC = 1700;
const toNumber = (v: string) => (v === null ? null : Number(v));

export async function openDriver(databaseUrl: string | undefined, dataDir: string): Promise<Driver> {
  // Render's disk is temporary: an embedded database there would lose every change at the next restart.
  if (!databaseUrl && process.env.RENDER) {
    throw new Error('DATABASE_URL is not set. On Render the data must live in PostgreSQL (Neon); add DATABASE_URL to the service.');
  }
  return databaseUrl && !databaseUrl.startsWith('memory://') && !databaseUrl.startsWith('pglite:')
    ? await openPostgres(databaseUrl)
    : await openPglite(databaseUrl, dataDir);
}

/** sslmode=require (Neon's default) already means a verified TLS connection in `pg`; say so explicitly to keep that. */
export function withStrictSsl(url: string): string {
  try {
    const u = new URL(url);
    if (['require', 'prefer', 'verify-ca'].includes(u.searchParams.get('sslmode') || '') && !u.searchParams.has('uselibpqcompat')) {
      u.searchParams.set('sslmode', 'verify-full');
    }
    return u.toString();
  } catch {
    return url;
  }
}

async function openPostgres(rawUrl: string): Promise<Driver> {
  const url = withStrictSsl(rawUrl);
  const { default: pg } = await import('pg');
  const types = {
    getTypeParser: (oid: number, format?: any) =>
      oid === INT8 || oid === NUMERIC ? toNumber : pg.types.getTypeParser(oid, format),
  };
  const pool = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE) || 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000, // Neon wakes a suspended compute in a few seconds
    types,
    // No startup `options`: Neon's pooled endpoint (PgBouncer) refuses them. Notices are not shown anyway.
  });
  pool.on('error', () => { /* a dropped idle connection is replaced on the next query */ });
  const query = async (sql: string, params: unknown[] = []) => {
    const r = await pool.query(sql, params);
    return { rows: r.rows, rowCount: r.rowCount ?? 0 };
  };
  await query('SELECT 1');
  return {
    kind: 'postgres',
    query,
    exec: async (sql) => { await pool.query(sql); },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({
          query: async (sql, params = []) => {
            const r = await client.query(sql, params as any[]);
            return { rows: r.rows, rowCount: r.rowCount ?? 0 };
          },
        });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function openPglite(url: string | undefined, dataDir: string): Promise<Driver> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { citext } = await import('@electric-sql/pglite/contrib/citext');
  let where: string;
  if (url?.startsWith('memory://')) where = 'memory://';
  else {
    where = url?.startsWith('pglite:') ? url.slice('pglite:'.length) : path.join(dataDir, 'pgdata');
    fs.mkdirSync(where, { recursive: true });
  }
  const db = await PGlite.create(where, { extensions: { citext }, parsers: { [INT8]: toNumber, [NUMERIC]: toNumber } });
  await db.exec('SET client_min_messages = warning');
  const wrap = (q: { query: typeof db.query }): Queryable => ({
    query: async (sql, params = []) => {
      const r = await q.query(sql, params as any[]);
      return { rows: r.rows as Record<string, any>[], rowCount: r.affectedRows ?? r.rows.length };
    },
  });
  return {
    kind: 'pglite',
    ...wrap(db),
    exec: async (sql) => { await db.exec(sql); },
    transaction: (fn) => db.transaction((tx) => fn(wrap(tx))),
    close: () => db.close(),
  };
}
