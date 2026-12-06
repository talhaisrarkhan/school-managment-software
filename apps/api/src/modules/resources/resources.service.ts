import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, conflict, forbidden, notFound, type FieldErrors } from '../../common/errors.js';
import { STAFF_ROLES, type AuthUser } from '../../common/roles.js';
import { isDate } from '../../common/utils/dates.js';
import { int } from '../../common/utils/numbers.js';
import { PATTERNS, normaliseCnic, normalisePhone } from '../../common/utils/patterns.js';
import { createResourceDefinitions, LABEL_SQL } from './resource.definitions.js';
import type { ResourceDef } from './resource.types.js';

type Query = Record<string, string | undefined>;

const realFields = (def: ResourceDef) => def.fields.filter((fd) => !fd.virtual);
const canRead = (def: ResourceDef, u: AuthUser) => def.read.includes(u.role);
const canWrite = (def: ResourceDef, u: AuthUser) => !def.readOnly && def.write.includes(u.role);

/**
 * Generic, permission-aware, tenant-scoped CRUD for every module declared in resource.definitions.ts.
 * SQL identifiers only ever come from those server-side definitions; user input is always bound.
 */
@Injectable()
export class ResourcesService {
  readonly defs: Record<string, ResourceDef>;

  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {
    this.defs = createResourceDefinitions(db, access);
  }

  resource(key: string): ResourceDef {
    const def = Object.hasOwn(this.defs, key) ? this.defs[key] : undefined;
    if (!def) throw notFound('Unknown module.');
    return def;
  }

  /** Field definitions for every module this user may open (drives forms and tables in the apps). */
  meta(user: AuthUser) {
    const resources: Record<string, unknown> = {};
    for (const def of Object.values(this.defs)) {
      if (!canRead(def, user)) continue;
      resources[def.key] = {
        key: def.key, label: def.label, singular: def.singular,
        fields: def.fields.map((fd) => ({ ...fd })),
        extraCols: (def.extraCols || []).map(({ name, label }) => ({ name, label })),
        filters: def.filters || [], canWrite: canWrite(def, user), readOnly: !!def.readOnly,
      };
    }
    return { resources };
  }

  /** Lookup options for dropdowns (staff only, strictly scoped to the caller's school). */
  options(user: AuthUser, key: string, query: Query) {
    if (!STAFF_ROLES.includes(user.role)) throw forbidden();
    const sid = this.access.schoolId(user);
    const def = this.resource(key);
    const scope = def.scope?.(user);
    const parts = ['r.school_id = ?'];
    const params: unknown[] = [sid];
    if (scope?.where) { parts.push(`(${scope.where.replace(/\bt\./g, 'r.')})`); params.push(...(scope.params || [])); }
    const names = new Set(realFields(def).map((fd) => fd.name));
    for (const [k, v] of Object.entries(query)) {
      if (names.has(k) && v !== '' && v != null) { parts.push(`r.${k} = ?`); params.push(v); }
    }
    if (def.key === 'students' && !query.status) parts.push("r.status = 'Active'");
    if (def.key === 'staff' && !query.status) parts.push("r.status IN ('Active','On Leave')");
    const label = LABEL_SQL[def.key] || 'r.id';
    const q = String(query.q || '').trim();
    if (q) { parts.push(`(${label}) LIKE ?`); params.push(`%${q}%`); }
    const order = def.key === 'sections'
      ? '(SELECT c.sort_order FROM classes c WHERE c.id = r.class_id), r.name'
      : def.key === 'classes' ? 'r.sort_order' : 'label';
    const rows = this.db.all(`SELECT r.id, ${label} AS label FROM ${def.table} r WHERE ${parts.join(' AND ')} ORDER BY ${order} LIMIT 3000`, ...params);
    return { rows };
  }

