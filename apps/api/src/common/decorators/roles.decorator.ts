import { SetMetadata } from '@nestjs/common';
import type { Role } from '../roles.js';

export const ROLES_KEY = 'roles';
/** Restrict a route (or a whole controller) to these roles. Accepts roles and role lists. */
export const Roles = (...roles: (Role | readonly Role[])[]) => SetMetadata(ROLES_KEY, roles.flat());
