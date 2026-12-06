import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { conflict, bad, notFound } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { hashPassword, randomPassword } from '../../common/utils/passwords.js';
import { lastMonths, today } from '../../common/utils/dates.js';
import type {
  ContactSchoolDto,
  CreateSchoolDto,
  RegisterSchoolDto,
  UpdateSchoolDto,
} from './platform.schemas.js';

const PUBLIC_COLS = `
  id, slug, name, short_name, type, city, province, address, phone, email, website,
  principal_name, tagline, description, affiliation, emis_code, established,
  levels, fee_range,
  CASE WHEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active') > 0
       THEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active')
       ELSE student_count END AS student_count,
  CASE WHEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave')) > 0
       THEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave'))
       ELSE staff_count END AS staff_count,
  logo_color, logo_url, cover_image_url, gallery, source_url, is_claimed, status, is_featured, created_at, updated_at
`;

const ADMIN_COLS_LIST = [
  'id', 'slug', 'name', 'short_name', 'type', 'city', 'province', 'address', 'phone', 'email', 'website',
  'principal_name', 'tagline', 'description', 'affiliation', 'emis_code', 'established',
  'levels', 'fee_range', 'student_count', 'staff_count', 'logo_color', 'status', 'is_featured',
  'logo_url', 'cover_image_url', 'gallery', 'source_url', 'is_claimed',
  'admin_name', 'admin_username', 'admin_phone', 'admin_email', 'rejection_reason',
  'approved_by', 'approved_at', 'created_at', 'updated_at',
] as const;

const ADMIN_COLS = ADMIN_COLS_LIST.join(', ');
const ADMIN_COLS_S = ADMIN_COLS_LIST.map((c) => `s.${c}`).join(', ');

const DEFAULT_TAX_SLABS = JSON.stringify([
  { upto: 600000, fixed: 0, rate: 0 },
  { upto: 1200000, fixed: 0, rate: 0.01 },
  { upto: 2200000, fixed: 6000, rate: 0.11 },
  { upto: 3200000, fixed: 116000, rate: 0.23 },
  { upto: 4100000, fixed: 346000, rate: 0.30 },
  { upto: null, fixed: 616000, rate: 0.35 },
]);

const DEFAULT_GRADING_SCALES: Record<string, [string, number, string, number | null, number][]> = {
  'IBCC 2026 (40% pass)': [
    ['A++', 96, 'Outstanding', null, 0], ['A+', 91, 'Excellent', null, 0], ['A', 86, 'Very Good', null, 0],
    ['B++', 81, 'Good', null, 0], ['B+', 76, 'Good', null, 0], ['B', 71, 'Above Average', null, 0],
    ['C+', 61, 'Average', null, 0], ['C', 51, 'Fair', null, 0], ['D', 40, 'Pass', null, 0], ['U', 0, 'Ungraded (Fail)', null, 1],
  ],
  'Legacy BISE (33% pass)': [
    ['A+', 80, 'Exceptional', null, 0], ['A', 70, 'Excellent', null, 0], ['B', 60, 'Very Good', null, 0],
    ['C', 50, 'Good', null, 0], ['D', 40, 'Fair', null, 0], ['E', 33, 'Satisfactory', null, 0], ['F', 0, 'Fail', null, 1],
  ],
  'HEC (BS)': [
    ['A', 85, 'Excellent', 4.0, 0], ['A-', 80, 'Very Good', 3.67, 0], ['B+', 75, 'Good', 3.33, 0],
    ['B', 71, 'Good', 3.0, 0], ['B-', 68, 'Above Average', 2.67, 0], ['C+', 64, 'Average', 2.33, 0],
    ['C', 61, 'Average', 2.0, 0], ['C-', 58, 'Below Average', 1.67, 0], ['D+', 54, 'Pass', 1.33, 0],
    ['D', 50, 'Pass', 1.0, 0], ['F', 0, 'Fail', 0, 1],
  ],
};

const DEFAULT_FEE_HEADS: [string, 'Monthly' | 'Annual' | 'One-time', number, string][] = [
  ['Tuition Fee', 'Monthly', 1, 'Monthly tuition charges'],
  ['Admission Fee', 'One-time', 0, 'One-time admission registration fee'],
  ['Examination Fee', 'Annual', 0, 'Annual assessment and exam charges'],
  ['Transport Fee', 'Monthly', 0, 'Monthly school transport fare'],
  ['Hostel Fee', 'Monthly', 0, 'Monthly hostel accommodation fee'],
  ['Late Payment Fine', 'One-time', 0, 'Fine applied after due date'],
];

