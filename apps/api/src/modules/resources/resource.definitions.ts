// Declarative definitions for every "simple" module. ResourcesService turns each entry into
// validated, permission-checked REST endpoints, and GET /api/meta sends the same field list
// to the web and mobile apps so they can build forms and tables.
import type { AccessService } from '../access/access.service.js';
import type { DatabaseService } from '../../database/database.service.js';
import { ROLES, STAFF_ROLES, MANAGEMENT as M, type AuthUser } from '../../common/roles.js';
import { bad } from '../../common/errors.js';
import { today } from '../../common/utils/dates.js';
import { hashPassword, passwordProblem } from '../../common/utils/passwords.js';
import type { FieldDef, FieldType, ResourceDef } from './resource.types.js';

const CAMPUS_EVERYONE = [...STAFF_ROLES, 'student', 'parent'] as const;

const f = (name: string, label: string, type: FieldType = 'text', extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type, ...extra });
const req = { required: true };
const L = { list: true };
const ref = (name: string, label: string, refTable: string, extra: Partial<FieldDef> = {}) => f(name, label, 'ref', { ref: refTable, ...extra });
const inList = (ids: number[]) => (ids.length ? ids.join(',') : '0'); // integers from our own DB
export const OPTIONS = {
  levels: ['Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Higher Secondary', 'Undergraduate'],
  designations: ['Principal', 'Vice Principal', 'Headmistress', 'Coordinator', 'Senior Teacher', 'Teacher', 'Lecturer',
    'Assistant Professor', 'Professor', 'Lab Assistant', 'Accountant', 'Librarian', 'Receptionist', 'Clerk',
    'Transport Manager', 'Driver', 'Hostel Warden', 'IT Administrator', 'Security Guard', 'Peon', 'Aya', 'Sweeper'],
  departments: ['Administration', 'Pre-Primary', 'Primary', 'Middle', 'Secondary', 'Science', 'Mathematics', 'English',
    'Urdu', 'Islamiat', 'Computer Science', 'Commerce', 'Humanities', 'Accounts', 'Library', 'Transport', 'Hostel', 'Support Staff'],
  blood: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  religion: ['Islam', 'Christianity', 'Hinduism', 'Sikhism', 'Other'],
  concession: ['Sibling', 'Hafiz-e-Quran', 'Staff Child', 'Orphan', 'Merit Scholarship', 'Need-based', 'Sports Quota'],
  expense: ['Salaries', 'Electricity Bill', 'Gas Bill', 'Water Bill', 'Internet & Phone', 'Building Rent', 'Stationery & Printing',
    'Repair & Maintenance', 'Transport Fuel', 'Furniture', 'Lab Equipment', 'Events & Functions', 'Sports', 'Cleaning',
    'Security', 'Taxes & Fees', 'Miscellaneous'],
  income: ['Admission Forms', 'Canteen Rent', 'Uniform Sale', 'Book Sale', 'Donation', 'Event Tickets', 'Bank Profit', 'Other'],
  payMethods: ['Cash', 'Bank Deposit', 'JazzCash', 'Easypaisa', '1Bill / Kuickpay', 'Cheque', 'Online Transfer'],
  bookCategories: ['Textbook', 'Reference', 'Fiction', 'Islamic Studies', 'Urdu Literature', 'English Literature', 'Science',
    'Mathematics', 'Computer', 'History', 'Pakistan Studies', 'Children', 'Magazine'],
  enquirySources: ['Walk-in', 'Phone', 'Facebook', 'Website', 'Referral', 'Banner / Flex', 'Newspaper'],
  complaintCategories: ['Academic', 'Fee', 'Transport', 'Discipline', 'Facility', 'Teacher', 'Other'],
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

/** SQL expression (over alias `r`) used as the dropdown label for each resource. */
export const LABEL_SQL: Record<string, string> = {
  classes: 'r.name',
  sections: "(SELECT c.name FROM classes c WHERE c.id = r.class_id) || ' – ' || r.name",
  subjects: 'r.name',
  staff: 'r.name',
  students: "r.name || ' (' || r.admission_no || ')'",
  parents: "r.father_name || COALESCE(' – ' || r.father_cnic, '')",
  routes: 'r.name',
  vehicles: "r.reg_no || COALESCE(' – ' || r.model, '')",
  hostels: 'r.name',
  hostel_rooms: "(SELECT h.name FROM hostels h WHERE h.id = r.hostel_id) || ' – Room ' || r.room_no",
  fee_heads: 'r.name',
  exams: 'r.name',
  academic_sessions: 'r.name',
  books: "r.title || ' [' || r.accession_no || ']'",
  users: "r.username || ' – ' || r.full_name",
};

type Def = Omit<ResourceDef, 'key' | 'table'> & { table?: string };

export async function nextAdmissionNo(db: DatabaseService, schoolId: number): Promise<string> {
  const prefix = `ADM-${new Date().getFullYear()}-`;
  const last = await db.get('SELECT admission_no FROM students WHERE school_id = ? AND admission_no ILIKE ? ORDER BY admission_no DESC LIMIT 1', schoolId, `${prefix}%`);
  const n = last ? Number.parseInt(last.admission_no.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n).padStart(4, '0')}`;
}

export function createResourceDefinitions(db: DatabaseService, access: AccessService): Record<string, ResourceDef> {
  const { get } = db;
  const teacherSectionIds = (user: AuthUser) => access.teacherSectionIds(user.staff_id, access.schoolId(user));

  const defs: Record<string, Def> = {
    academic_sessions: {
      label: 'Academic Sessions', singular: 'Session', read: STAFF_ROLES, write: M,
      orderBy: 't.start_date DESC',
      fields: [
        f('name', 'Session', 'text', { ...req, ...L, placeholder: '2026-27' }),
        f('start_date', 'Starts', 'date', { ...req, ...L }),
        f('end_date', 'Ends', 'date', { ...req, ...L }),
        f('is_current', 'Current session', 'bool', L),
      ],
      afterSave(row, user) {
        if (row.is_current) return [['UPDATE academic_sessions SET is_current = 0 WHERE school_id = ? AND id <> ?', access.schoolId(user), row.id]];
      },
    },
  
    classes: {
      label: 'Classes', singular: 'Class', read: STAFF_ROLES, write: M, orderBy: 't.sort_order, t.name',
      fields: [
        f('name', 'Class', 'text', { ...req, ...L, placeholder: 'Class 9' }),
        f('level', 'Level', 'select', { ...req, ...L, options: OPTIONS.levels }),
        f('sort_order', 'Order', 'number', L),
      ],
      extraCols: [
        { name: 'sections_count', label: 'Sections', sql: '(SELECT COUNT(*) FROM sections s WHERE s.class_id = t.id)' },
        { name: 'strength', label: 'Students', sql: "(SELECT COUNT(*) FROM students st JOIN sections s ON s.id = st.section_id WHERE s.class_id = t.id AND st.status = 'Active')" },
      ],
      inUse: [{ sql: "SELECT COUNT(*) n FROM students st JOIN sections s ON s.id = st.section_id WHERE s.class_id = ?", label: 'students' }],
    },
  
    sections: {
      label: 'Sections', singular: 'Section', read: STAFF_ROLES, write: M,
      orderBy: '(SELECT sort_order FROM classes c WHERE c.id = t.class_id), t.name',
      scope: async (u) => (u.role === 'teacher' ? { where: `t.id IN (${inList(await teacherSectionIds(u))})` } : null),
      filters: ['class_id'],
      fields: [
        ref('class_id', 'Class', 'classes', { ...req, ...L }),
        f('name', 'Section / Group', 'text', { ...req, ...L, placeholder: 'A, Blue, Pre-Medical…' }),
        ref('class_teacher_id', 'Class teacher / In-charge', 'staff', { ...L, optionFilter: { staff_type: 'Teaching' } }),
        f('room', 'Room', 'text', L),
        f('capacity', 'Capacity', 'number', { min: 1 }),
      ],
      extraCols: [{ name: 'strength', label: 'Students', sql: "(SELECT COUNT(*) FROM students st WHERE st.section_id = t.id AND st.status = 'Active')" }],
      inUse: [{ sql: 'SELECT COUNT(*) n FROM students WHERE section_id = ?', label: 'students' }],
    },
  
    subjects: {
      label: 'Subjects', singular: 'Subject', read: STAFF_ROLES, write: M, orderBy: 't.name',
      search: ['name', 'code'],
      fields: [
        f('name', 'Subject', 'text', { ...req, ...L }),
        f('code', 'Code', 'text', { ...req, ...L }),
        f('kind', 'Type', 'select', { ...L, options: ['Theory', 'Practical', 'Theory + Practical'] }),
        f('credit_hours', 'Credit hours (BS)', 'number', { ...L, min: 0 }),
      ],
      inUse: [{ sql: 'SELECT COUNT(*) n FROM marks WHERE subject_id = ?', label: 'marks entries' }],
    },
  
    allocations: {
      label: 'Subject Allocation', singular: 'Allocation', read: STAFF_ROLES, write: M,
      orderBy: 't.section_id, t.subject_id', filters: ['section_id', 'teacher_id', 'subject_id'],
      scope: async (u) => (u.role === 'teacher' ? { where: `t.section_id IN (${inList(await teacherSectionIds(u))})` } : null),
      fields: [
        ref('section_id', 'Class / Section', 'sections', { ...req, ...L }),
        ref('subject_id', 'Subject', 'subjects', { ...req, ...L }),
        ref('teacher_id', 'Teacher', 'staff', { ...L, optionFilter: { staff_type: 'Teaching' } }),
        f('periods_per_week', 'Periods / week', 'number', { ...L, min: 0, max: 48 }),
      ],
    },
  
    timetable: {
      label: 'Timetable', singular: 'Period', read: STAFF_ROLES, write: M,
      orderBy: "t.section_id, CASE t.day WHEN 'Mon' THEN 1 WHEN 'Tue' THEN 2 WHEN 'Wed' THEN 3 WHEN 'Thu' THEN 4 WHEN 'Fri' THEN 5 ELSE 6 END, t.period",
      filters: ['section_id', 'teacher_id', 'day'], pageMax: 1000,
      fields: [
        ref('section_id', 'Class / Section', 'sections', { ...req, ...L }),
        f('day', 'Day', 'select', { ...req, ...L, options: OPTIONS.days }),
        f('period', 'Period #', 'number', { ...req, ...L, min: 0, max: 12 }),
        f('start_time', 'Starts', 'time', L),
        f('end_time', 'Ends', 'time', L),
        ref('subject_id', 'Subject', 'subjects', L),
        ref('teacher_id', 'Teacher', 'staff', { ...L, optionFilter: { staff_type: 'Teaching' } }),
        f('room', 'Room'),
      ],
      async validate(row) {
        if (!row.teacher_id) return;
        const clash = await get(
          'SELECT t.id, (SELECT c.name || \' – \' || s.name FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = t.section_id) AS sec FROM timetable t WHERE t.teacher_id = ? AND t.day = ? AND t.period = ? AND t.id <> ?',
          row.teacher_id, row.day, row.period, row.id ?? 0,
        );
        if (clash) throw bad(`This teacher is already teaching ${clash.sec} in period ${row.period} on ${row.day}.`);
      },
    },
  
    staff: {
      label: 'Staff', singular: 'Staff member', read: [...M, 'accountant'], write: M,
      orderBy: 't.name', search: ['name', 'employee_no', 'cnic', 'phone', 'designation'],
      filters: ['staff_type', 'department', 'status', 'designation'],
      fields: [
        f('employee_no', 'Employee #', 'text', { ...L, help: 'Leave blank to auto-generate' }),
        f('name', 'Full name', 'text', { ...req, ...L }),
        f('father_name', 'Father / Husband name'),
        f('gender', 'Gender', 'select', { ...req, options: ['Male', 'Female'] }),
        f('dob', 'Date of birth', 'date'),
        f('cnic', 'CNIC', 'cnic'),
        f('phone', 'Mobile', 'phone', L),
        f('email', 'Email', 'email'),
        f('address', 'Address', 'textarea'),
        f('designation', 'Designation', 'select', { ...req, ...L, options: OPTIONS.designations }),
        f('department', 'Department', 'select', { ...L, options: OPTIONS.departments }),
        f('staff_type', 'Staff type', 'select', { ...req, ...L, options: ['Teaching', 'Non-Teaching'] }),
        f('qualification', 'Qualification', 'text', { placeholder: 'M.Sc Physics, B.Ed' }),
        f('joining_date', 'Joining date', 'date'),
        f('basic_salary', 'Basic salary', 'money', { min: 0 }),
        f('house_rent', 'House rent allowance', 'money', { min: 0 }),
        f('medical', 'Medical allowance', 'money', { min: 0 }),
        f('conveyance', 'Conveyance allowance', 'money', { min: 0 }),
        f('bank_name', 'Bank', 'text', { placeholder: 'HBL, Meezan, MCB…' }),
        f('account_no', 'Account / IBAN'),
        f('eobi_no', 'EOBI #'),
        f('status', 'Status', 'select', { ...L, options: ['Active', 'On Leave', 'Resigned', 'Terminated'] }),
      ],
      async beforeSave(row, user, existing) {
        const sid = access.schoolId(user);
        if (!existing && !row.employee_no) {
          const n = (await get('SELECT COUNT(*) n FROM staff WHERE school_id = ?', sid)).n + 1;
          row.employee_no = `EMP-${String(n).padStart(4, '0')}`;
          while (await get('SELECT 1 FROM staff WHERE school_id = ? AND employee_no = ?', sid, row.employee_no)) row.employee_no += 'A';
        }
      },
      inUse: [{ sql: 'SELECT COUNT(*) n FROM payroll WHERE staff_id = ?', label: 'payroll records' }],
    },
  
    parents: {
      label: 'Parents / Guardians', singular: 'Parent', read: [...M, 'accountant', 'receptionist'], write: [...M, 'receptionist'],
      orderBy: 't.father_name', search: ['father_name', 'father_cnic', 'father_phone', 'mother_name'],
      fields: [
        f('father_name', 'Father / Guardian name', 'text', { ...req, ...L }),
        f('father_cnic', 'Father CNIC', 'cnic', L),
        f('father_phone', 'Father mobile', 'phone', L),
        f('father_occupation', 'Occupation'),
        f('mother_name', 'Mother name'),
        f('mother_phone', 'Mother mobile', 'phone'),
        f('email', 'Email', 'email'),
        f('address', 'Address', 'textarea'),
        f('city', 'City', 'text', L),
      ],
      extraCols: [{ name: 'children', label: 'Children', sql: "(SELECT COUNT(*) FROM students s WHERE s.parent_id = t.id AND s.status = 'Active')" }],
      inUse: [{ sql: 'SELECT COUNT(*) n FROM students WHERE parent_id = ?', label: 'students' }],
    },
  
    students: {
      label: 'Students', singular: 'Student', read: [...M, 'accountant', 'receptionist', 'teacher', 'transport', 'warden', 'librarian'],
      write: [...M, 'receptionist'],
      orderBy: '(SELECT c.sort_order FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = t.section_id), t.section_id, to_int(t.roll_no), t.name',
      search: ['name', 'admission_no', 'father_name', 'b_form', 'phone', 'roll_no'],
      filters: ['section_id', 'status', 'gender', 'route_id', 'room_id', 'parent_id'],
      async scope(u) {
        if (u.role === 'teacher') return { where: `t.section_id IN (${inList(await teacherSectionIds(u))})` };
        if (u.role === 'transport') return { where: 't.route_id IS NOT NULL' };
        if (u.role === 'warden') return { where: 't.room_id IS NOT NULL' };
        return null;
      },
      fields: [
        f('admission_no', 'Admission #', 'text', { ...L, help: 'Leave blank to auto-generate' }),
        f('roll_no', 'Roll #', 'text', L),
        f('name', 'Student name', 'text', { ...req, ...L }),
        f('father_name', 'Father name', 'text', L),
        f('gender', 'Gender', 'select', { ...req, ...L, options: ['Male', 'Female'] }),
        f('dob', 'Date of birth', 'date'),
        f('b_form', 'B-Form / CNIC', 'cnic'),
        f('religion', 'Religion', 'select', { options: OPTIONS.religion }),
        f('blood_group', 'Blood group', 'select', { options: OPTIONS.blood }),
        f('phone', 'Contact mobile', 'phone', L),
        f('address', 'Address', 'textarea'),
        f('city', 'City'),
        ref('section_id', 'Class / Section', 'sections', { ...req, ...L }),
        ref('parent_id', 'Parent / Guardian', 'parents'),
        f('admission_date', 'Admission date', 'date'),
        f('status', 'Status', 'select', { ...L, options: ['Active', 'Left', 'Graduated', 'Struck Off'] }),
        f('previous_school', 'Previous school'),
        f('concession_percent', 'Fee concession %', 'number', { min: 0, max: 100 }),
        f('concession_reason', 'Concession reason', 'select', { options: OPTIONS.concession }),
        ref('route_id', 'Transport route', 'routes'),
        ref('room_id', 'Hostel room', 'hostel_rooms'),
        f('board_reg_no', 'Board registration #', 'text', { help: 'BISE / university registration number' }),
        f('leaving_date', 'Leaving date', 'date'),
      ],
      async beforeSave(row, user, existing) {
        // Capacity is checked when a student joins a section (new, moved, or re-activated).
        const sectionId = Number(row.section_id ?? existing?.section_id);
        const status = row.status ?? existing?.status ?? 'Active';
        const joining = !existing || (row.section_id != null && row.section_id !== existing.section_id) || (existing.status !== 'Active' && status === 'Active');
        if (sectionId && status === 'Active' && joining) await access.assertSectionHasRoom(sectionId, access.schoolId(user), 1, existing ? [existing.id] : []);
        if (!existing && !row.admission_no) row.admission_no = await nextAdmissionNo(db, access.schoolId(user));
        if (!existing && !row.admission_date) row.admission_date = today();
        if (!existing && !row.status) row.status = 'Active';
      },
      inUse: [{ sql: 'SELECT COUNT(*) n FROM fee_payments p JOIN fee_invoices i ON i.id = p.invoice_id WHERE i.student_id = ?', label: 'fee payments (set status to "Left" instead)' }],
    },
  
    users: {
      label: 'Users & Logins', singular: 'User', read: ['admin'], write: ['admin'],
      orderBy: "CASE t.role WHEN 'admin' THEN 0 WHEN 'principal' THEN 1 WHEN 'teacher' THEN 3 WHEN 'student' THEN 8 WHEN 'parent' THEN 9 ELSE 2 END, t.username",
      search: ['username', 'full_name', 'email', 'phone'], filters: ['role', 'active'],
      scope: () => ({ where: "t.role <> 'superadmin'" }),
      fields: [
        f('username', 'Username', 'text', { ...req, ...L }),
        f('password', 'Password', 'password', { virtual: true, help: 'Required for new users. Leave blank to keep the current password.' }),
        f('role', 'Role', 'select', { ...req, ...L, options: ROLES.filter((r) => r !== 'superadmin') }),
        f('full_name', 'Full name', 'text', { ...req, ...L }),
        f('email', 'Email', 'email'),
        f('phone', 'Mobile', 'phone'),
        ref('staff_id', 'Linked staff record', 'staff'),
        ref('student_id', 'Linked student', 'students'),
        ref('parent_id', 'Linked parent', 'parents'),
        f('active', 'Active', 'bool', L),
        f('last_login', 'Last login', 'text', { ...L, readonly: true }),
      ],
      beforeSave(row, user, existing) {
        if (existing?.role === 'superadmin' || row.role === 'superadmin') {
          throw bad('Superadmin accounts cannot be modified here.');
        }
        if (!existing && !row.password) throw bad('Password is required for a new user.');
        if (row.password) {
          const problem = passwordProblem(String(row.password), row.username ?? existing?.username);
          if (problem) throw bad(problem, { password: problem });
          row.password_hash = hashPassword(String(row.password));
        }
        delete row.password;
        if (existing && existing.id === user.id && (row.active === 0 || row.role !== 'admin')) {
          throw bad('You cannot deactivate or demote your own account.');
        }
        if (!existing && row.active == null) row.active = 1;
        // A new password, a disabled account or a changed role ends that user's open sessions.
        if (existing && (row.password_hash || (row.active === 0 && existing.active) || (row.role && row.role !== existing.role))) {
          row.token_version = Number(existing.token_version ?? 0) + 1;
        }
      },
      beforeDelete(existing, user) {
        if (existing.role === 'superadmin') throw bad('Superadmin accounts cannot be deleted here.');
        if (existing.id === user.id) throw bad('You cannot delete your own account.');
      },
      hiddenCols: ['password_hash', 'token_version'],
    },
  
    fee_heads: {
      label: 'Fee Heads', singular: 'Fee head', read: [...M, 'accountant'], write: ['admin', 'accountant'], orderBy: 't.id',
      fields: [
        f('name', 'Fee head', 'text', { ...req, ...L, placeholder: 'Tuition Fee' }),
        f('frequency', 'Charged', 'select', { ...req, ...L, options: ['Monthly', 'Annual', 'One-time'] }),
        f('concession_applies', 'Concession applies', 'bool', { ...L, help: 'Student concession % is deducted from this head' }),
        f('description', 'Description', 'textarea'),
      ],
      inUse: [{ sql: 'SELECT COUNT(*) n FROM fee_invoice_items WHERE fee_head_id = ?', label: 'challan items' }],
    },
  
    fee_structures: {
      label: 'Fee Structure', singular: 'Fee', read: [...M, 'accountant', 'receptionist'], write: ['admin', 'accountant'],
      orderBy: '(SELECT sort_order FROM classes c WHERE c.id = t.class_id), t.fee_head_id', filters: ['class_id', 'fee_head_id'], pageMax: 1000,
      fields: [
        ref('class_id', 'Class', 'classes', { ...req, ...L }),
        ref('fee_head_id', 'Fee head', 'fee_heads', { ...req, ...L }),
        f('amount', 'Amount (Rs)', 'money', { ...req, ...L, min: 0 }),
        f('due_month', 'Charged in month (1-12)', 'number', { ...L, min: 1, max: 12, help: 'Only for Annual heads, e.g. 4 = April' }),
      ],
    },
  
    expenses: {
      label: 'Expenses', singular: 'Expense', read: [...M, 'accountant'], write: ['admin', 'accountant'],
      orderBy: 't.date DESC, t.id DESC', search: ['description', 'paid_to', 'voucher_no'], filters: ['category', 'method'],
      fields: [
        f('voucher_no', 'Voucher #', 'text', { ...L, help: 'Leave blank to auto-generate' }),
        f('date', 'Date', 'date', { ...req, ...L }),
        f('category', 'Category', 'select', { ...req, ...L, options: OPTIONS.expense }),
        f('description', 'Description', 'text', L),
        f('amount', 'Amount (Rs)', 'money', { ...req, ...L, min: 1 }),
        f('paid_to', 'Paid to', 'text', L),
        f('method', 'Method', 'select', { options: OPTIONS.payMethods }),
      ],
      beforeSave(row, user, existing) {
        if (!existing) {
          row.created_by = user.id;
          if (!row.voucher_no) row.voucher_no = `EV-${Date.now().toString(36).toUpperCase()}`;
        }
      },
      hiddenCols: ['created_by'],
    },
  
    income: {
      label: 'Other Income', singular: 'Income entry', read: [...M, 'accountant'], write: ['admin', 'accountant'],
      orderBy: 't.date DESC, t.id DESC', search: ['description', 'received_from'], filters: ['category'],
      fields: [
        f('date', 'Date', 'date', { ...req, ...L }),
        f('category', 'Category', 'select', { ...req, ...L, options: OPTIONS.income }),
        f('description', 'Description', 'text', L),
        f('amount', 'Amount (Rs)', 'money', { ...req, ...L, min: 1 }),
        f('received_from', 'Received from', 'text', L),
      ],
      beforeSave(row, user, existing) { if (!existing) row.created_by = user.id; },
      hiddenCols: ['created_by'],
    },
  
    books: {
      label: 'Library Books', singular: 'Book', read: CAMPUS_EVERYONE, write: [...M, 'librarian'],
      orderBy: 't.title', search: ['title', 'author', 'isbn', 'accession_no', 'publisher'], filters: ['category', 'language'],
      fields: [
        f('accession_no', 'Accession #', 'text', { ...L, help: 'Leave blank to auto-generate' }),
        f('title', 'Title', 'text', { ...req, ...L }),
        f('author', 'Author', 'text', L),
        f('publisher', 'Publisher'),
        f('isbn', 'ISBN'),
        f('category', 'Category', 'select', { ...L, options: OPTIONS.bookCategories }),
        f('language', 'Language', 'select', { ...L, options: ['English', 'Urdu', 'Arabic', 'Other'] }),
        f('rack', 'Rack / Shelf', 'text', L),
        f('copies', 'Total copies', 'number', { ...req, ...L, min: 0 }),
        f('available', 'Available', 'number', { ...L, readonly: true }),
      ],
      async beforeSave(row, user, existing) {
        const sid = access.schoolId(user);
        const copies = Number(row.copies ?? existing?.copies ?? 1);
        if (!existing) {
          row.available = copies;
          if (!row.accession_no) row.accession_no = `LIB-${String((await get('SELECT COUNT(*) n FROM books WHERE school_id = ?', sid)).n + 1).padStart(5, '0')}`;
        } else {
          const issued = existing.copies - existing.available;
          if (copies < issued) throw bad(`${issued} copies are currently issued; total copies cannot be lower than that.`);
          row.available = copies - issued;
        }
      },
      inUse: [{ sql: "SELECT COUNT(*) n FROM book_issues WHERE book_id = ? AND status = 'Issued'", label: 'issued copies' }],
    },
  
    book_issues: {
      label: 'Issued Books', singular: 'Issue', read: [...M, 'librarian'], write: [], readOnly: true,
      orderBy: "CASE t.status WHEN 'Issued' THEN 0 ELSE 1 END, t.due_date", filters: ['status', 'borrower_type', 'student_id', 'staff_id'],
      fields: [
        ref('book_id', 'Book', 'books', L),
        f('borrower_type', 'Borrower', 'select', { ...L, options: ['Student', 'Staff'] }),
        ref('student_id', 'Student', 'students', L),
        ref('staff_id', 'Staff', 'staff', L),
        f('issue_date', 'Issued', 'date', L),
        f('due_date', 'Due', 'date', L),
        f('return_date', 'Returned', 'date', L),
        f('fine', 'Fine', 'money', L),
        f('status', 'Status', 'select', { ...L, options: ['Issued', 'Returned', 'Lost'] }),
      ],
    },
  
    vehicles: {
      label: 'Vehicles', singular: 'Vehicle', read: [...M, 'transport', 'accountant'], write: [...M, 'transport'], orderBy: 't.reg_no',
      search: ['reg_no', 'driver_name', 'model'],
      fields: [
        f('reg_no', 'Registration #', 'text', { ...req, ...L, placeholder: 'LEA-1234' }),
        f('model', 'Make / model', 'text', { ...L, placeholder: 'Toyota Hiace 2019' }),
        f('type', 'Type', 'select', { ...L, options: ['Van', 'Hiace', 'Coaster', 'Bus', 'Car'] }),
        f('capacity', 'Seats', 'number', { ...L, min: 1 }),
        f('driver_name', 'Driver', 'text', L),
        f('driver_phone', 'Driver mobile', 'phone', L),
        f('driver_license', 'Driving licence #'),
        f('conductor_name', 'Conductor / helper'),
        f('status', 'Status', 'select', { ...L, options: ['Active', 'In Workshop', 'Retired'] }),
      ],
    },
  
    routes: {
      label: 'Transport Routes', singular: 'Route', read: [...M, 'transport', 'accountant', 'receptionist'], write: [...M, 'transport'], orderBy: 't.name',
      fields: [
        f('name', 'Route', 'text', { ...req, ...L, placeholder: 'Route 1 – Johar Town' }),
        ref('vehicle_id', 'Vehicle', 'vehicles', L),
        f('stops', 'Stops (in order)', 'textarea', L),
        f('pickup_time', 'Pick-up', 'time', L),
        f('drop_time', 'Drop-off', 'time', L),
        f('monthly_fare', 'Monthly fare (Rs)', 'money', { ...L, min: 0 }),
      ],
      extraCols: [{ name: 'riders', label: 'Students', sql: "(SELECT COUNT(*) FROM students s WHERE s.route_id = t.id AND s.status = 'Active')" }],
    },
  
    hostels: {
      label: 'Hostels', singular: 'Hostel', read: [...M, 'warden', 'accountant'], write: [...M, 'warden'], orderBy: 't.name',
      fields: [
        f('name', 'Hostel', 'text', { ...req, ...L }),
        f('type', 'Type', 'select', { ...req, ...L, options: ['Boys', 'Girls'] }),
        ref('warden_id', 'Warden', 'staff', L),
        f('address', 'Address', 'textarea'),
      ],
      extraCols: [{ name: 'residents', label: 'Residents', sql: "(SELECT COUNT(*) FROM students s JOIN hostel_rooms hr ON hr.id = s.room_id WHERE hr.hostel_id = t.id AND s.status = 'Active')" }],
    },
  
    hostel_rooms: {
      label: 'Hostel Rooms', singular: 'Room', read: [...M, 'warden', 'accountant'], write: [...M, 'warden'],
      orderBy: 't.hostel_id, t.room_no', filters: ['hostel_id'],
      fields: [
        ref('hostel_id', 'Hostel', 'hostels', { ...req, ...L }),
        f('room_no', 'Room #', 'text', { ...req, ...L }),
        f('room_type', 'Type', 'select', { ...L, options: ['Single', 'Double', 'Triple', 'Dormitory'] }),
        f('capacity', 'Beds', 'number', { ...L, min: 1 }),
        f('monthly_fee', 'Monthly fee (Rs)', 'money', { ...L, min: 0 }),
      ],
      extraCols: [{ name: 'occupied', label: 'Occupied', sql: "(SELECT COUNT(*) FROM students s WHERE s.room_id = t.id AND s.status = 'Active')" }],
    },
  
    enquiries: {
      label: 'Admission Enquiries', singular: 'Enquiry', read: [...M, 'receptionist'], write: [...M, 'receptionist'],
      orderBy: 't.date DESC, t.id DESC', search: ['student_name', 'father_name', 'phone'], filters: ['status', 'source'],
      fields: [
        f('date', 'Date', 'date', { ...req, ...L }),
        f('student_name', 'Student name', 'text', { ...req, ...L }),
        f('father_name', 'Father name', 'text', L),
        f('phone', 'Mobile', 'phone', { ...req, ...L }),
        f('class_sought', 'Class sought', 'text', L),
        f('previous_school', 'Previous school'),
        f('source', 'Source', 'select', { ...L, options: OPTIONS.enquirySources }),
        f('status', 'Status', 'select', { ...L, options: ['New', 'Follow-up', 'Test Scheduled', 'Admitted', 'Not Interested'] }),
        f('follow_up_date', 'Follow-up on', 'date', L),
        f('notes', 'Notes', 'textarea'),
      ],
    },
  
    visitors: {
      label: 'Visitor Book', singular: 'Visitor', read: [...M, 'receptionist'], write: [...M, 'receptionist'],
      orderBy: 't.date DESC, t.in_time DESC', search: ['name', 'cnic', 'phone', 'to_meet'],
      fields: [
        f('date', 'Date', 'date', { ...req, ...L }),
        f('name', 'Visitor name', 'text', { ...req, ...L }),
        f('cnic', 'CNIC', 'cnic'),
        f('phone', 'Mobile', 'phone', L),
        f('purpose', 'Purpose', 'text', L),
        f('to_meet', 'To meet', 'text', L),
        f('persons', 'Persons', 'number', { min: 1 }),
        f('in_time', 'Time in', 'time', L),
        f('out_time', 'Time out', 'time', L),
      ],
    },
  
    complaints: {
      label: 'Complaints', singular: 'Complaint', read: [...M, 'receptionist'], write: [...M, 'receptionist'],
      orderBy: "CASE t.status WHEN 'Open' THEN 0 WHEN 'In Progress' THEN 1 ELSE 2 END, t.date DESC", search: ['complainant', 'description'],
      filters: ['status', 'category'],
      fields: [
        f('date', 'Date', 'date', { ...req, ...L }),
        f('complainant', 'Complainant', 'text', { ...req, ...L }),
        f('complainant_type', 'Type', 'select', { ...L, options: ['Parent', 'Student', 'Staff', 'Other'] }),
        f('phone', 'Mobile', 'phone'),
        f('category', 'Category', 'select', { ...L, options: OPTIONS.complaintCategories }),
        f('description', 'Complaint', 'textarea', { ...req, ...L }),
        f('status', 'Status', 'select', { ...L, options: ['Open', 'In Progress', 'Resolved'] }),
        f('action_taken', 'Action taken', 'textarea'),
      ],
      hiddenCols: ['user_id'],
    },
  
    notices: {
      label: 'Notice Board', singular: 'Notice', read: STAFF_ROLES, write: [...M, 'receptionist'],
      orderBy: 't.is_pinned DESC, t.publish_date DESC', search: ['title', 'body'], filters: ['audience'],
      fields: [
        f('title', 'Title', 'text', { ...req, ...L }),
        f('body', 'Notice', 'textarea', { ...req }),
        f('audience', 'Audience', 'select', { ...req, ...L, options: ['All', 'Staff', 'Teachers', 'Students', 'Parents'] }),
        f('publish_date', 'Publish on', 'date', { ...req, ...L }),
        f('expires_on', 'Expires on', 'date', L),
        f('is_pinned', 'Pinned', 'bool', L),
      ],
      beforeSave(row, user, existing) { if (!existing) row.posted_by = user.id; },
      hiddenCols: ['posted_by'],
    },
  
    events: {
      label: 'Events & Holidays', singular: 'Event', read: CAMPUS_EVERYONE, write: M,
      orderBy: 't.start_date', filters: ['type'],
      fields: [
        f('title', 'Title', 'text', { ...req, ...L }),
        f('type', 'Type', 'select', { ...req, ...L, options: ['Holiday', 'Event', 'Exam', 'Meeting', 'Sports'] }),
        f('start_date', 'From', 'date', { ...req, ...L }),
        f('end_date', 'To', 'date', L),
        f('description', 'Details', 'textarea'),
      ],
    },
  
    exams: {
      label: 'Exams', singular: 'Exam', read: STAFF_ROLES, write: M, orderBy: 't.start_date DESC',
      fields: [
        f('name', 'Exam', 'text', { ...req, ...L, placeholder: 'First Term 2026' }),
        f('term', 'Term', 'select', { ...req, ...L, options: ['Monthly Test', 'First Term', 'Mid Term', 'Send-up', 'Final Term', 'Semester Mid', 'Semester Final'] }),
        ref('session_id', 'Session', 'academic_sessions', L),
        f('start_date', 'Starts', 'date', L),
        f('end_date', 'Ends', 'date', L),
        f('is_published', 'Result published', 'bool', { ...L, help: 'Students and parents can see results only after publishing' }),
      ],
      inUse: [{ sql: 'SELECT COUNT(*) n FROM marks WHERE exam_id = ?', label: 'marks entries' }],
    },
  
    exam_schedule: {
      label: 'Date Sheet', singular: 'Paper', read: STAFF_ROLES, write: M,
      orderBy: 't.exam_id DESC, t.date, t.start_time', filters: ['exam_id', 'class_id'], pageMax: 1000,
      fields: [
        ref('exam_id', 'Exam', 'exams', { ...req, ...L }),
        ref('class_id', 'Class', 'classes', { ...req, ...L }),
        ref('subject_id', 'Subject', 'subjects', { ...req, ...L }),
        f('date', 'Date', 'date', { ...req, ...L }),
        f('start_time', 'Starts', 'time', L),
        f('end_time', 'Ends', 'time', L),
        f('total_marks', 'Total marks', 'number', { ...L, min: 1 }),
        f('room', 'Hall / Room', 'text', L),
      ],
    },
  
    homework: {
      label: 'Homework / Diary', singular: 'Homework', read: [...M, 'teacher'], write: [...M, 'teacher'],
      orderBy: 't.date DESC, t.id DESC', filters: ['section_id', 'subject_id'], search: ['title', 'details'],
      scope: async (u) => (u.role === 'teacher' ? { where: `t.section_id IN (${inList(await teacherSectionIds(u))})` } : null),
      fields: [
        ref('section_id', 'Class / Section', 'sections', { ...req, ...L }),
        ref('subject_id', 'Subject', 'subjects', L),
        f('date', 'Date', 'date', { ...req, ...L }),
        f('due_date', 'Submit by', 'date', L),
        f('title', 'Title', 'text', { ...req, ...L }),
        f('details', 'Details', 'textarea'),
        ref('teacher_id', 'Teacher', 'staff', { ...L, readonly: true }),
      ],
      async beforeSave(row, user, existing) {
        if (user.role === 'teacher') {
          if (!(await teacherSectionIds(user)).includes(Number(row.section_id ?? existing?.section_id))) {
            throw bad('You can only post homework for your own classes.');
          }
          if (existing && existing.teacher_id !== user.staff_id) throw bad('You can only edit homework you posted.');
        }
        if (!existing) row.teacher_id = user.staff_id ?? row.teacher_id ?? null;
      },
      beforeDelete(existing, user) {
        if (user.role === 'teacher' && existing.teacher_id !== user.staff_id) throw bad('You can only delete homework you posted.');
      },
    },
  
    leave_requests: {
      label: 'Leave Requests', singular: 'Leave request', read: M, write: [], readOnly: true,
      orderBy: "CASE t.status WHEN 'Pending' THEN 0 ELSE 1 END, t.created_at DESC", filters: ['status', 'applicant_type'],
      fields: [
        f('applicant_name', 'Applicant', 'text', L),
        f('applicant_type', 'Type', 'select', { ...L, options: ['Staff', 'Student'] }),
        f('leave_type', 'Leave', 'select', { ...L, options: ['Casual', 'Sick', 'Earned', 'Maternity', 'Other'] }),
        f('from_date', 'From', 'date', L),
        f('to_date', 'To', 'date', L),
        f('reason', 'Reason', 'textarea', L),
        f('status', 'Status', 'select', { ...L, options: ['Pending', 'Approved', 'Rejected'] }),
      ],
    },
  
    sms_log: {
      label: 'SMS Log', singular: 'SMS', read: [...M, 'receptionist', 'accountant'], write: [], readOnly: true,
      orderBy: 't.id DESC', search: ['recipient', 'phone', 'message'], filters: ['category'],
      fields: [
        f('created_at', 'Sent at', 'text', L),
        f('recipient', 'Recipient', 'text', L),
        f('phone', 'Mobile', 'phone', L),
        f('category', 'Category', 'text', L),
        f('message', 'Message', 'textarea', L),
        f('status', 'Status', 'text', L),
      ],
    },
  
    inventory_items: {
      label: 'Inventory / Store', singular: 'Item', read: [...M, 'accountant'], write: [...M, 'accountant'], orderBy: 't.name',
      search: ['name', 'category', 'location'], filters: ['category'],
      fields: [
        f('name', 'Item', 'text', { ...req, ...L }),
        f('category', 'Category', 'select', { ...L, options: ['Stationery', 'Furniture', 'Lab Equipment', 'Sports', 'IT Equipment', 'Cleaning', 'Uniform', 'Books', 'Other'] }),
        f('unit', 'Unit', 'text', L),
        f('quantity', 'In stock', 'number', { ...L, min: 0 }),
        f('reorder_level', 'Re-order at', 'number', { ...L, min: 0 }),
        f('unit_price', 'Unit price (Rs)', 'money', { ...L, min: 0 }),
        f('location', 'Store / location', 'text', L),
      ],
    },
  
    grading_scales: {
      label: 'Grading Scales', singular: 'Grade band', read: STAFF_ROLES, write: M,
      orderBy: 't.scheme, t.min_percent DESC', filters: ['scheme'], pageMax: 500,
      fields: [
        f('scheme', 'Scheme', 'text', { ...req, ...L, help: 'e.g. IBCC 2026 (40% pass), Legacy BISE (33% pass), HEC (BS)' }),
        f('grade', 'Grade', 'text', { ...req, ...L }),
        f('min_percent', 'From %', 'number', { ...req, ...L, min: 0, max: 100 }),
        f('remarks', 'Remarks', 'text', L),
        f('grade_point', 'Grade point (GPA)', 'number', { ...L, min: 0, max: 5 }),
        f('is_fail', 'Counts as fail', 'bool', L),
      ],
    },
  
    certificates: {
      label: 'Issued Certificates', singular: 'Certificate', read: [...M, 'receptionist'], write: [], readOnly: true,
      orderBy: 't.id DESC', filters: ['type', 'student_id'],
      fields: [
        f('serial_no', 'Serial #', 'text', L),
        f('type', 'Certificate', 'select', { ...L, options: ['School Leaving', 'Character', 'Bonafide', 'Provisional'] }),
        ref('student_id', 'Student', 'students', L),
        f('issued_on', 'Issued on', 'date', L),
        f('remarks', 'Remarks', 'text', L),
      ],
    },
  
    audit_log: {
      label: 'Audit Log', singular: 'Entry', read: ['admin', 'superadmin'], write: [], readOnly: true, orderBy: 't.id DESC',
      search: ['username', 'action', 'entity', 'details'], filters: ['entity', 'action'],
      fields: [
        f('at', 'When', 'text', L),
        f('username', 'User', 'text', L),
        f('action', 'Action', 'text', L),
        f('entity', 'Module', 'text', L),
        f('entity_id', 'Record', 'number', L),
        f('details', 'Details', 'text', L),
        f('ip', 'IP address', 'text', L),
      ],
    },
  };

  return Object.fromEntries(Object.entries(defs).map(([key, def]) => [key, { ...def, key, table: def.table || key } as ResourceDef]));
}
