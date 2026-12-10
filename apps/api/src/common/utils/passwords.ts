import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const COST = 10;
export const hashPassword = (pw: string) => bcrypt.hashSync(pw, COST);
export const checkPassword = (pw: string, hash: string) => bcrypt.compareSync(pw, hash);

export const PASSWORD_RULE = 'At least 8 characters, with a letter and a number';

/**
 * Password policy for every password a person chooses (sign-up, change, reset, new user).
 * Returns what is wrong, or null when the password is acceptable.
 */
export function passwordProblem(pw: unknown, username?: string | null): string | null {
  const s = typeof pw === 'string' ? pw : '';
  if (s.length < 8) return 'Password must be at least 8 characters.';
  if (s.length > 200) return 'Password must be at most 200 characters.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Password must contain at least one letter and one number.';
  if (username && s.toLowerCase().includes(String(username).toLowerCase())) return 'Password must not contain the username.';
  return null;
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no look-alikes (0/O, 1/l/I)

/** 10-character password for generated logins: always has a lower-case letter, an upper-case letter and a digit. */
export function randomPassword(): string {
  for (;;) {
    const bytes = crypto.randomBytes(10);
    const pw = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw)) return pw;
  }
}
