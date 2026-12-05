import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../../database/database.service.js';
import { AccessService, STUDENT_SQL } from '../access/access.service.js';
import { AppException, bad } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { checkPassword, hashPassword } from '../../common/utils/passwords.js';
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

  login({ username, password }: LoginDto, ip: string) {
    const key = `${username.toLowerCase()}|${ip}`;
    this.attempts.assertNotLocked(key);
    const user = this.db.get('SELECT * FROM users WHERE username = ?', username);
    if (!user || !checkPassword(password, user.password_hash)) {
      this.attempts.recordFailure(key);
      throw new AppException(401, 'Incorrect username or password.');
    }
    if (!user.active) throw new AppException(403, 'This account has been disabled. Please contact the school office.');
    this.attempts.clear(key);
    this.db.run("UPDATE users SET last_login = datetime('now', 'localtime') WHERE id = ?", user.id);
    this.db.audit(user, 'login', 'users', user.id);
    const { password_hash: _hash, ...safe } = user;
    return { token: this.jwt.sign({ sub: user.id, role: user.role }), user: safe };
  }

  me(user: AuthUser) {
    return { user, profile: this.profileFor(user), school: this.access.schoolInfo() };
  }

  changePassword(user: AuthUser, { current, next }: ChangePasswordDto) {
    const row = this.db.get('SELECT password_hash FROM users WHERE id = ?', user.id);
    if (!checkPassword(current, row.password_hash)) throw bad('Your current password is incorrect.', { current: 'Incorrect password' });
    this.db.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(next), user.id);
    this.db.audit(user, 'change-password', 'users', user.id);
    return { ok: true };
  }

  private profileFor(user: AuthUser) {
    const { get, all } = this.db;
    if (user.staff_id) return { staff: get('SELECT id, employee_no, name, designation, department, phone, email, staff_type FROM staff WHERE id = ?', user.staff_id) };
    if (user.student_id) return { student: get(`${STUDENT_SQL} WHERE s.id = ?`, user.student_id) };
    if (user.parent_id) {
      return {
        parent: get('SELECT id, father_name, father_phone, father_cnic, email FROM parents WHERE id = ?', user.parent_id),
        children: all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.status = 'Active' ORDER BY c.sort_order`, user.parent_id),
      };
    }
    return {};
  }
}
