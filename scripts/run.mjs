// Runs the API and the web portal together: `node scripts/run.mjs dev|start [--lan]`.
// --lan binds the API to every network interface so phones on the same Wi-Fi can reach it.
// Output is prefixed per app; Ctrl+C (or either app exiting) stops both.
import { spawn } from 'node:child_process';

const mode = process.argv[2] === 'start' ? 'start' : 'dev';
const lan = process.argv.includes('--lan');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const apps = [['api', 'apps/api', '\x1b[35m'], ['web', 'apps/web', '\x1b[36m']];
const children = [];

function stopAll(code = 0) {
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM');
  process.exitCode = code;
}

for (const [name, dir, color] of apps) {
  const child = spawn(npm, ['run', mode, '--prefix', dir], { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32', env: { ...process.env, ...(lan && name === 'api' ? { HOST: '0.0.0.0' } : {}) } });
  const tag = `${color}[${name}]\x1b[0m `;
  const pipe = (stream, out) => stream.on('data', (buf) => out.write(buf.toString().replace(/^(?=.)/gm, tag)));
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => { console.log(`${tag}exited (${code ?? 'signal'})`); stopAll(code ?? 0); });
  children.push(child);
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
console.log(`Taleem360 ${mode}: web http://localhost:3000  ·  api http://127.0.0.1:5050/api`);
