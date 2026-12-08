// Runs every API test file against a real PostgreSQL server, each in a fresh database of its own.
// Usage: TEST_DATABASE_URL=postgresql://user:pass@host:5432/postgres npm run test:postgres
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import pg from 'pg';

const admin = process.env.TEST_DATABASE_URL;
if (!admin) {
  console.error('Set TEST_DATABASE_URL to a PostgreSQL server where this user may create databases.');
  process.exit(2);
}
const files = fs.readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.mjs')).sort();
let failed = 0;
for (const file of files) {
  const name = `taleem360_test_${file.replace(/\W+/g, '_')}_${process.pid}`;
  const client = new pg.Client({ connectionString: admin });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS ${name}`);
  await client.query(`CREATE DATABASE ${name}`);
  const url = new URL(admin);
  url.pathname = `/${name}`;
  const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--test', `test/${file}`], {
    stdio: 'inherit', env: { ...process.env, DATABASE_URL: url.toString() },
  });
  if (r.status !== 0) failed++;
  await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await client.end();
}
process.exit(failed ? 1 : 0);
