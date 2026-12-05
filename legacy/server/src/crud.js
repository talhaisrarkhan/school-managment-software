// Generic, permission-aware CRUD for every resource in resources.js.
import { Router } from 'express';
import { all, get, run, tx, audit } from './db.js';
import { RESOURCES, LABEL_SQL } from './resources.js';
import { STAFF_ROLES } from './auth.js';
import { HttpError, bad, forbidden, notFound, isDate, PATTERNS, int } from './util.js';

const router = Router();

const canRead = (def, u) => def.read.includes(u.role);
const canWrite = (def, u) => !def.readOnly && def.write.includes(u.role);

function resource(key) {
  const def = RESOURCES[key];
  if (!def) throw notFound('Unknown module.');
  return def;
}

const realFields = (def) => def.fields.filter((fd) => !fd.virtual);

function selectSql(def) {
  const cols = ['t.id', ...realFields(def).map((fd) => `t.${fd.name}`)];
  for (const fd of def.fields) {
    if (fd.type === 'ref' && !fd.virtual) {
      const refDef = RESOURCES[fd.ref];
      cols.push(`(SELECT ${LABEL_SQL[fd.ref]} FROM ${refDef.table} r WHERE r.id = t.${fd.name}) AS ${fd.name}__label`);
    }
  }
  for (const ec of def.extraCols || []) cols.push(`${ec.sql} AS ${ec.name}`);
  return `SELECT ${cols.join(', ')} FROM ${def.table} t`;
}

function whereFor(def, user, query) {
  const parts = ['1=1'];
  const params = [];
  const scope = def.scope?.(user);
  if (scope?.where) { parts.push(`(${scope.where})`); params.push(...(scope.params || [])); }

  const q = String(query.q || '').trim();
  if (q) {
    const searchable = def.search || realFields(def).filter((fd) => ['text', 'phone', 'cnic', 'email'].includes(fd.type)).map((fd) => fd.name).slice(0, 4);
    if (searchable.length) {
      parts.push(`(${searchable.map((c) => `t.${c} LIKE ?`).join(' OR ')})`);
      searchable.forEach(() => params.push(`%${q}%`));
    }
  }
  const names = new Set(realFields(def).map((fd) => fd.name));
  for (const [k, v] of Object.entries(query)) {
    if (!k.startsWith('f_')) continue;
    const col = k.slice(2);
    if (!names.has(col) || v === '' || v == null) continue;
    if (v === '__null') parts.push(`t.${col} IS NULL`);
    else { parts.push(`t.${col} = ?`); params.push(v); }
  }
  return { where: parts.join(' AND '), params };
}

function normaliseCnic(v) {
  const d = String(v).replace(/\D/g, '');
  return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(v).trim();
}
function normalisePhone(v) {
  let d = String(v).replace(/[^\d+]/g, '');
  if (d.startsWith('+92')) d = `0${d.slice(3)}`;
  if (d.startsWith('92') && d.length === 12) d = `0${d.slice(2)}`;
  return /^03\d{9}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : String(v).trim();
}

