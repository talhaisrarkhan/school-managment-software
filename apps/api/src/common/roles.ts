export const ROLES = ['superadmin', 'admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent'] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES: Role[] = ROLES.filter((r) => r !== 'student' && r !== 'parent' && r !== 'superadmin');
export const SUPERADMIN: Role[] = ['superadmin'];
export const MANAGEMENT: Role[] = ['admin', 'principal'];
export const FINANCE: Role[] = ['admin', 'principal', 'accountant'];
export const CASHIERS: Role[] = ['admin', 'accountant'];

/** The signed-in user as attached to the request (never includes the password hash). */
export interface AuthUser {
  id: number;
  username: string;
  role: Role;
  full_name: string;
  email: string | null;
  phone: string | null;
  school_id: number | null;
  staff_id: number | null;
  student_id: number | null;
  parent_id: number | null;
  active: number;
  last_login: string | null;
}

export const isFamily = (user: Pick<AuthUser, 'role'>) => user.role === 'student' || user.role === 'parent';
