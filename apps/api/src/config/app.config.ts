import { registerAs } from '@nestjs/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  dataDir: string;
  /** PostgreSQL connection string (Neon in production). Unset: embedded PostgreSQL in DATA_DIR/pgdata. */
  databaseUrl?: string;
  jwtSecret: string;
  tokenTtl: string;
  corsOrigins: string[];
  /** Express 'trust proxy' value: 'loopback' locally; a hop count (e.g. 2) behind Vercel → Railway. */
  trustProxy: string | number;
  isProduction: boolean;
}

/**
 * A per-install signing secret is generated once and kept beside the database,
 * so sign-ins survive restarts without a hard-coded key in the source.
 */
function loadSecret(dataDir: string): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(dataDir, '.jwt-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

/** Folder holding the embedded database (when DATABASE_URL is unset), backups and the signing secret (DATA_DIR, default apps/api/data). */
export function resolveDataDir(): string {
  return path.resolve(process.env.DATA_DIR || path.join(import.meta.dirname, '..', '..', 'data'));
}

export const appConfig = registerAs('app', (): AppConfig => {
  const dataDir = resolveDataDir();
  fs.mkdirSync(dataDir, { recursive: true });
  return {
    port: Number(process.env.PORT || 5050),
    host: process.env.HOST || '127.0.0.1',
    dataDir,
    databaseUrl: process.env.DATABASE_URL?.trim() || undefined,
    jwtSecret: loadSecret(dataDir),
    tokenTtl: process.env.TOKEN_TTL || '12h',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: /^\d+$/.test(process.env.TRUST_PROXY || '') ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY || 'loopback',
    isProduction: process.env.NODE_ENV === 'production',
  };
});