const UPDATABLE_FIELDS = [
  'name', 'short_name', 'type', 'city', 'province', 'address', 'phone', 'email', 'website',
  'principal_name', 'tagline', 'description', 'affiliation', 'emis_code', 'established',
  'levels', 'fee_range', 'student_count', 'staff_count', 'logo_color', 'status', 'is_featured',
  'logo_url', 'cover_image_url', 'gallery', 'source_url', 'is_claimed',
  'admin_name', 'admin_phone', 'admin_email', 'rejection_reason',
] as const;

/** Column value for a listing field from a validated request value. */
function listingValue(key: string, value: unknown): unknown {
  if (key === 'is_featured' || key === 'is_claimed') return value ? 1 : 0;
  if (key === 'gallery') return Array.isArray(value) && value.length ? JSON.stringify(value) : null;
  if (key === 'logo_url' || key === 'cover_image_url' || key === 'source_url') return value || null;
  return value;
}

/** gallery is stored as a JSON array of https URLs. */
export function withGallery<T extends Row | undefined>(row: T): T {
  if (!row || !('gallery' in row)) return row;
  let list: unknown = [];
  try { list = row.gallery ? JSON.parse(String(row.gallery)) : []; } catch { list = []; }
  return { ...row, gallery: Array.isArray(list) ? list.filter((u) => typeof u === 'string') : [] };
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'institution';

@Injectable()
export class PlatformService implements OnModuleInit {
  private readonly logger = new Logger(PlatformService.name);

  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  onModuleInit() {
    this.ensureEnvBootstrap();
  }

  /**
   * Optional environment-driven Superadmin bootstrap (zero hardcoded secrets).
   * Set BOOTSTRAP_SUPERADMIN_USERNAME and BOOTSTRAP_SUPERADMIN_PASSWORD only for initial provisioning.
   */
  ensureEnvBootstrap() {
    const hasSuper = this.db.get("SELECT id FROM users WHERE role = 'superadmin' LIMIT 1");
    if (hasSuper) return;
    const username = process.env.BOOTSTRAP_SUPERADMIN_USERNAME?.trim();
    const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;
    if (username && password && password.length >= 6) {
      if (!this.db.get('SELECT 1 FROM users WHERE username = ?', username)) {
        this.db.insert('users', {
          username,
          password_hash: hashPassword(password),
          role: 'superadmin',
          full_name: process.env.BOOTSTRAP_SUPERADMIN_NAME?.trim() || 'Platform Superadmin',
          email: process.env.BOOTSTRAP_SUPERADMIN_EMAIL?.trim() || null,
          active: 1,
        });
        this.logger.log(`Provisioned initial Superadmin "${username}" from environment.`);
      }
    } else {
      this.logger.warn('No Superadmin account exists yet. Run "npm run bootstrap" in taleem360 to create one.');
    }
  }

  /** Provision clean standard configuration, board grading scales, academic session, and fee heads for a new campus. */
  initializeSchoolDefaults(schoolId: number, school: Row) {
    const { get, insert, setSetting } = this.db;
    const defaults: Record<string, string> = {
      school_name: school.name || '',
      school_short: school.short_name || '',
      tagline: school.tagline || '',
      address: school.address || '',
      city: school.city || '',
      phone: school.phone || '',
      email: school.email || '',
      website: school.website || '',
      principal_name: school.principal_name || '',
      established: school.established || '',
      affiliation: school.affiliation || '',
      emis_code: school.emis_code || '',
      late_fee: '300',
      late_fee_cap_percent: '10',
      fee_due_day: '10',
      library_fine_per_day: '10',
      lost_book_fine: '1000',
      eobi_employee_share: '400',
      sms_signature: school.short_name || school.name || '',
      currency: 'PKR',
      school_start_time: '07:45',
      school_end_time: '13:30',
      grading_scheme_school: 'IBCC 2026 (40% pass)',
      grading_scheme_ug: 'HEC (BS)',
      income_tax_slabs: DEFAULT_TAX_SLABS,
    };
    for (const [k, v] of Object.entries(defaults)) {
      if (!get('SELECT 1 FROM school_settings WHERE school_id = ? AND key = ?', schoolId, k)) {
        setSetting(k, v, schoolId);
      }
    }

    if (this.db.num('SELECT COUNT(*) n FROM grading_scales WHERE school_id = ?', schoolId) === 0) {
      for (const [scheme, rows] of Object.entries(DEFAULT_GRADING_SCALES)) {
        for (const [grade, min_percent, remarks, grade_point, is_fail] of rows) {
          insert('grading_scales', { school_id: schoolId, scheme, min_percent, grade, remarks, grade_point, is_fail });
        }
      }
    }

    if (this.db.num('SELECT COUNT(*) n FROM academic_sessions WHERE school_id = ?', schoolId) === 0) {
      const now = today();
      const y = Number(now.slice(0, 4));
      const m = Number(now.slice(5, 7));
      const sy = m >= 4 ? y : y - 1;
      insert('academic_sessions', {
        school_id: schoolId,
        name: `${sy}-${String(sy + 1).slice(2)}`,
        start_date: `${sy}-04-01`,
        end_date: `${sy + 1}-03-31`,
        is_current: 1,
      });
    }

    if (this.db.num('SELECT COUNT(*) n FROM fee_heads WHERE school_id = ?', schoolId) === 0) {
      for (const [name, frequency, concession_applies, description] of DEFAULT_FEE_HEADS) {
        insert('fee_heads', { school_id: schoolId, name, frequency, concession_applies, description });
      }
    }
  }

  // ──────────── Public Marketplace & Signup ────────────

  marketplace(query: { city?: string; type?: string; q?: string; featured?: string }) {
    const where = ["status = 'Approved'"];
    const params: unknown[] = [];

    if (query.city && query.city !== 'All') {
      where.push('LOWER(city) = LOWER(?)');
      params.push(query.city.trim());
    }
    if (query.type && query.type !== 'All') {
      where.push('type = ?');
      params.push(query.type.trim());
    }
    if (query.featured === '1' || query.featured === 'true') {
      where.push('is_featured = 1');
    }
    if (query.q?.trim()) {
      const like = `%${query.q.trim()}%`;
      where.push('(name LIKE ? OR city LIKE ? OR levels LIKE ? OR affiliation LIKE ? OR tagline LIKE ? OR address LIKE ?)');
      params.push(like, like, like, like, like, like);
    }

    const schools = this.db.all<Row>(
      `SELECT ${PUBLIC_COLS} FROM schools WHERE ${where.join(' AND ')} ORDER BY is_featured DESC, city ASC, student_count DESC, name ASC`,
      ...params,
    );

    const cities = this.db.all<{ city: string; count: number }>(
      `SELECT city, COUNT(*) AS count FROM schools WHERE status = 'Approved' GROUP BY city ORDER BY count DESC, city ASC`,
    );

    const types = this.db.all<{ type: string; count: number }>(
      `SELECT type, COUNT(*) AS count FROM schools WHERE status = 'Approved' GROUP BY type ORDER BY count DESC`,
    );

    const stats = this.db.get<{ totalInstitutions: number; totalCities: number; totalStudents: number; totalStaff: number }>(
      `SELECT COUNT(*) AS totalInstitutions,
              COUNT(DISTINCT city) AS totalCities,
              COALESCE(SUM(CASE WHEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active') > 0
                                THEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active')
                                ELSE student_count END), 0) AS totalStudents,
              COALESCE(SUM(CASE WHEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave')) > 0
                                THEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave'))
                                ELSE staff_count END), 0) AS totalStaff
       FROM schools WHERE status = 'Approved'`,
    );

    return { schools: schools.map(withGallery), cities, types, stats };
  }

  publicSchoolDetail(slugOrId: string) {
    const isNum = /^\d+$/.test(slugOrId);
    const school = this.db.get<Row>(
      `SELECT ${PUBLIC_COLS} FROM schools WHERE status = 'Approved' AND ${isNum ? 'id = ?' : 'slug = ?'}`,
      isNum ? Number(slugOrId) : slugOrId,
    );
    if (!school) throw notFound('Institution not found.');
    return withGallery(school);
  }

  contactSchool(schoolId: number, dto: ContactSchoolDto) {
    const school = this.db.get<Row>("SELECT id, name, city, is_claimed FROM schools WHERE id = ? AND status = 'Approved'", schoolId);
    if (!school) throw notFound('Institution not found or not currently active on the marketplace.');
    // A directory listing has nobody on Taleem360 to read the message: visitors use the school's own phone or website.
    if (!school.is_claimed) throw bad('This institution has not joined Taleem360 yet. Please contact it directly by phone or through its official website.');

    const id = this.db.insert('school_inquiries', {
      school_id: school.id,
      sender_name: dto.sender_name,
      sender_phone: dto.sender_phone,
      sender_email: dto.sender_email || null,
      program_sought: dto.program_sought || null,
      message: dto.message,
      status: 'New',
    });
    this.db.audit(null, 'marketplace-contact', 'school_inquiries', id, { school: school.name, city: school.city });
    return { ok: true, id, schoolName: school.name };
  }

  registerSchool(dto: RegisterSchoolDto) {
    this.assertUsernameAvailable(dto.admin_username);
    const slug = this.uniqueSlug(dto.name, dto.city);
    const id = this.db.tx(() => {
      const newId = this.db.insert('schools', {
        slug,
        name: dto.name,
        short_name: dto.short_name || dto.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 6).toUpperCase(),
        type: dto.type,
        city: dto.city,
        province: dto.province,
        address: dto.address || null,
        phone: dto.phone,
        email: dto.email || null,
        website: dto.website || null,
        principal_name: dto.principal_name || dto.admin_name,
        tagline: dto.tagline || null,
        description: dto.description || null,
        affiliation: dto.affiliation || null,
        emis_code: dto.emis_code || null,
        established: dto.established || null,
        levels: dto.levels || null,
        fee_range: dto.fee_range || null,
        student_count: dto.student_count ?? 0,
        staff_count: dto.staff_count ?? 0,
        logo_color: dto.logo_color || '#0f5257',
        status: 'Pending',
        is_featured: 0,
        admin_name: dto.admin_name,
        admin_username: dto.admin_username,
        admin_phone: dto.admin_phone || dto.phone,
        admin_email: dto.admin_email || dto.email || null,
        pending_password_hash: hashPassword(dto.password),
      });
      this.db.audit(null, 'school-register', 'schools', newId, { name: dto.name, city: dto.city, type: dto.type });
      return newId;
    });

    return {
      ok: true,
      id,
      slug,
      name: dto.name,
      status: 'Pending',
      message: 'Registration request submitted. Our Superadmin will review and approve your institution shortly.',
    };
  }

  // ──────────── Superadmin Analytics & Reports ────────────

  dashboard() {
    const { get, all, num } = this.db;
    const summary = get<{
      totalSchools: number;
      approvedSchools: number;
      pendingSchools: number;
      rejectedSchools: number;
      suspendedSchools: number;
      totalCities: number;
      totalStudents: number;
      totalStaff: number;
      featuredSchools: number;
    }>(`
      SELECT COUNT(*) AS totalSchools,
             COALESCE(SUM(status = 'Approved'), 0) AS approvedSchools,
             COALESCE(SUM(status = 'Pending'), 0) AS pendingSchools,
             COALESCE(SUM(status = 'Rejected'), 0) AS rejectedSchools,
             COALESCE(SUM(status = 'Suspended'), 0) AS suspendedSchools,
             COUNT(DISTINCT city) AS totalCities,
             COALESCE(SUM(CASE WHEN status = 'Approved' THEN
               CASE WHEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active') > 0
                    THEN (SELECT COUNT(*) FROM students st WHERE st.school_id = schools.id AND st.status = 'Active')
                    ELSE student_count END
             ELSE 0 END), 0) AS totalStudents,
             COALESCE(SUM(CASE WHEN status = 'Approved' THEN
               CASE WHEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave')) > 0
                    THEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = schools.id AND sf.status IN ('Active','On Leave'))
                    ELSE staff_count END
             ELSE 0 END), 0) AS totalStaff,
             COALESCE(SUM(is_featured = 1 AND status = 'Approved'), 0) AS featuredSchools
      FROM schools
    `);

    const totalInquiries = num('SELECT COUNT(*) n FROM school_inquiries');
    const newInquiries = num("SELECT COUNT(*) n FROM school_inquiries WHERE status = 'New'");
    const totalUsers = num("SELECT COUNT(*) n FROM users WHERE role <> 'superadmin'");

    const byCity = all(`
      SELECT s.city AS label,
             COUNT(*) AS value,
             SUM(s.status = 'Approved') AS approved,
             SUM(s.status = 'Pending') AS pending,
             COALESCE(SUM(s.student_count), 0) AS students,
             (SELECT COUNT(*) FROM school_inquiries q JOIN schools s2 ON s2.id = q.school_id WHERE s2.city = s.city) AS inquiries
      FROM schools s
      GROUP BY s.city
      ORDER BY value DESC, students DESC
    `);

    const byType = all(`
      SELECT type AS label,
             COUNT(*) AS value,
             SUM(status = 'Approved') AS approved,
             COALESCE(SUM(student_count), 0) AS students
      FROM schools
      GROUP BY type
      ORDER BY value DESC
    `);

    const months = lastMonths(6);
    const trend = months.map((m) => ({
      label: new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'short' }),
      value: num('SELECT COUNT(*) n FROM schools WHERE substr(created_at, 1, 7) = ?', m),
      value2: num('SELECT COUNT(*) n FROM school_inquiries WHERE substr(created_at, 1, 7) = ?', m),
    }));

    const pendingRequests = all(
      `SELECT ${ADMIN_COLS} FROM schools WHERE status = 'Pending' ORDER BY created_at DESC`,
    );

    const recentInquiries = all(`
      SELECT q.*, s.name AS school_name, s.city AS school_city
      FROM school_inquiries q
      JOIN schools s ON s.id = q.school_id
      ORDER BY q.id DESC LIMIT 8
    `);

    const recentAudit = all(`
      SELECT id, school_id, at, username, action, entity, entity_id, details
      FROM audit_log ORDER BY id DESC LIMIT 10
    `);

    return {
      summary: {
        ...summary,
        totalInquiries,
        newInquiries,
        totalUsers,
        approvalRate: summary.totalSchools
          ? Math.round((summary.approvedSchools / summary.totalSchools) * 100)
          : 0,
      },
      series: { byCity, byType, trend },
      pendingRequests,
      recentInquiries,
      recentAudit,
    };
  }

  reports() {
    const dash = this.dashboard();
    const cityReport = this.db.all(`
      SELECT s.city,
             s.province,
             COUNT(*) AS total,
             SUM(s.status = 'Approved') AS approved,
             SUM(s.status = 'Pending') AS pending,
             SUM(s.status = 'Suspended') AS suspended,
             SUM(s.status = 'Rejected') AS rejected,
             SUM(s.type IN ('School','School & College')) AS schools,
             SUM(s.type IN ('Academy','Coaching Center')) AS academies,
             SUM(s.type = 'College') AS colleges,
             COALESCE(SUM(CASE WHEN (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id AND st.status = 'Active') > 0
                               THEN (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id AND st.status = 'Active')
                               ELSE s.student_count END), 0) AS students,
             COALESCE(SUM(CASE WHEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = s.id AND sf.status IN ('Active','On Leave')) > 0
                               THEN (SELECT COUNT(*) FROM staff sf WHERE sf.school_id = s.id AND sf.status IN ('Active','On Leave'))
                               ELSE s.staff_count END), 0) AS staff,
             (SELECT COUNT(*) FROM school_inquiries q JOIN schools s2 ON s2.id = q.school_id WHERE s2.city = s.city) AS inquiries
      FROM schools s
      GROUP BY s.city
      ORDER BY total DESC, students DESC
    `);

    const schoolsReport = this.db.all(`
      SELECT ${ADMIN_COLS},
             (SELECT COUNT(*) FROM school_inquiries q WHERE q.school_id = schools.id) AS inquiry_count,
             (SELECT COUNT(*) FROM users u WHERE u.school_id = schools.id) AS user_count
      FROM schools
      ORDER BY CASE status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 WHEN 'Suspended' THEN 2 ELSE 3 END, id DESC
    `);

    const inquiryStats = this.db.get(`
      SELECT COUNT(*) AS total,
             COALESCE(SUM(status = 'New'), 0) AS openCount,
             COALESCE(SUM(status = 'Contacted'), 0) AS contactedCount,
             COALESCE(SUM(status = 'Resolved'), 0) AS resolvedCount
      FROM school_inquiries
    `);

    return {
      summary: dash.summary,
      cityReport,
      typeReport: dash.series.byType,
      schoolsReport,
      inquiryStats,
    };
  }

  // ──────────── Superadmin Schools CRUD & Workflow ────────────

  listSchools(query: { status?: string; city?: string; type?: string; q?: string }) {
    const where: string[] = ['1=1'];
    const params: unknown[] = [];

    if (query.status && query.status !== 'All') {
      where.push('s.status = ?');
      params.push(query.status);
    }
    if (query.city && query.city !== 'All') {
      where.push('LOWER(s.city) = LOWER(?)');
      params.push(query.city.trim());
    }
    if (query.type && query.type !== 'All') {
      where.push('s.type = ?');
      params.push(query.type);
    }
    if (query.q?.trim()) {
      const like = `%${query.q.trim()}%`;
      where.push('(s.name LIKE ? OR s.city LIKE ? OR s.admin_name LIKE ? OR s.admin_username LIKE ? OR s.email LIKE ?)');
      params.push(like, like, like, like, like);
    }

    const rows = this.db.all<Row>(
      `SELECT ${ADMIN_COLS_S},
              (SELECT COUNT(*) FROM school_inquiries q WHERE q.school_id = s.id) AS inquiry_count,
              (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id) AS user_count
       FROM schools s
       WHERE ${where.join(' AND ')}
       ORDER BY CASE s.status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 WHEN 'Suspended' THEN 2 ELSE 3 END, s.id DESC`,
      ...params,
    );

    const cities = this.db.all<{ city: string }>('SELECT DISTINCT city FROM schools ORDER BY city').map((r) => r.city);
    return { rows: rows.map(withGallery), cities };
  }

  getSchool(id: number) {
    const school = this.adminSchool(id);
    if (!school) throw notFound('Institution not found.');
    const inquiries = this.db.all<Row>(
      'SELECT * FROM school_inquiries WHERE school_id = ? ORDER BY id DESC LIMIT 50',
      id,
    );
    const users = this.db.all<Row>(
      'SELECT id, username, role, full_name, email, phone, active, last_login, created_at FROM users WHERE school_id = ? ORDER BY id',
      id,
    );
    return { school, inquiries, users };
  }

  createSchool(superadmin: AuthUser, dto: CreateSchoolDto) {
    if (dto.admin_username) this.assertUsernameAvailable(dto.admin_username);
    const slug = this.uniqueSlug(dto.name, dto.city);
    const status = dto.status || 'Approved';
    let credentials: { username: string; password: string } | null = null;

    const id = this.db.tx(() => {
      let pendingHash: string | null = null;
      let rawPw: string | null = null;

      if (dto.admin_username) {
        rawPw = dto.password?.trim() ? dto.password : randomPassword();
        if (rawPw.length < 6) throw bad('Admin password must be at least 6 characters.', { password: 'At least 6 characters' });
        if (status === 'Pending') pendingHash = hashPassword(rawPw);
      }

      const newId = this.db.insert('schools', {
        slug,
        name: dto.name,
        short_name: dto.short_name || dto.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 6).toUpperCase(),
        type: dto.type,
        city: dto.city,
        province: dto.province,
        address: dto.address || null,
        phone: dto.phone || null,
        email: dto.email || null,
        website: dto.website || null,
        principal_name: dto.principal_name || dto.admin_name || null,
        tagline: dto.tagline || null,
        description: dto.description || null,
        affiliation: dto.affiliation || null,
        emis_code: dto.emis_code || null,
        established: dto.established || null,
        levels: dto.levels || null,
        fee_range: dto.fee_range || null,
        student_count: dto.student_count ?? 0,
        staff_count: dto.staff_count ?? 0,
        logo_color: dto.logo_color || '#0f5257',
        logo_url: listingValue('logo_url', dto.logo_url),
        cover_image_url: listingValue('cover_image_url', dto.cover_image_url),
        gallery: listingValue('gallery', dto.gallery),
        source_url: listingValue('source_url', dto.source_url),
        is_claimed: dto.is_claimed === false ? 0 : 1,
        status,
        is_featured: dto.is_featured ? 1 : 0,
        admin_name: dto.admin_name || null,
        admin_username: dto.admin_username || null,
        admin_phone: dto.admin_phone || dto.phone || null,
        admin_email: dto.admin_email || dto.email || null,
        pending_password_hash: pendingHash,
        approved_by: status === 'Approved' ? superadmin.id : null,
        approved_at: status === 'Approved' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null,
      });

      const schoolRow = this.db.get<Row>('SELECT * FROM schools WHERE id = ?', newId);
      if (status === 'Approved') {
        this.initializeSchoolDefaults(newId, schoolRow);
        if (dto.admin_username && rawPw) {
          this.db.insert('users', {
            username: dto.admin_username,
            password_hash: hashPassword(rawPw),
            role: 'admin',
            full_name: dto.admin_name || `${dto.name} Admin`,
            email: dto.admin_email || dto.email || null,
            phone: dto.admin_phone || dto.phone || null,
            school_id: newId,
            active: 1,
          });
          credentials = { username: dto.admin_username, password: rawPw };
        }
      }

      this.db.audit(superadmin, 'create', 'schools', newId, { name: dto.name, city: dto.city, status });
      return newId;
    });

    return { school: this.adminSchool(id), credentials };
  }

  updateSchool(superadmin: AuthUser, id: number, dto: UpdateSchoolDto) {
    const existing = this.db.get<Row>('SELECT * FROM schools WHERE id = ?', id);
    if (!existing) throw notFound('Institution not found.');

    const updates: Row = {};
    for (const key of UPDATABLE_FIELDS) {
      if (key in dto && (dto as Row)[key] !== undefined) {
        updates[key] = listingValue(key, (dto as Row)[key]);
      }
    }

    let credentials: { username: string; password: string } | null = null;

    this.db.tx(() => {
      if (dto.admin_username !== undefined && dto.admin_username !== existing.admin_username) {
        if (dto.admin_username) this.assertUsernameAvailable(dto.admin_username, id);
        updates.admin_username = dto.admin_username || null;
      }

      const nextStatus = (updates.status as string) || existing.status;
      if (nextStatus === 'Approved' && existing.status !== 'Approved') {
        updates.approved_by = superadmin.id;
        updates.approved_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
        updates.rejection_reason = null;
      }

      if (Object.keys(updates).length) {
        updates.updated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const cols = Object.keys(updates);
        this.db.run(
          `UPDATE schools SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
          ...cols.map((c) => updates[c]),
          id,
        );
      }

      const updated = this.db.get<Row>('SELECT * FROM schools WHERE id = ?', id);
      if (nextStatus === 'Approved') {
        this.initializeSchoolDefaults(id, updated);
        credentials = this.ensureSchoolAdminLogin(updated, dto.password || undefined);
        // a directory listing becomes the school's own once it has an admin login
        if (credentials && !updated.is_claimed) this.db.run('UPDATE schools SET is_claimed = 1 WHERE id = ?', id);
      }

      this.db.audit(superadmin, 'update', 'schools', id, { fields: Object.keys(updates) });
    });

    return { school: this.adminSchool(id), credentials };
  }

  approveSchool(superadmin: AuthUser, id: number) {
    const school = this.db.get<Row>('SELECT * FROM schools WHERE id = ?', id);
    if (!school) throw notFound('Institution not found.');

    let credentials: { username: string; password: string } | null = null;

    this.db.tx(() => {
      this.initializeSchoolDefaults(id, school);
      credentials = this.ensureSchoolAdminLogin(school);
      this.db.run(
        `UPDATE schools
         SET status = 'Approved', pending_password_hash = NULL, rejection_reason = NULL,
             approved_by = ?, approved_at = datetime('now', 'localtime'), updated_at = datetime('now', 'localtime')
         WHERE id = ?`,
        superadmin.id,
        id,
      );
      this.db.audit(superadmin, 'approve', 'schools', id, { name: school.name, city: school.city });
    });

    return {
      ok: true,
      school: this.adminSchool(id),
      credentials,
    };
  }

  rejectSchool(superadmin: AuthUser, id: number, reason: string) {
    const school = this.db.get<Row>('SELECT * FROM schools WHERE id = ?', id);
    if (!school) throw notFound('Institution not found.');

    this.db.tx(() => {
      this.db.run(
        `UPDATE schools
         SET status = 'Rejected', rejection_reason = ?, updated_at = datetime('now', 'localtime')
         WHERE id = ?`,
        reason || 'Declined by Superadmin',
        id,
      );
      this.db.audit(superadmin, 'reject', 'schools', id, { name: school.name, reason });
    });

    return { ok: true, school: this.adminSchool(id) };
  }

  deleteSchool(superadmin: AuthUser, id: number) {
    const school = this.db.get<Row>('SELECT id, name, city FROM schools WHERE id = ?', id);
    if (!school) throw notFound('Institution not found.');

    this.db.tx(() => {
      this.db.run('DELETE FROM school_inquiries WHERE school_id = ?', id);
      this.db.run("DELETE FROM users WHERE school_id = ? AND role <> 'superadmin' AND id <> ?", id, superadmin.id);
      this.db.run('DELETE FROM schools WHERE id = ?', id);
      this.db.audit(superadmin, 'delete', 'schools', id, { name: school.name, city: school.city });
    });

    return { ok: true };
  }

  // ──────────── Inquiries ────────────

  listSchoolInquiries(user: AuthUser, query: { status?: string; q?: string }) {
    const sid = this.access.schoolId(user);
    return this.listInquiries(query, sid);
  }

  updateSchoolInquiryStatus(user: AuthUser, id: number, status: string) {
    const sid = this.access.schoolId(user);
    return this.updateInquiryStatus(user, id, status, sid);
  }

  listInquiries(query: { status?: string; school_id?: string; q?: string }, schoolScopeId?: number | null) {
    const where = ['1=1'];
    const params: unknown[] = [];

    if (schoolScopeId) {
      where.push('q.school_id = ?');
      params.push(schoolScopeId);
    } else if (query.school_id) {
      where.push('q.school_id = ?');
      params.push(Number(query.school_id));
    }

    if (query.status && query.status !== 'All') {
      where.push('q.status = ?');
      params.push(query.status);
    }
    if (query.q?.trim()) {
      const like = `%${query.q.trim()}%`;
      where.push('(q.sender_name LIKE ? OR q.sender_phone LIKE ? OR q.message LIKE ? OR s.name LIKE ? OR s.city LIKE ?)');
      params.push(like, like, like, like, like);
    }

    return this.db.all<Row>(
      `SELECT q.*, s.name AS school_name, s.city AS school_city, s.type AS school_type
       FROM school_inquiries q
       JOIN schools s ON s.id = q.school_id
       WHERE ${where.join(' AND ')}
       ORDER BY q.id DESC`,
      ...params,
    );
  }

  updateInquiryStatus(user: AuthUser, id: number, status: string, schoolScopeId?: number | null) {
    // School staff only ever see their own school's inquiries: anything else is "not found".
    const row = schoolScopeId
      ? this.db.get<Row>('SELECT id FROM school_inquiries WHERE id = ? AND school_id = ?', id, schoolScopeId)
      : this.db.get<Row>('SELECT id FROM school_inquiries WHERE id = ?', id);
    if (!row) throw notFound('Inquiry not found.');
    this.db.run('UPDATE school_inquiries SET status = ? WHERE id = ?', status, id);
    this.db.audit(user, 'update-inquiry', 'school_inquiries', id, { status });
    return { ok: true };
  }

  // ──────────── Helpers ────────────

  private adminSchool(id: number) {
    return withGallery(this.db.get<Row>(`SELECT ${ADMIN_COLS} FROM schools WHERE id = ?`, id));
  }

  private ensureSchoolAdminLogin(school: Row, explicitPassword?: string): { username: string; password: string } | null {
    if (!school.admin_username) return null;
    const existingUser = this.db.get<Row>('SELECT id, school_id, role FROM users WHERE LOWER(username) = LOWER(?)', school.admin_username);
    if (existingUser) {
      if (existingUser.role === 'superadmin') throw conflict('Cannot bind superadmin username to a school.');
      if (existingUser.school_id && existingUser.school_id !== school.id) {
        throw conflict(`Username "${school.admin_username}" already belongs to another account.`);
      }
      if (!existingUser.school_id) {
        this.db.run('UPDATE users SET school_id = ?, active = 1 WHERE id = ?', school.id, existingUser.id);
      }
      return null;
    }

    let passwordHash = school.pending_password_hash as string | null;
    let generated: { username: string; password: string } | null = null;
    if (explicitPassword && explicitPassword.length >= 6) {
      passwordHash = hashPassword(explicitPassword);
      generated = { username: school.admin_username, password: explicitPassword };
    } else if (!passwordHash) {
      const pw = randomPassword();
      passwordHash = hashPassword(pw);
      generated = { username: school.admin_username, password: pw };
    }

    this.db.insert('users', {
      username: school.admin_username,
      password_hash: passwordHash,
      role: 'admin',
      full_name: school.admin_name || `${school.name} Admin`,
      email: school.admin_email || school.email || null,
      phone: school.admin_phone || school.phone || null,
      school_id: school.id,
      active: 1,
    });

    return generated;
  }

  private assertUsernameAvailable(username: string, ignoreSchoolId?: number) {
    const takenUser = this.db.get('SELECT id, school_id FROM users WHERE LOWER(username) = LOWER(?)', username);
    if (takenUser && (!ignoreSchoolId || takenUser.school_id !== ignoreSchoolId)) {
      throw conflict(`Username "${username}" is already taken.`, { admin_username: 'Username already taken' });
    }
    const takenSchool = this.db.get(
      "SELECT id FROM schools WHERE LOWER(admin_username) = LOWER(?) AND status IN ('Pending','Approved') AND id <> ?",
      username,
      ignoreSchoolId ?? -1,
    );
    if (takenSchool) {
      throw conflict(`Username "${username}" is already reserved by another school.`, { admin_username: 'Username already reserved' });
    }
  }

  private uniqueSlug(name: string, city: string): string {
    const base = slugify(`${name}-${city}`);
    let slug = base;
    let i = 2;
    while (this.db.get('SELECT 1 FROM schools WHERE slug = ?', slug)) {
      slug = `${base.slice(0, 54)}-${i++}`;
    }
    return slug;
  }
}
