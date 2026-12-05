import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate, get } from './db.js';
import { authenticate } from './auth.js';
import { HttpError } from './util.js';
import crud from './crud.js';
import { publicRouter, router as authRouter } from './routes/auth.js';
import dashboard from './routes/dashboard.js';
import students from './routes/students.js';
import attendance from './routes/attendance.js';
import exams from './routes/exams.js';
import fees from './routes/fees.js';
import payroll from './routes/payroll.js';
import library from './routes/library.js';
import comm from './routes/comm.js';
import portal from './routes/portal.js';
import reports from './routes/reports.js';

migrate();
if (!get('SELECT 1 FROM users LIMIT 1')) {
  console.log('Database is empty — run "npm run seed" to load demo data and logins.');
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
// The API uses bearer tokens (no cookies), so allowing the web app, the
// Capacitor iOS/Android shells (capacitor://localhost, http://localhost) and LAN
// devices to call it does not expose ambient credentials.
app.use(cors({ origin: true, maxAge: 600 }));
app.use(express.json({ limit: '2mb' }));
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  next();
});

const api = express.Router();
api.use(publicRouter);
api.use(authRouter); // applies authenticate to everything below
api.use(crud);
api.use(dashboard);
api.use(students);
api.use(attendance);
api.use(exams);
api.use(fees);
api.use(payroll);
api.use(library);
api.use(comm);
api.use(portal);
api.use(reports);
api.use((_req, _res, next) => next(new HttpError(404, 'Unknown API endpoint.')));
app.use('/api', api);

// Serve the built web app (web/dist) with SPA fallback.
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = process.env.WEB_DIST || path.join(here, '..', '..', 'web', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => res.type('text').send('Taleem360 API is running. Build the web app with "npm run build" to serve the portal here.'));
}

// Errors → JSON with a friendly message.
app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  const msg = String(err?.message || '');
  const unique = msg.match(/UNIQUE constraint failed: (\w+)\.(\w+)/);
  if (unique) {
    const field = unique[2].replaceAll('_', ' ');
    return res.status(409).json({ error: `A record with this ${field} already exists.`, details: { [unique[2]]: 'Already in use' } });
  }
  if (msg.includes('FOREIGN KEY constraint failed')) return res.status(409).json({ error: 'This record is linked to other records and cannot be changed this way.' });
  if (msg.includes('CHECK constraint failed')) return res.status(400).json({ error: 'One of the values is not allowed.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

const PORT = Number(process.env.PORT || 5050);
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`\n  Taleem360 is running`);
  console.log(`  ➜  Local:   http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs || []) if (a.family === 'IPv4' && !a.internal) console.log(`  ➜  Network: http://${a.address}:${PORT}  (use this in the mobile app)`);
    }
  } else {
    console.log('  ➜  Phones on your Wi-Fi: start with HOST=0.0.0.0 (npm run start:lan)');
  }
  console.log('');
});
