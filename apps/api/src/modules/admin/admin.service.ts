import { Injectable } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { bad, notFound } from '../../common/errors.js';
import type { AuthUser, Role } from '../../common/roles.js';
import { hashPassword, randomPassword } from '../../common/utils/passwords.js';

export const SETTING_KEYS = ['school_name', 'school_short', 'urdu_name', 'tagline', 'address', 'city', 'phone', 'email', 'website',
  'principal_name', 'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no',
  'bank_branch', 'late_fee', 'fee_due_day', 'library_fine_per_day', 'lost_book_fine', 'eobi_employee_share',
  'sms_signature', 'currency', 'school_start_time', 'school_end_time', 'kuickpay_prefix', 'late_fee_cap_percent',
  'grading_scheme_school', 'grading_scheme_ug', 'income_tax_slabs', 'demo_mode'] as const;

export type LoginType = 'students' | 'parents' | 'staff';

const ROLE_FOR_DESIGNATION: Record<string, Role> = {
  Principal: 'principal', Accountant: 'accountant', Librarian: 'librarian', Receptionist: 'receptionist',
  'Transport Manager': 'transport', 'Hostel Warden': 'warden',
};

@Injectable()
export class AdminService {
  constructor(private readonly db: DatabaseService) {}

  getSettings() {
    const s = this.db.allSettings();
    return Object.fromEntries(SETTING_KEYS.map((k) => [k, s[k] ?? '']));
  }

  updateSettings(user: AuthUser, body: Row) {
    this.db.tx(() => {
      if (body.income_tax_slabs) {
        let slabs: unknown;
        try { slabs = JSON.parse(body.income_tax_slabs); } catch { throw bad('Income tax slabs must be valid JSON.', { income_tax_slabs: 'Invalid JSON' }); }
        if (!Array.isArray(slabs) || slabs.some((r) => typeof r !== 'object' || !r || !('upto' in r) || !('fixed' in r) || !('rate' in r))) {
          throw bad('Each tax slab needs upto, fixed and rate.', { income_tax_slabs: 'Each slab needs upto, fixed, rate' });
        }
      }
      for (const k of SETTING_KEYS) {
        if (k in body) this.db.setSetting(k, String(body[k] ?? '').slice(0, k === 'income_tax_slabs' ? 4000 : 500));
      }
      this.db.audit(user, 'update', 'settings', null, { keys: Object.keys(body).filter((k) => (SETTING_KEYS as readonly string[]).includes(k)) });
    });
    return { ok: true };
  }

  resetPassword(admin: AuthUser, id: number, requested?: string) {
    const u = this.db.get('SELECT id, username FROM users WHERE id = ?', id);
    if (!u) throw notFound();
    const password = requested ? String(requested) : randomPassword();
    if (password.length < 6) throw bad('Password must be at least 6 characters.');
    this.db.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(password), u.id);
    this.db.audit(admin, 'reset-password', 'users', u.id);
    return { username: u.username, password };
  }

  /** Create portal logins for every student / parent / staff member who has none yet. */
  generateLogins(admin: AuthUser, type: LoginType) {
    const { all, get, insert } = this.db;
    const created: { name: string; username: string; password: string; role: Role }[] = [];
    const add = (row: Row & { username: string; role: Role }, name: string) => {
      if (get('SELECT 1 FROM users WHERE username = ?', row.username)) return;
      const password = randomPassword();
      insert('users', { ...row, password_hash: hashPassword(password) });
      created.push({ name, username: row.username, password, role: row.role });
    };
    this.db.tx(() => {
      if (type === 'students') {
        for (const s of all("SELECT s.id, s.admission_no, s.name, s.phone FROM students s WHERE s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.student_id = s.id)")) {
          add({ username: s.admission_no.toLowerCase(), role: 'student', full_name: s.name, phone: s.phone, student_id: s.id }, s.name);
        }
      } else if (type === 'parents') {
        for (const p of all('SELECT p.* FROM parents p WHERE p.father_cnic IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users u WHERE u.parent_id = p.id)')) {
          add({ username: p.father_cnic.replace(/\D/g, ''), role: 'parent', full_name: p.father_name, phone: p.father_phone, email: p.email, parent_id: p.id }, p.father_name);
        }
      } else {
        for (const s of all("SELECT * FROM staff s WHERE s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.staff_id = s.id)")) {
          const role = ROLE_FOR_DESIGNATION[s.designation] || (s.staff_type === 'Teaching' ? 'teacher' : null);
          if (role) add({ username: s.employee_no.toLowerCase(), role, full_name: s.name, phone: s.phone, email: s.email, staff_id: s.id }, s.name);
        }
      }
      this.db.audit(admin, 'generate-logins', 'users', null, { type, count: created.length });
    });
    return { created };
  }

  /** Write a consistent copy of the database into DATA_DIR/backups and return its path. */
  createBackup(admin: AuthUser) {
    const dir = path.join(this.db.dataDir, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const name = `taleem360-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    const file = path.join(dir, name);
    this.db.backupTo(file);
    this.db.audit(admin, 'backup', 'system', null, { file: name });
    return { file, name };
  }
}
