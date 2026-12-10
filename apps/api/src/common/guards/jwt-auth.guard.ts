import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { DatabaseService } from '../../database/database.service.js';
import { IS_PUBLIC } from '../decorators/public.decorator.js';
import { unauthorized } from '../errors.js';
import type { AuthUser } from '../roles.js';

/**
 * Global guard: every route needs a valid bearer token unless marked @Public().
 * The user is re-read on each request, so disabling an account takes effect at once.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, private readonly db: DatabaseService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw unauthorized('Please sign in.');

    let payload: { sub: number; tv?: number };
    try {
      payload = this.jwt.verify(token);
    } catch {
      throw unauthorized('Your session has expired. Please sign in again.');
    }
    // The tenant comes from the stored user row, never from the request. A school that is no longer
    // approved (suspended, rejected, deleted) loses access immediately, not when the token expires.
    const user = await this.db.get(
      `SELECT u.*, s.status AS school_status FROM users u LEFT JOIN schools s ON s.id = u.school_id WHERE u.id = ?`,
      payload.sub,
    );
    if (!user || !user.active) throw unauthorized('This account is disabled.');
    // Tokens issued before the last password change, reset or "sign out everywhere" are no longer valid.
    if (Number(payload.tv ?? 0) !== Number(user.token_version ?? 0)) throw unauthorized('Your session has ended. Please sign in again.');
    if (user.role !== 'superadmin' && user.school_status !== 'Approved') {
      throw unauthorized('Your institution does not have access right now. Please contact the platform administrator.');
    }
    const { password_hash: _hash, school_status: _status, token_version: _tv, ...safe } = user;
    req.user = safe as AuthUser;
    return true;
  }
}
