// Sidebar navigation per role. `/m/<resource>` links open the generic module screen for that resource.
const M = ['admin', 'principal'];

const G = (title, icon, items) => ({ title, icon, items });
const I = (label, to, icon, roles) => ({ label, to, icon, roles });

const ALL = [
  G('', null, [
    I('Overview & Analytics', '/superadmin', 'dashboard', ['superadmin']),
    I('Schools & Approvals', '/superadmin/schools', 'building', ['superadmin']),
    I('Platform Reports', '/superadmin/reports', 'chart', ['superadmin']),
    I('Marketplace Inquiries', '/superadmin/inquiries', 'inbox', ['superadmin']),
    I('Audit Log', '/m/audit_log', 'shield', ['superadmin']),
    I('Dashboard', '/dashboard', 'dashboard', ['admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden']),
    I('My Portal', '/portal', 'home', ['student', 'parent']),
  ]),
  G('Marketplace', 'compass', [
    I('Browse Directory', '/', 'compass', ['superadmin', 'admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent']),
    I('School Inquiries', '/inquiries', 'inbox', [...M, 'receptionist']),
  ]),
  G('Front Office', 'visitor', [
    I('Admission Enquiries', '/m/enquiries', 'enquiry', [...M, 'receptionist']),
    I('Visitor Book', '/m/visitors', 'visitor', [...M, 'receptionist']),
    I('Complaints', '/m/complaints', 'inbox', [...M, 'receptionist']),
  ]),
  G('Students', 'students', [
    I('All Students', '/students', 'students', [...M, 'receptionist', 'accountant', 'teacher']),
    I('New Admission', '/admission', 'plus', [...M, 'receptionist']),
    I('Parents / Guardians', '/m/parents', 'users', [...M, 'receptionist', 'accountant']),
    I('Promote Students', '/students/promote', 'graduation', M),
    I('ID Cards & Slips', '/students/cards', 'idcard', [...M, 'receptionist', 'teacher']),
    I('Certificates', '/certificates', 'award', [...M, 'receptionist']),
  ]),
  G('Academics', 'classes', [
    I('Classes', '/m/classes', 'layers', M),
    I('Sections', '/m/sections', 'layers', M),
    I('Subjects', '/m/subjects', 'book', M),
    I('Subject Allocation', '/m/allocations', 'link', M),
    I('Timetable', '/timetable', 'timetable', [...M, 'teacher']),
    I('Homework / Diary', '/m/homework', 'homework', [...M, 'teacher']),
    I('Academic Sessions', '/m/academic_sessions', 'calendar', M),
  ]),
  G('Attendance', 'attendance', [
    I('Mark Attendance', '/attendance', 'attendance', [...M, 'teacher']),
    I('Attendance Register', '/attendance/report', 'list', [...M, 'teacher']),
    I('Staff Attendance', '/attendance/staff', 'usercheck', M),
  ]),
  G('Examinations', 'exam', [
    I('Exams', '/m/exams', 'exam', M),
    I('Date Sheet', '/m/exam_schedule', 'calendar', M),
    I('Marks Entry', '/exams/marks', 'pencil', [...M, 'teacher']),
    I('Results & DMC', '/exams/results', 'award', [...M, 'teacher']),
    I('Grading Scales', '/m/grading_scales', 'percent', M),
  ]),
  G('Fees', 'fees', [
    I('Collect Fee', '/fees/challans', 'wallet', [...M, 'accountant']),
    I('Generate Challans', '/fees/generate', 'receipt', ['admin', 'accountant']),
    I('Defaulters', '/fees/defaulters', 'alert', [...M, 'accountant', 'receptionist']),
    I('Collection Report', '/fees/collection', 'cash', [...M, 'accountant']),
    I('Fee Structure', '/m/fee_structures', 'layers', [...M, 'accountant']),
    I('Fee Heads', '/m/fee_heads', 'list', [...M, 'accountant']),
  ]),
  G('Accounts & HR', 'briefcase', [
    I('Staff', '/m/staff', 'briefcase', [...M, 'accountant']),
    I('Payroll', '/payroll', 'card', [...M, 'accountant']),
    I('Leave Requests', '/leaves/review', 'calendarcheck', M),
    I('Expenses', '/m/expenses', 'trendingdown', [...M, 'accountant']),
    I('Other Income', '/m/income', 'trendingup', [...M, 'accountant']),
    I('Inventory / Store', '/m/inventory_items', 'package', [...M, 'accountant']),
  ]),
  G('Library', 'library', [
    I('Issue / Return', '/library', 'book', [...M, 'librarian']),
    I('Books Catalogue', '/m/books', 'library', [...M, 'librarian']),
  ]),
  G('Transport', 'bus', [
    I('Routes', '/m/routes', 'route', [...M, 'transport']),
    I('Vehicles', '/m/vehicles', 'bus', [...M, 'transport']),
    I('Students on Routes', '/students', 'students', ['transport']),
  ]),
  G('Hostel', 'hostel', [
    I('Hostels', '/m/hostels', 'hostel', [...M, 'warden']),
    I('Rooms', '/m/hostel_rooms', 'bed', [...M, 'warden']),
    I('Residents', '/students', 'students', ['warden']),
  ]),
  G('My Child', 'user', [
    I('Attendance', '/portal/attendance', 'attendance', ['student', 'parent']),
    I('Timetable', '/portal/timetable', 'timetable', ['student', 'parent']),
    I('Homework', '/portal/homework', 'homework', ['student', 'parent']),
    I('Results', '/portal/results', 'award', ['student', 'parent']),
    I('Date Sheet', '/portal/exams', 'calendar', ['student', 'parent']),
    I('Fee Challans', '/portal/fees', 'wallet', ['student', 'parent']),
    I('Library', '/portal/library', 'book', ['student', 'parent']),
  ]),
  G('Communication', 'megaphone', [
    I('Notice Board', '/notices', 'megaphone', ['admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent']),
    I('Manage Notices', '/m/notices', 'pencil', [...M, 'receptionist']),
    I('Events & Holidays', '/m/events', 'calendar', M),
    I('SMS Alerts', '/sms', 'sms', [...M, 'receptionist']),
    I('Apply for Leave', '/leaves', 'calendarcheck', ['teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent']),
    I('Complaints & Feedback', '/complaints', 'inbox', ['parent', 'student']),
  ]),
  G('My Work', 'list', [
    I('My Timetable', '/me/timetable', 'timetable', ['teacher']),
    I('My Payslips', '/me/payslips', 'card', ['teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'principal']),
  ]),
  G('Reports & Admin', 'chart', [
    I('Reports', '/reports', 'chart', [...M, 'accountant']),
    I('Users & Logins', '/users', 'key', ['admin']),
    I('Settings', '/settings', 'settings', ['admin', 'principal']),
    I('Audit Log', '/m/audit_log', 'shield', ['admin']),
    I('SMS Log', '/m/sms_log', 'sms', [...M, 'receptionist', 'accountant']),
  ]),
];

// Links that should only light up on an exact match (their sub-paths are separate menu items).
const EXACT = new Set(['/', '/dashboard', '/superadmin', '/portal', '/students', '/attendance', '/leaves']);
export const isActive = (pathname, to) => (EXACT.has(to) ? pathname === to : pathname === to || pathname.startsWith(`${to}/`));

/** The titled sidebar section that holds the current page, or null (its pages become the tabs above the page). */
export function currentGroup(groups, pathname) {
  return groups.find((g) => g.title && g.items.some((i) => isActive(pathname, i.to))) || null;
}

export function menuFor(role) {
  return ALL.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length);
}

/** Bottom tab bar on phones. */
export function tabsFor(role) {
  if (role === 'superadmin') {
    return [I('Overview', '/superadmin', 'dashboard'), I('Schools', '/superadmin/schools', 'building'), I('Reports', '/superadmin/reports', 'chart'), I('Inquiries', '/superadmin/inquiries', 'inbox'), I('Market', '/', 'compass')];
  }
  if (role === 'student' || role === 'parent') {
    return [I('Home', '/portal', 'home'), I('Attendance', '/portal/attendance', 'attendance'), I('Results', '/portal/results', 'award'), I('Fees', '/portal/fees', 'wallet'), I('Notices', '/notices', 'megaphone')];
  }
  if (role === 'teacher') {
    return [I('Home', '/dashboard', 'dashboard'), I('Attendance', '/attendance', 'attendance'), I('Marks', '/exams/marks', 'pencil'), I('Timetable', '/me/timetable', 'timetable'), I('Notices', '/notices', 'megaphone')];
  }
  if (role === 'accountant') {
    return [I('Home', '/dashboard', 'dashboard'), I('Collect', '/fees/challans', 'wallet'), I('Defaulters', '/fees/defaulters', 'alert'), I('Payroll', '/payroll', 'card'), I('Reports', '/reports', 'chart')];
  }
  return [I('Home', '/dashboard', 'dashboard'), I('Students', '/students', 'students'), I('Notices', '/notices', 'megaphone'), I('Account', '/account', 'user')];
}
