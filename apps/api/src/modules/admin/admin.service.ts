import { Injectable } from '@nestjs/common';
import zlib from 'node:zlib';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, notFound } from '../../common/errors.js';
import type { AuthUser, Role } from '../../common/roles.js';
import { hashPassword, passwordProblem, randomPassword } from '../../common/utils/passwords.js';

export const SETTING_KEYS = [
  'school_name', 'school_short', 'urdu_name', 'tagline', 'address', 'city', 'phone', 'email', 'website',
  'principal_name', 'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no',
  'bank_branch', 'late_fee', 'fee_due_day', 'library_fine_per_day', 'lost_book_fine', 'eobi_employee_share',
  'sms_signature', 'currency', 'school_start_time', 'school_end_time', 'kuickpay_prefix', 'late_fee_cap_percent',
  'grading_scheme_school', 'grading_scheme_ug', 'income_tax_slabs', 'library_fines_on_challan',
] as const;

const SYNC_TO_SCHOOL: Record<string, string> = {
  school_name: 'name',
  school_short: 'short_name',
  tagline: 'tagline',
  address: 'address',
  city: 'city',
  phone: 'phone',
  email: 'email',
  website: 'website',
  principal_name: 'principal_name',
  established: 'established',
  affiliation: 'affiliation',
  emis_code: 'emis_code',
};

export type LoginType = 'students' | 'parents' | 'staff';

const ROLE_FOR_DESIGNATION: Record<string, Role> = {
  Principal: 'principal', Accountant: 'accountant', Librarian: 'librarian', Receptionist: 'receptionist',
  'Transport Manager': 'transport', 'Hostel Warden': 'warden',
};

