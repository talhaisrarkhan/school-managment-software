// Every screen of the portal and the roles that may open it. App Router pages look their
// rules up here (via <Screen path=…>), so access lives in one place. The API enforces the same
// rules on the server; this table only decides what the UI offers.
const M = ['admin', 'principal'];
const SA = ['superadmin'];
const STAFF = ['admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden'];
const FAMILY = ['student', 'parent'];
const EVERYONE = [...SA, ...STAFF, ...FAMILY];
const STUDENT_VIEWERS = [...M, 'receptionist', 'accountant', 'teacher', 'transport', 'warden', 'librarian'];

export const ROLE_GROUPS = { M, SA, STAFF, FAMILY, EVERYONE };

/** path → { title, roles } */
export const ROUTES = {
  '/dashboard': { title: 'Dashboard', roles: STAFF },
  '/account': { title: 'My account', roles: EVERYONE },
  '/m/[res]': { title: 'Module', roles: [...SA, ...STAFF] },
  // superadmin platform
  '/superadmin': { title: 'Superadmin Overview', roles: SA },
  '/superadmin/schools': { title: 'Schools & Academies', roles: SA },
  '/superadmin/reports': { title: 'Platform Reports', roles: SA },
  '/superadmin/inquiries': { title: 'Marketplace Inquiries', roles: SA },
  '/inquiries': { title: 'Marketplace Inquiries', roles: [...M, 'receptionist'] },
  // academics
  '/timetable': { title: 'Timetable', roles: [...M, 'teacher'] },
  '/me/timetable': { title: 'My timetable', roles: ['teacher'] },
  '/attendance': { title: 'Mark attendance', roles: [...M, 'teacher'] },
  '/attendance/report': { title: 'Attendance register', roles: [...M, 'teacher'] },
  '/attendance/staff': { title: 'Staff attendance', roles: M },
  '/exams/marks': { title: 'Marks entry', roles: [...M, 'teacher'] },
  '/exams/results': { title: 'Results & DMC', roles: [...M, 'teacher'] },
  // finance
  '/fees/challans': { title: 'Collect fee', roles: [...M, 'accountant'] },
  '/fees/generate': { title: 'Generate challans', roles: ['admin', 'accountant'] },
  '/fees/defaulters': { title: 'Defaulters', roles: [...M, 'accountant', 'receptionist'] },
  '/fees/collection': { title: 'Collection report', roles: [...M, 'accountant'] },
  '/payroll': { title: 'Payroll', roles: [...M, 'accountant'] },
  '/me/payslips': { title: 'My payslips', roles: STAFF.filter((r) => r !== 'admin') },
  '/reports': { title: 'Reports', roles: [...M, 'accountant'] },
  // people & administration
  '/students': { title: 'Students', roles: STUDENT_VIEWERS },
  '/students/[id]': { title: 'Student profile', roles: STUDENT_VIEWERS },
  '/admission': { title: 'New admission', roles: [...M, 'receptionist'] },
  '/students/promote': { title: 'Promote students', roles: M },
  '/students/cards': { title: 'ID cards & slips', roles: [...M, 'receptionist', 'teacher'] },
  '/certificates': { title: 'Certificates', roles: [...M, 'receptionist'] },
  '/library': { title: 'Library', roles: [...M, 'librarian'] },
  '/users': { title: 'Users & logins', roles: ['admin'] },
  '/settings': { title: 'Settings', roles: M },
  // communication
  '/notices': { title: 'Notice board', roles: EVERYONE },
  '/sms': { title: 'SMS alerts', roles: [...M, 'receptionist'] },
  '/leaves': { title: 'Apply for leave', roles: EVERYONE.filter((r) => !M.includes(r)) },
  '/leaves/review': { title: 'Leave requests', roles: M },
  '/complaints': { title: 'Complaints & feedback', roles: FAMILY },
  // student & parent portal
  '/portal': { title: 'My portal', roles: FAMILY },
  '/portal/attendance': { title: 'Attendance', roles: FAMILY },
  '/portal/timetable': { title: 'Timetable', roles: FAMILY },
  '/portal/homework': { title: 'Homework', roles: FAMILY },
  '/portal/results': { title: 'Results', roles: FAMILY },
  '/portal/exams': { title: 'Date sheet', roles: FAMILY },
  '/portal/fees': { title: 'Fee challans', roles: FAMILY },
  '/portal/library': { title: 'Library', roles: FAMILY },
};

/** Maps a real URL path (/m/books, /students/12?x=1) to its ROUTES key. */
export function routeKey(path) {
  const p = (path || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (ROUTES[p]) return p;
  if (/^\/m\/[\w-]+$/.test(p)) return '/m/[res]';
  if (/^\/students\/\d+$/.test(p)) return '/students/[id]';
  return null;
}

/** True when the role may open the given URL path. */
export const canOpen = (path, role) => !!ROUTES[routeKey(path)]?.roles.includes(role);
