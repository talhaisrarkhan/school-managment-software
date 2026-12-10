import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../../database/database.service.js';
import { AccessService, STUDENT_SQL } from '../access/access.service.js';
import { AppException, bad } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { checkPassword, hashPassword, passwordProblem } from '../../common/utils/passwords.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import type { ChangePasswordDto, LoginDto } from './auth.schemas.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: AccessService,
    private readonly jwt: JwtService,
    private readonly attempts: LoginAttemptsService,
  ) {}

  async login({ username, password }: LoginDto, ip: string) {
    const key = `${username.toLowerCase()}|${ip}`;
    this.attempts.assertNotLocked(key);
    const user = await this.db.get('SELECT * FROM users WHERE username = ?', username);
    if (!user) {
      // A school that registered but is not approved yet has no user row. Its applicant may learn
      // the registration status, but only after proving the password chosen at signup.
      const application = await this.db.get(
        "SELECT name, status, rejection_reason, pending_password_hash FROM schools WHERE LOWER(admin_username) = LOWER(?) AND status IN ('Pending','Rejected') ORDER BY id DESC LIMIT 1",
        username,
      );
      if (application?.pending_password_hash && checkPassword(password, application.pending_password_hash)) {
        this.attempts.clear(key);
        if (application.status === 'Pending') {
          throw new AppException(403, `Registration for "${application.name}" is awaiting approval. You can sign in once it is approved.`);
        }
        const why = application.rejection_reason ? ` Reason: ${application.rejection_reason}` : '';
        throw new AppException(403, `Registration for "${application.name}" was declined.${why}`);
      }
      this.attempts.recordFailure(key);
      throw new AppException(401, 'Incorrect username or password.');
    }
    if (!checkPassword(password, user.password_hash)) {
      this.attempts.recordFailure(key);
      throw new AppException(401, 'Incorrect username or password.');
    }
    if (user.school_id) {
      const school = await this.db.get('SELECT name, status, rejection_reason FROM schools WHERE id = ?', user.school_id);
      if (school && school.status !== 'Approved') {
        throw new AppException(403, `Access for "${school.name}" is currently ${school.status.toLowerCase()}. Please contact the platform Superadmin.`);
      }
    }
    if (!user.active) throw new AppException(403, 'This account has been disabled. Please contact the school office.');
    this.attempts.clear(key);
    await this.db.run("UPDATE users SET last_login = local_now_text() WHERE id = ?", user.id);
    await this.db.audit(user, 'login', 'users', user.id);
    const { password_hash: _hash, token_version: _tv, ...safe } = user;
    return { token: this.sign(user), user: safe };
  }

  /** Access token. `tv` ties it to the user's token_version, so bumping that version ends every session. */
  private sign(user: { id: number; role: string; token_version?: number | null }) {
    return this.jwt.sign({ sub: user.id, role: user.role, tv: Number(user.token_version ?? 0) });
  }

  async me(user: AuthUser) {
    if (user.role === 'superadmin') {
      return {
        user,
        profile: { superadmin: true },
        school: {
          school_name: 'Taleem360 Platform HQ',
          school_short: 'TALEEM360',
          tagline: 'Marketplace & Multi-Campus Control',
        },
      };
    }
    return {
      user,
      profile: await this.profileFor(user),
      school: await this.access.schoolInfo(user.school_id),
    };
  }

  /**
   * Changes the password and ends every other session of this user (OWASP ASVS 3.3.3). The caller gets a fresh token
   * so the device they changed it on stays signed in.
   */
  async changePassword(user: AuthUser, { current, next }: ChangePasswordDto) {
    const row = await this.db.get('SELECT password_hash FROM users WHERE id = ?', user.id);
    if (!checkPassword(current, row.password_hash)) throw bad('Your current password is incorrect.', { current: 'Incorrect password' });
    const problem = passwordProblem(next, user.username);
    if (problem) throw bad(problem, { next: problem });
    if (checkPassword(next, row.password_hash)) throw bad('Choose a password different from the current one.', { next: 'Same as the current password' });
    const updated = await this.db.get(
      'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ? RETURNING id, role, token_version',
      hashPassword(next), user.id,
    );
    await this.db.audit(user, 'change-password', 'users', user.id);
    return { ok: true, token: this.sign(updated) };
  }

  /** "Sign out everywhere": every token issued so far for this user stops working. */
  async logoutAll(user: AuthUser) {
    await this.db.run('UPDATE users SET token_version = token_version + 1 WHERE id = ?', user.id);
    await this.db.audit(user, 'logout-all', 'users', user.id);
    return { ok: true };
  }

  private async profileFor(user: AuthUser) {
    const { get, all } = this.db;
    const sid = user.school_id;
    if (!sid) return {};
    if (user.staff_id) {
      return { staff: await get('SELECT id, employee_no, name, designation, department, phone, email, staff_type FROM staff WHERE id = ? AND school_id = ?', user.staff_id, sid) };
    }
    if (user.student_id) {
      return { student: await get(`${STUDENT_SQL} WHERE s.id = ? AND s.school_id = ?`, user.student_id, sid) };
    }
    if (user.parent_id) {
      return {
        parent: await get('SELECT id, father_name, father_phone, father_cnic, email FROM parents WHERE id = ? AND school_id = ?', user.parent_id, sid),
        children: await all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.school_id = ? AND s.status = 'Active' ORDER BY c.sort_order`, user.parent_id, sid),
      };
    }
    return {};
  }
}