  list(user: AuthUser, key: string, query: Query) {
    const def = this.readable(user, key);
    const { where, params } = this.whereFor(def, user, query);
    const pageSize = Math.min(int(query.pageSize, 25)!, def.pageMax || 2000);
    const page = Math.max(int(query.page, 1)!, 1);
    const sortable = new Set([...realFields(def).map((fd) => fd.name), ...(def.extraCols || []).map((e) => e.name)]);
    const sortCol = query.sort && sortable.has(query.sort) ? query.sort : null;
    const sort = sortCol
      ? `${def.extraCols?.some((e) => e.name === sortCol) ? '' : 't.'}${sortCol} ${query.dir === 'desc' ? 'DESC' : 'ASC'}`
      : def.orderBy || 't.id DESC';
    const total = this.db.num(`SELECT COUNT(*) AS n FROM ${def.table} t WHERE ${where}`, ...params);
    const rows = this.db.all(`${this.selectSql(def)} WHERE ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`, ...params, pageSize, (page - 1) * pageSize);
    return { rows, total, page, pageSize };
  }

  findOne(user: AuthUser, key: string, id: number | null) {
    const def = this.readable(user, key);
    const row = this.loadOne(def, user, id);
    if (!row) throw notFound();
    return row;
  }

  create(user: AuthUser, key: string, body: Row) {
    const def = this.writable(user, key);
    const sid = this.access.schoolId(user);
    const row = this.coerce(def, body || {}, null);
    row.school_id = sid;
    this.assertRefsBelongToSchool(def, row, sid);
    const id = this.db.tx(() => {
      def.beforeSave?.(row, user, null);
      def.validate?.(row);
      const newId = this.db.insert(def.table, this.pick(def, row));
      this.runAfter(def, { ...row, id: newId }, user);
      this.db.audit(user, 'create', def.key, newId, def.key === 'users' ? { username: row.username, role: row.role } : undefined);
      return newId;
    });
    return this.loadOne(def, user, id);
  }

  update(user: AuthUser, key: string, id: number | null, body: Row) {
    const def = this.writable(user, key);
    const sid = this.access.schoolId(user);
    const existing = this.db.get(`SELECT * FROM ${def.table} WHERE id = ? AND school_id = ?`, id, sid);
    if (!existing || !this.loadOne(def, user, id)) throw notFound();
    const row = this.coerce(def, body || {}, existing);
    row.school_id = sid;
    this.assertRefsBelongToSchool(def, row, sid);
    this.db.tx(() => {
      def.beforeSave?.(row, user, existing);
      def.validate?.({ ...existing, ...row, id });
      const data = this.pick(def, row);
      delete data.school_id; // school_id is immutable once created
      const cols = Object.keys(data);
      if (cols.length) this.db.run(`UPDATE ${def.table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND school_id = ?`, ...cols.map((c) => data[c]), id, sid);
      this.runAfter(def, { ...existing, ...row, id }, user);
      this.db.audit(user, 'update', def.key, id, def.key === 'users'
        ? { fields: cols.filter((c) => c !== 'password_hash'), passwordChanged: cols.includes('password_hash') }
        : { fields: cols });
    });
    return this.loadOne(def, user, id);
  }

  remove(user: AuthUser, key: string, id: number | null) {
    const def = this.writable(user, key);
    const sid = this.access.schoolId(user);
    const existing = this.db.get(`SELECT * FROM ${def.table} WHERE id = ? AND school_id = ?`, id, sid);
    if (!existing || !this.loadOne(def, user, id)) throw notFound();
    for (const check of def.inUse || []) {
      const n = this.db.num(check.sql, id);
      if (n > 0) throw conflict(`Cannot delete: ${n} ${check.label} linked to this ${def.singular.toLowerCase()}.`);
    }
    def.beforeDelete?.(existing, user);
    this.db.tx(() => {
      this.db.run(`DELETE FROM ${def.table} WHERE id = ? AND school_id = ?`, id, sid);
      this.db.audit(user, 'delete', def.key, id);
    });
    return { ok: true };
  }