@Injectable()
export class AdminService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  async getSettings(user: AuthUser) {
    const sid = this.access.schoolId(user);
    const s = await this.db.allSettings(sid);
    const info = await this.access.schoolInfo(sid);
    return Object.fromEntries(SETTING_KEYS.map((k) => [k, s[k] ?? info[k] ?? '']));
  }

  async updateSettings(user: AuthUser, body: Row) {
    const sid = this.access.schoolId(user);
    await this.db.tx(async () => {
      if (body.income_tax_slabs) {
        let slabs: unknown;
        try { slabs = JSON.parse(body.income_tax_slabs); } catch { throw bad('Income tax slabs must be valid JSON.', { income_tax_slabs: 'Invalid JSON' }); }
        if (!Array.isArray(slabs) || slabs.some((r) => typeof r !== 'object' || !r || !('upto' in r) || !('fixed' in r) || !('rate' in r))) {
          throw bad('Each tax slab needs upto, fixed and rate.', { income_tax_slabs: 'Each slab needs upto, fixed, rate' });
        }
      }
      const schoolUpdates: Row = {};
      for (const k of SETTING_KEYS) {
        if (k in body) {
          let val = String(body[k] ?? '').trim().slice(0, k === 'income_tax_slabs' ? 4000 : 500);
          if (k === 'website' && val) {
            // Shown as a link on the public marketplace: only plain http(s) URLs are accepted.
            if (/^(javascript|data|vbscript|file):/i.test(val.replace(/\s/g, ''))) throw bad('Enter a valid website address.', { website: 'Invalid URL' });
            if (!/^https?:\/\//i.test(val)) val = `https://${val}`;
            if (!/^https?:\/\/[^\s"'<>]+$/i.test(val)) throw bad('Enter a valid website address.', { website: 'Invalid URL' });
          }
          await this.db.setSetting(k, val, sid);
          if (SYNC_TO_SCHOOL[k]) schoolUpdates[SYNC_TO_SCHOOL[k]] = val || null;
        }
      }
      if (Object.keys(schoolUpdates).length) {
        const cols = Object.keys(schoolUpdates);
        await this.db.run(
          `UPDATE schools SET ${cols.map((c) => `${c} = ?`).join(', ')}, updated_at = local_now_text() WHERE id = ?`,
          ...cols.map((c) => schoolUpdates[c]),
          sid,
        );
      }
      await this.db.audit(user, 'update', 'settings', sid, { keys: Object.keys(body).filter((k) => (SETTING_KEYS as readonly string[]).includes(k)) });
    });
    return { ok: true };
  }

  async resetPassword(admin: AuthUser, id: number, requested?: string) {
    const sid = this.access.schoolId(admin);
    const u = await this.db.get("SELECT id, username FROM users WHERE id = ? AND school_id = ? AND role <> 'superadmin'", id, sid);
    if (!u) throw notFound('User not found in your institution.');
    const password = requested ? String(requested) : randomPassword();
    const problem = requested ? passwordProblem(password, u.username) : null;
    if (problem) throw bad(problem, { password: problem });
    // A reset also signs the user out on every device: whoever knew the old password loses access at once.
    await this.db.run('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', hashPassword(password), u.id);
    await this.db.audit(admin, 'reset-password', 'users', u.id);
    return { username: u.username, password };
  }

  /** Create portal logins for every student / parent / staff member in this school who has none yet. */
  async generateLogins(admin: AuthUser, type: LoginType) {
    const sid = this.access.schoolId(admin);
    const { all, get, insert } = this.db;
    const created: { name: string; username: string; password: string; role: Role }[] = [];
    const add = async (row: Row & { username: string; role: Role }, name: string) => {
      let uname = row.username;
      if (await get('SELECT 1 FROM users WHERE username = ?', uname)) {
        uname = `${row.username}.s${sid}`;
        if (await get('SELECT 1 FROM users WHERE username = ?', uname)) return;
      }
      const password = randomPassword();
      await insert('users', { ...row, username: uname, school_id: sid, password_hash: hashPassword(password) });
      created.push({ name, username: uname, password, role: row.role });
    };
    await this.db.tx(async () => {
      if (type === 'students') {
        for (const s of await all("SELECT s.id, s.admission_no, s.name, s.phone FROM students s WHERE s.school_id = ? AND s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.student_id = s.id)", sid)) {
          await add({ username: s.admission_no.toLowerCase(), role: 'student', full_name: s.name, phone: s.phone, student_id: s.id }, s.name);
        }
      } else if (type === 'parents') {
        for (const p of await all('SELECT p.* FROM parents p WHERE p.school_id = ? AND p.father_cnic IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users u WHERE u.parent_id = p.id)', sid)) {
          await add({ username: p.father_cnic.replace(/\D/g, ''), role: 'parent', full_name: p.father_name, phone: p.father_phone, email: p.email, parent_id: p.id }, p.father_name);
        }
      } else {
        for (const s of await all("SELECT * FROM staff s WHERE s.school_id = ? AND s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.staff_id = s.id)", sid)) {
          const role = ROLE_FOR_DESIGNATION[s.designation] || (s.staff_type === 'Teaching' ? 'teacher' : null);
          if (role) await add({ username: s.employee_no.toLowerCase(), role, full_name: s.name, phone: s.phone, email: s.email, staff_id: s.id }, s.name);
        }
      }
      await this.db.audit(admin, 'generate-logins', 'users', sid, { type, count: created.length });
    });
    return { created };
  }

  /**
   * A consistent copy of every table as gzip-compressed JSON (superadmin only):
   * { format: 'taleem360-backup', version: 1, created_at, tables: { name: rows[] } }. Nothing is kept on the server.
   */
  async createBackup(superadmin: AuthUser) {
    const tables = await this.db.dumpAll();
    const created_at = new Date().toISOString();
    const data = zlib.gzipSync(JSON.stringify({ format: 'taleem360-backup', version: 1, created_at, tables }));
    const name = `taleem360-backup-${created_at.replace(/[:.]/g, '-')}.json.gz`;
    await this.db.audit(superadmin, 'backup', 'system', null, { file: name, tables: Object.keys(tables).length });
    return { data, name };
  }
}
