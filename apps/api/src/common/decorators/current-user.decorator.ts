import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../roles.js';

/** The authenticated user that JwtAuthGuard attached to the request. */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user);