/** Coerce + validate request body against the field list. Returns only known columns. */
export function coerce(def, body, existing) {
  const row = {};
  const errors = {};
  for (const fd of def.fields) {
    if (fd.readonly) continue;
    if (!(fd.name in body)) {
      if (!existing && fd.required && fd.type !== 'bool') errors[fd.name] = `${fd.label} is required`;
      continue;
    }
    let v = body[fd.name];
    if (typeof v === 'string') v = v.trim();
    if (v === '' || v === undefined) v = null;

    if (v !== null) {
      switch (fd.type) {
        case 'number': case 'money': {
          const n = Number(v);
          if (!Number.isFinite(n)) { errors[fd.name] = `${fd.label} must be a number`; break; }
          if (fd.min != null && n < fd.min) errors[fd.name] = `${fd.label} must be at least ${fd.min}`;
          if (fd.max != null && n > fd.max) errors[fd.name] = `${fd.label} must be at most ${fd.max}`;
          v = n; break;
        }
        case 'bool': v = v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0; break;
        case 'date': if (!isDate(v)) errors[fd.name] = `${fd.label} must be a valid date`; break;
        case 'time': if (!/^\d{2}:\d{2}(:\d{2})?$/.test(v)) errors[fd.name] = `${fd.label} must be a time like 08:00`; break;
        case 'select': if (fd.options && !fd.options.includes(v)) errors[fd.name] = `${fd.label} has an invalid value`; break;
        case 'ref': { const id = int(v); if (!id) errors[fd.name] = `${fd.label} is invalid`; v = id; break; }
        case 'cnic': v = normaliseCnic(v); if (!PATTERNS.cnic.re.test(v)) errors[fd.name] = PATTERNS.cnic.hint; break;
        case 'phone': v = normalisePhone(v); if (!PATTERNS.phone.re.test(v)) errors[fd.name] = PATTERNS.phone.hint; break;
        case 'email': if (!PATTERNS.email.re.test(v)) errors[fd.name] = PATTERNS.email.hint; break;
        default: v = String(v).slice(0, 4000);
      }
    }
    if (v === null && fd.type === 'bool') v = 0;
    if (v === null && fd.required) errors[fd.name] = `${fd.label} is required`;
    row[fd.name] = v;
  }
  if (Object.keys(errors).length) throw bad('Please correct the highlighted fields.', errors);
  return row;
}

function writableCols(def) {
  return new Set([...realFields(def).map((fd) => fd.name), ...(def.hiddenCols || [])]);
}

function runAfter(def, row) {
  const stmts = def.afterSave?.(row) || [];
  for (const [sql, ...params] of stmts) run(sql, ...params);
}

function loadOne(def, user, id) {
  const { where, params } = whereFor(def, user, {});
  return get(`${selectSql(def)} WHERE ${where} AND t.id = ?`, ...params, id);
}

// ── Meta: field definitions for every module this user can open ──
router.get('/meta', (req, res) => {
  const out = {};
  for (const def of Object.values(RESOURCES)) {
    if (!canRead(def, req.user)) continue;
    out[def.key] = {
      key: def.key, label: def.label, singular: def.singular,
      fields: def.fields.map(({ ...fd }) => fd),
      extraCols: (def.extraCols || []).map(({ name, label }) => ({ name, label })),
      filters: def.filters || [], canWrite: canWrite(def, req.user), readOnly: !!def.readOnly,
    };
  }
  res.json({ resources: out });
});

// ── Lookup options for dropdowns (staff only) ──
router.get('/options/:res', (req, res) => {
  if (!STAFF_ROLES.includes(req.user.role)) throw forbidden();
  const def = resource(req.params.res);
  const scope = def.scope?.(req.user);
  const parts = ['1=1'];
  const params = [];
  if (scope?.where) parts.push(`(${scope.where.replace(/\bt\./g, 'r.')})`);
  const names = new Set(realFields(def).map((fd) => fd.name));
  for (const [k, v] of Object.entries(req.query)) {
    if (names.has(k) && v !== '') { parts.push(`r.${k} = ?`); params.push(v); }
  }
  if (def.key === 'students' && !req.query.status) parts.push("r.status = 'Active'");
  if (def.key === 'staff' && !req.query.status) parts.push("r.status IN ('Active','On Leave')");
  const q = String(req.query.q || '').trim();
  if (q) { parts.push(`(${LABEL_SQL[def.key]}) LIKE ?`); params.push(`%${q}%`); }
  const order = def.key === 'sections'
    ? '(SELECT c.sort_order FROM classes c WHERE c.id = r.class_id), r.name'
    : def.key === 'classes' ? 'r.sort_order' : 'label';
  const rows = all(
    `SELECT r.id, ${LABEL_SQL[def.key]} AS label FROM ${def.table} r WHERE ${parts.join(' AND ')} ORDER BY ${order} LIMIT 3000`,
    ...params,
  );
  res.json({ rows });
});

