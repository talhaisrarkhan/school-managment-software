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

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw unauthorized('Please sign in.');

    let payload: { sub: number };
    try {
      payload = this.jwt.verify(token);
    } catch {
      throw unauthorized('Your session has expired. Please sign in again.');
    }
    const user = this.db.get('SELECT * FROM users WHERE id = ?', payload.sub);
    if (!user || !user.active) throw unauthorized('This account is disabled.');
    const { password_hash: _hash, ...safe } = user;
    req.user = safe as AuthUser;
    return true;
  }
}