  /** Coerce and validate a request body against the field list. Returns only known fields. */
  coerce(def: ResourceDef, body: Row, existing: Row | null): Row {
    const row: Row = {};
    const errors: FieldErrors = {};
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
          case 'time': if (!/^\d{2}:\d{2}(:\d{2})?$/.test(String(v))) errors[fd.name] = `${fd.label} must be a time like 08:00`; break;
          case 'select': if (fd.options && !fd.options.includes(v)) errors[fd.name] = `${fd.label} has an invalid value`; break;
          case 'ref': { const id = int(v); if (!id) errors[fd.name] = `${fd.label} is invalid`; v = id; break; }
          case 'cnic': v = normaliseCnic(v); if (!PATTERNS.cnic.re.test(v)) errors[fd.name] = PATTERNS.cnic.hint; break;
          case 'phone': v = normalisePhone(v); if (!PATTERNS.phone.re.test(v)) errors[fd.name] = PATTERNS.phone.hint; break;
          case 'email': if (!PATTERNS.email.re.test(String(v))) errors[fd.name] = PATTERNS.email.hint; break;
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

  // ── internals ──

  private assertRefsBelongToSchool(def: ResourceDef, row: Row, schoolId: number) {
    for (const fd of realFields(def)) {
      if (fd.type !== 'ref' || !fd.ref || row[fd.name] == null) continue;
      const refDef = this.defs[fd.ref];
      if (!refDef) continue;
      const exists = this.db.get(`SELECT 1 FROM ${refDef.table} WHERE id = ? AND school_id = ?`, row[fd.name], schoolId);
      if (!exists) throw bad(`Selected ${fd.label.toLowerCase()} was not found in your institution.`, { [fd.name]: 'Invalid selection' });
    }
  }

  private readable(user: AuthUser, key: string) {
    const def = this.resource(key);
    if (!canRead(def, user)) throw forbidden();
    return def;
  }

  private writable(user: AuthUser, key: string) {
    const def = this.resource(key);
    if (!canWrite(def, user)) throw forbidden();
    return def;
  }

  /** Keep only real columns (plus server-managed hidden columns and school_id). */
  private pick(def: ResourceDef, row: Row): Row {
    const allowed = new Set([...realFields(def).map((fd) => fd.name), ...(def.hiddenCols || []), 'school_id']);
    return Object.fromEntries(Object.entries(row).filter(([c]) => allowed.has(c)));
  }

  private selectSql(def: ResourceDef) {
    const cols = ['t.id', ...realFields(def).map((fd) => `t.${fd.name}`)];
    for (const fd of realFields(def)) {
      if (fd.type === 'ref' && fd.ref) {
        const refDef = this.defs[fd.ref];
        cols.push(`(SELECT ${LABEL_SQL[fd.ref] || 'r.id'} FROM ${refDef.table} r WHERE r.id = t.${fd.name}) AS ${fd.name}__label`);
      }
    }
    for (const ec of def.extraCols || []) cols.push(`${ec.sql} AS ${ec.name}`);
    return `SELECT ${cols.join(', ')} FROM ${def.table} t`;
  }

  private whereFor(def: ResourceDef, user: AuthUser, query: Query) {
    const parts = ['1=1'];
    const params: unknown[] = [];

    if (!(user.role === 'superadmin' && def.key === 'audit_log')) {
      parts.push('t.school_id = ?');
      params.push(this.access.schoolId(user));
    }

    const scope = def.scope?.(user);
    if (scope?.where) { parts.push(`(${scope.where})`); params.push(...(scope.params || [])); }

    const q = String(query.q || '').trim();
    if (q) {
      const searchable = def.search
        || realFields(def).filter((fd) => ['text', 'phone', 'cnic', 'email'].includes(fd.type)).map((fd) => fd.name).slice(0, 4);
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

  private loadOne(def: ResourceDef, user: AuthUser, id: number | null) {
    const { where, params } = this.whereFor(def, user, {});
    return this.db.get(`${this.selectSql(def)} WHERE ${where} AND t.id = ?`, ...params, id);
  }

  private runAfter(def: ResourceDef, row: Row, user: AuthUser) {
    for (const [sql, ...params] of def.afterSave?.(row, user) || []) this.db.run(sql, ...params);
  }
}