// ── List ──
router.get('/r/:res', (req, res) => {
  const def = resource(req.params.res);
  if (!canRead(def, req.user)) throw forbidden();
  const { where, params } = whereFor(def, req.user, req.query);
  const pageSize = Math.min(int(req.query.pageSize, 25), def.pageMax || 2000);
  const page = Math.max(int(req.query.page, 1), 1);
  const sortable = new Set([...realFields(def).map((fd) => fd.name), ...(def.extraCols || []).map((e) => e.name)]);
  const sort = sortable.has(req.query.sort) ? `${def.extraCols?.some((e) => e.name === req.query.sort) ? '' : 't.'}${req.query.sort} ${req.query.dir === 'desc' ? 'DESC' : 'ASC'}` : (def.orderBy || 't.id DESC');
  const total = get(`SELECT COUNT(*) AS n FROM ${def.table} t WHERE ${where}`, ...params).n;
  const rows = all(`${selectSql(def)} WHERE ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`, ...params, pageSize, (page - 1) * pageSize);
  res.json({ rows, total, page, pageSize });
});

router.get('/r/:res/:id', (req, res) => {
  const def = resource(req.params.res);
  if (!canRead(def, req.user)) throw forbidden();
  const row = loadOne(def, req.user, int(req.params.id));
  if (!row) throw notFound();
  res.json(row);
});

router.post('/r/:res', (req, res) => {
  const def = resource(req.params.res);
  if (!canWrite(def, req.user)) throw forbidden();
  const row = coerce(def, req.body || {}, null);
  const id = tx(() => {
    def.beforeSave?.(row, req.user, null);
    def.validate?.(row);
    const allowed = writableCols(def);
    const cols = Object.keys(row).filter((c) => allowed.has(c));
    const info = run(`INSERT INTO ${def.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, ...cols.map((c) => row[c]));
    const newId = Number(info.lastInsertRowid);
    runAfter(def, { ...row, id: newId });
    audit(req.user, 'create', def.key, newId, def.key === 'users' ? { username: row.username, role: row.role } : undefined);
    return newId;
  });
  res.status(201).json(loadOne(def, req.user, id));
});

router.put('/r/:res/:id', (req, res) => {
  const def = resource(req.params.res);
  if (!canWrite(def, req.user)) throw forbidden();
  const id = int(req.params.id);
  const existing = get(`SELECT * FROM ${def.table} WHERE id = ?`, id);
  if (!existing || !loadOne(def, req.user, id)) throw notFound();
  const row = coerce(def, req.body || {}, existing);
  tx(() => {
    def.beforeSave?.(row, req.user, existing);
    def.validate?.({ ...existing, ...row, id });
    const allowed = writableCols(def);
    const cols = Object.keys(row).filter((c) => allowed.has(c));
    if (cols.length) run(`UPDATE ${def.table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, ...cols.map((c) => row[c]), id);
    runAfter(def, { ...existing, ...row, id });
    audit(req.user, 'update', def.key, id, def.key === 'users' ? { fields: cols.filter((c) => c !== 'password_hash'), passwordChanged: cols.includes('password_hash') } : { fields: cols });
  });
  res.json(loadOne(def, req.user, id));
});

router.delete('/r/:res/:id', (req, res) => {
  const def = resource(req.params.res);
  if (!canWrite(def, req.user)) throw forbidden();
  const id = int(req.params.id);
  const existing = get(`SELECT * FROM ${def.table} WHERE id = ?`, id);
  if (!existing || !loadOne(def, req.user, id)) throw notFound();
  for (const check of def.inUse || []) {
    const n = get(check.sql, id)?.n || 0;
    if (n > 0) throw new HttpError(409, `Cannot delete: ${n} ${check.label} linked to this ${def.singular.toLowerCase()}.`);
  }
  def.beforeDelete?.(existing, req.user);
  tx(() => {
    run(`DELETE FROM ${def.table} WHERE id = ?`, id);
    audit(req.user, 'delete', def.key, id);
  });
  res.json({ ok: true });
});

export default router;
