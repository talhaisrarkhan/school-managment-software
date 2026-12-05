import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const COST = 10;
export const hashPassword = (pw: string) => bcrypt.hashSync(pw, COST);
export const checkPassword = (pw: string, hash: string) => bcrypt.compareSync(pw, hash);

/** 8-character password for generated logins (no look-alike symbols). */
export const randomPassword = () => crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8);
