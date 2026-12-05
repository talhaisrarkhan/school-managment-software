// @ts-nocheck -- fixture generator ported verbatim from the original seed; the API code itself is fully type-checked.
// Builds a complete, realistic demo campus (Playgroup → BS) relative to today's date,
// using the same fee and payroll services the API uses, so demo data follows real rules.
// The generator is plain data-shaping code ported as-is from the original seed script.
import type { DatabaseService } from '../database/database.service.js';
import type { FeesService } from '../modules/fees/fees.service.js';
import type { PayrollService } from '../modules/payroll/payroll.service.js';
import { addDays, today } from '../common/utils/dates.js';
import { hashPassword } from '../common/utils/passwords.js';

type Any = any;

export function seedDemoCampus(db: DatabaseService, fees: FeesService, payroll: PayrollService): string {
  const { run, get, all, tx, setSetting } = db;
  const generateChallans = ({ user, ...input }: Any) => fees.generateChallans(input, user);
  const recordPayment = ({ invoiceId, user, ...input }: Any) => fees.recordPayment(invoiceId, input, user);
  const generatePayroll = (month: string, user: Any) => payroll.generate(month, user);
  const paySalary = (p: Any, method: string, date: string, user: Any) => payroll.paySalary(p, method, date, user);

  // ── deterministic randomness ──
  let seed = 20261204;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const chance = (p) => rnd() < p;
  const randint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const normal = (mu, sd) => { const u = 1 - rnd(); const v = rnd(); return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  
  function ins(table, obj) {
    const cols = Object.keys(obj);
    return Number(run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => obj[c])).lastInsertRowid);
  }
  
  // ── dates relative to today ──
  const NOW = today();
  const Y = Number(NOW.slice(0, 4));
  const M = Number(NOW.slice(5, 7));
  const SY = M >= 4 ? Y : Y - 1; // Punjab school session starts 1 April
  const monthAdd = (k) => { const d = new Date(Y, M - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const dow = (d) => new Date(`${d}T00:00:00`).getDay();
  const nextWeekday = (d) => { let x = d; while ([0, 6].includes(dow(x))) x = addDays(x, 1); return x; };
  const usedCnic = new Set();
  function cnic(male, prefix = pick(['35202', '35201', '35200', '34101', '33100'])) {
    let v;
    do {
      const last = male ? pick([1, 3, 5, 7, 9]) : pick([2, 4, 6, 8]);
      v = `${prefix}-${randint(1000000, 9999999)}-${last}`;
    } while (usedCnic.has(v));
    usedCnic.add(v);
    return v;
  }
  const phone = () => `03${pick(['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '11', '12', '13', '14', '15', '21', '22', '23', '24', '33', '34', '35', '36', '45', '46', '47'])}-${randint(1000000, 9999999)}`;
  
  const MALE = ['Muhammad', 'Ahmed', 'Ali', 'Hassan', 'Hussain', 'Usman', 'Umar', 'Bilal', 'Hamza', 'Abdullah', 'Zain', 'Saad', 'Ibrahim', 'Talha', 'Moiz', 'Ayaan', 'Rayyan', 'Muneeb', 'Shayan', 'Huzaifa', 'Areeb', 'Daniyal', 'Haris', 'Arham', 'Taha', 'Faizan', 'Abdul Rehman', 'Mustafa', 'Musa', 'Yousuf'];
  const FEMALE = ['Ayesha', 'Fatima', 'Zainab', 'Maryam', 'Hira', 'Iqra', 'Amna', 'Khadija', 'Aiman', 'Mahnoor', 'Laiba', 'Rabia', 'Noor', 'Hafsa', 'Eman', 'Areeba', 'Zoya', 'Alishba', 'Anaya', 'Hareem', 'Minahil', 'Dua', 'Javeria', 'Hania', 'Mishal', 'Aleena', 'Rida', 'Sawera', 'Abeeha', 'Inaya'];
  const FATHER = ['Muhammad Asif', 'Imran', 'Kamran', 'Adnan', 'Shahid', 'Tariq', 'Naveed', 'Waqas', 'Faisal', 'Rizwan', 'Sohail', 'Zubair', 'Khalid', 'Javed', 'Nadeem', 'Shahzad', 'Arshad', 'Amjad', 'Zafar', 'Aamir', 'Atif', 'Babar', 'Farhan', 'Irfan', 'Jamil', 'Mazhar', 'Nasir', 'Qaiser', 'Sajid', 'Tanvir', 'Waseem', 'Yasir'];
  const SURNAME = ['Khan', 'Ahmed', 'Butt', 'Malik', 'Chaudhry', 'Qureshi', 'Sheikh', 'Raza', 'Hussain', 'Mirza', 'Siddiqui', 'Awan', 'Bhatti', 'Rana', 'Abbasi', 'Gill', 'Cheema', 'Javed', 'Iqbal', 'Akhtar', 'Anwar', 'Shah', 'Bukhari', 'Aslam', 'Mughal', 'Warraich', 'Niazi', 'Hashmi', 'Farooq', 'Baig'];
  const MOTHER = ['Shazia', 'Nabila', 'Rubina', 'Saima', 'Sadia', 'Asma', 'Farah', 'Huma', 'Lubna', 'Nosheen', 'Rabia', 'Samina', 'Tahira', 'Uzma', 'Bushra', 'Ghazala', 'Kiran', 'Mehwish', 'Nadia', 'Sobia'];
  const OCCUPATION = ['Businessman', 'Government Servant', 'Engineer', 'Doctor', 'Teacher', 'Shopkeeper', 'Banker', 'Army Officer', 'Lawyer', 'Overseas (UAE)', 'Overseas (Saudi Arabia)', 'Farmer', 'Contractor', 'Accountant', 'Police', 'IT Professional', 'Pharmacist', 'Property Dealer'];
  const AREAS = ['Johar Town', 'Model Town', 'Township', 'Faisal Town', 'Wapda Town', 'Garden Town', 'Allama Iqbal Town', 'Valencia Town', 'Bahria Town', 'DHA Phase 5', 'Gulberg III', 'Samanabad', 'Shadman', 'Green Town', 'Wahdat Colony', 'PCSIR Housing'];
  const address = () => `House ${randint(1, 480)}, Block ${pick(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'R'])}, ${pick(AREAS)}`;
  
  const PW = {
    admin: hashPassword('Admin@123'), principal: hashPassword('Principal@123'), teacher: hashPassword('Teacher@123'),
    accountant: hashPassword('Accounts@123'), librarian: hashPassword('Library@123'), receptionist: hashPassword('Reception@123'),
    transport: hashPassword('Transport@123'), warden: hashPassword('Warden@123'), student: hashPassword('Student@123'), parent: hashPassword('Parent@123'),
  };
  
  const t0 = Date.now();
  
  tx(() => {
    // ── settings ──
    const settings = {
      school_name: 'Crescent Model School & College', school_short: 'CMSC', urdu_name: 'کریسنٹ ماڈل اسکول اینڈ کالج',
      tagline: 'Knowledge · Character · Excellence', address: '12-B, Main Boulevard, Johar Town', city: 'Lahore',
      phone: '042-35123456', email: 'office@cmsc-demo.pk', website: 'www.cmsc-demo.pk', principal_name: 'Prof. Dr. Nadia Rehman',
      established: '1998', affiliation: 'BISE Lahore (Matric & Intermediate) · University of the Punjab (BS)', emis_code: '35210457',
      bank_name: 'Meezan Bank Ltd', bank_account_title: 'Crescent Model School & College', bank_account_no: '0201-0105678912',
      bank_branch: 'Johar Town Branch, Lahore (0201)', kuickpay_prefix: '01234', late_fee: '300', late_fee_cap_percent: '10',
      fee_due_day: '10', library_fine_per_day: '10', lost_book_fine: '1000', eobi_employee_share: '400', sms_signature: 'CMSC Lahore',
      currency: 'PKR', school_start_time: '07:45', school_end_time: '13:30',
      grading_scheme_school: 'IBCC 2026 (40% pass)', grading_scheme_ug: 'HEC (BS)', demo_mode: '1',
      income_tax_slabs: JSON.stringify([{ upto: 600000, fixed: 0, rate: 0 }, { upto: 1200000, fixed: 0, rate: 0.01 }, { upto: 2200000, fixed: 6000, rate: 0.11 }, { upto: 3200000, fixed: 116000, rate: 0.23 }, { upto: 4100000, fixed: 346000, rate: 0.30 }, { upto: null, fixed: 616000, rate: 0.35 }]),
    };
    for (const [k, v] of Object.entries(settings)) setSetting(k, v);
  
    // ── grading scales ──
    const scales = {
      'IBCC 2026 (40% pass)': [['A++', 96, 'Outstanding'], ['A+', 91, 'Excellent'], ['A', 86, 'Very Good'], ['B++', 81, 'Good'], ['B+', 76, 'Good'], ['B', 71, 'Above Average'], ['C+', 61, 'Average'], ['C', 51, 'Fair'], ['D', 40, 'Pass'], ['U', 0, 'Ungraded (Fail)', null, 1]],
      'Legacy BISE (33% pass)': [['A+', 80, 'Exceptional'], ['A', 70, 'Excellent'], ['B', 60, 'Very Good'], ['C', 50, 'Good'], ['D', 40, 'Fair'], ['E', 33, 'Satisfactory'], ['F', 0, 'Fail', null, 1]],
      'HEC (BS)': [['A', 85, 'Excellent', 4.0], ['A-', 80, 'Very Good', 3.67], ['B+', 75, 'Good', 3.33], ['B', 71, 'Good', 3.0], ['B-', 68, 'Above Average', 2.67], ['C+', 64, 'Average', 2.33], ['C', 61, 'Average', 2.0], ['C-', 58, 'Below Average', 1.67], ['D+', 54, 'Pass', 1.33], ['D', 50, 'Pass', 1.0], ['F', 0, 'Fail', 0, 1]],
    };
    for (const [scheme, rows] of Object.entries(scales)) {
      for (const [grade, min, remarks, gp = null, fail = 0] of rows) ins('grading_scales', { scheme, grade, min_percent: min, remarks, grade_point: gp, is_fail: fail });
    }
  
    // ── sessions ──
    ins('academic_sessions', { name: `${SY - 1}-${String(SY).slice(2)}`, start_date: `${SY - 1}-04-01`, end_date: `${SY}-03-31`, is_current: 0 });
    const sessionId = ins('academic_sessions', { name: `${SY}-${String(SY + 1).slice(2)}`, start_date: `${SY}-04-01`, end_date: `${SY + 1}-03-31`, is_current: 1 });
  
    // ── subjects ──
    const SUBJ = {
      ENG: ['English', 'Theory'], URD: ['Urdu', 'Theory'], MTH: ['Mathematics', 'Theory'], GK: ['General Knowledge', 'Theory'],
      QUR: ['Nazra Quran', 'Theory'], ART: ['Drawing & Colouring', 'Practical'], SCI: ['General Science', 'Theory'],
      SST: ['Social Studies', 'Theory'], ISL: ['Islamiat', 'Theory'], CMP: ['Computer Studies', 'Theory + Practical'],
      HGE: ['History & Geography', 'Theory'], TQ: ['Tarjuma-tul-Quran', 'Theory'], PHY: ['Physics', 'Theory + Practical'],
      CHE: ['Chemistry', 'Theory + Practical'], BIO: ['Biology', 'Theory + Practical'], CS: ['Computer Science', 'Theory + Practical'],
      PST: ['Pakistan Studies', 'Theory'], ACC: ['Principles of Accounting', 'Theory'], ECO: ['Principles of Economics', 'Theory'],
      COM: ['Principles of Commerce', 'Theory'], BMT: ['Business Mathematics', 'Theory'],
      CS101: ['Programming Fundamentals', 'Theory + Practical', 4], CS102: ['Introduction to ICT', 'Theory + Practical', 3],
      MT101: ['Calculus & Analytical Geometry', 'Theory', 3], EN101: ['Functional English', 'Theory', 3], IS101: ['Islamic Studies', 'Theory', 2],
      CS201: ['Data Structures & Algorithms', 'Theory + Practical', 4], CS202: ['Database Systems', 'Theory + Practical', 4],
      MT201: ['Linear Algebra', 'Theory', 3], CS203: ['Discrete Structures', 'Theory', 3], EN201: ['Technical & Business Writing', 'Theory', 3],
    };
    const subjectId = {};
    for (const [code, [name, kind, ch = 3]] of Object.entries(SUBJ)) subjectId[code] = ins('subjects', { name, code, kind, credit_hours: ch });
  
    // ── classes, sections & curriculum (subject → periods per week) ──
    const PRE = { ENG: 6, URD: 6, MTH: 6, GK: 4, QUR: 4, ART: 4 };
    const PRI = { ENG: 6, URD: 5, MTH: 6, SCI: 4, SST: 3, ISL: 3, CMP: 2, QUR: 3 };
    const MID = { ENG: 5, URD: 5, MTH: 6, SCI: 5, HGE: 3, ISL: 3, CMP: 3, TQ: 2 };
    const sec9 = (g, y10) => ({ ENG: 5, URD: 4, MTH: 5, PHY: 5, CHE: 5, [g === 'Biology' ? 'BIO' : 'CS']: 5, [y10 ? 'PST' : 'ISL']: 2, TQ: 2 });
    const inter = (g, y2) => {
      const core = { ENG: 5, URD: 4, [y2 ? 'PST' : 'ISL']: 2, TQ: 1 };
      return { ...core, ...({ 'Pre-Medical': { PHY: 6, CHE: 6, BIO: 6 }, 'Pre-Engineering': { PHY: 6, CHE: 6, MTH: 6 }, ICS: { CS: 6, MTH: 6, PHY: 6 }, 'I.Com': { ACC: 6, ECO: 5, COM: 5, BMT: 5 } }[g]) };
    };
    const CLASSES = [
      ['Playgroup', 'Pre-Primary', ['A'], 3], ['Nursery', 'Pre-Primary', ['A'], 4], ['Prep', 'Pre-Primary', ['A', 'B'], 5],
      ...[1, 2, 3, 4, 5].map((n) => [`Class ${n}`, 'Primary', ['A', 'B'], 5 + n]),
      ...[6, 7, 8].map((n) => [`Class ${n}`, 'Middle', ['Boys', 'Girls'], 5 + n]),
      ['Class 9', 'Secondary', ['Biology', 'Computer'], 14], ['Class 10', 'Secondary', ['Biology', 'Computer'], 15],
      ['1st Year', 'Higher Secondary', ['Pre-Medical', 'Pre-Engineering', 'ICS', 'I.Com'], 16],
      ['2nd Year', 'Higher Secondary', ['Pre-Medical', 'Pre-Engineering', 'ICS', 'I.Com'], 17],
      ['BS Computer Science – Sem 1', 'Undergraduate', ['Morning'], 18], ['BS Computer Science – Sem 3', 'Undergraduate', ['Morning'], 19],
    ];
    const sections = [];
    CLASSES.forEach(([name, level, secs, age], i) => {
      const classId = ins('classes', { name, level, sort_order: i + 1 });
      secs.forEach((sname, j) => {
        let curriculum;
        if (level === 'Pre-Primary') curriculum = PRE;
        else if (level === 'Primary') curriculum = PRI;
        else if (level === 'Middle') curriculum = MID;
        else if (level === 'Secondary') curriculum = sec9(sname, name === 'Class 10');
        else if (level === 'Higher Secondary') curriculum = inter(sname, name === '2nd Year');
        else curriculum = name.includes('Sem 1') ? { CS101: 5, CS102: 3, MT101: 3, EN101: 3, IS101: 2 } : { CS201: 5, CS202: 5, MT201: 3, CS203: 3, EN201: 3 };
        const room = level === 'Undergraduate' ? `LT-${i - 15}` : `${level === 'Higher Secondary' ? 'C' : level === 'Secondary' ? 'S' : 'R'}-${pad(i + 1)}${String.fromCharCode(65 + j)}`;
        const id = ins('sections', { class_id: classId, name: sname, room, capacity: level === 'Undergraduate' ? 50 : 35 });
        sections.push({ id, classId, className: name, name: sname, level, age, curriculum, label: `${name} – ${sname}` });
      });
    });
    const classIdOf = Object.fromEntries(all('SELECT id, name FROM classes').map((r) => [r.name, r.id]));
  
    // ── staff ──
    let empNo = 0;
    const staffRows = [];
    function addStaff(p) {
      empNo++;
      const male = p.gender === 'Male';
      const basic = p.basic;
      const officer = basic >= 45000;
      const id = ins('staff', {
        employee_no: `EMP-${pad(empNo, 4)}`, name: p.name, father_name: `${pick(FATHER)} ${pick(SURNAME)}`, gender: p.gender,
        dob: `${randint(1966, 1998)}-${pad(randint(1, 12))}-${pad(randint(1, 28))}`, cnic: cnic(male), phone: phone(),
        email: p.email || null, address: `${address()}, Lahore`, designation: p.designation, department: p.department,
        staff_type: p.type || 'Teaching', qualification: p.qual, joining_date: `${randint(2008, SY)}-${pad(randint(1, 12))}-01`,
        basic_salary: basic, house_rent: officer ? Math.round(basic * 0.3 / 100) * 100 : 0, medical: Math.round(basic * 0.1 / 100) * 100,
        conveyance: officer ? 5000 : 3000, bank_name: pick(['Meezan Bank', 'HBL', 'MCB Bank', 'UBL', 'Bank Alfalah', 'Allied Bank']),
        account_no: `PK${randint(10, 99)}${pick(['MEZN', 'HABB', 'MUCB', 'UNIL', 'ALFH', 'ABPA'])}${String(randint(1e9, 9.99e9)).slice(0, 10)}${randint(100000, 999999)}`,
        eobi_no: `EOBI-${randint(1000000, 9999999)}`, status: 'Active',
      });
      const row = { id, ...p, empNo: `EMP-${pad(empNo, 4)}`, load: 0, classTeacher: false };
      staffRows.push(row);
      return row;
    }
    const admin = { name: 'Usman Ghani', gender: 'Male', designation: 'IT Administrator', department: 'Administration', type: 'Non-Teaching', qual: 'BS Computer Science', basic: 110000, email: 'it@cmsc-demo.pk' };
    const principal = addStaff({ name: 'Prof. Dr. Nadia Rehman', gender: 'Female', designation: 'Principal', department: 'Administration', type: 'Non-Teaching', qual: 'PhD Education (IER, Punjab University)', basic: 250000, email: 'principal@cmsc-demo.pk' });
    const itAdmin = addStaff(admin);
    addStaff({ name: 'Muhammad Tariq Mehmood', gender: 'Male', designation: 'Vice Principal', department: 'Administration', type: 'Non-Teaching', qual: 'M.Phil Education', basic: 160000 });
    const accountant = addStaff({ name: 'Imran Haider', gender: 'Male', designation: 'Accountant', department: 'Accounts', type: 'Non-Teaching', qual: 'ACCA (Affiliate), B.Com', basic: 80000, email: 'accounts@cmsc-demo.pk' });
    const librarian = addStaff({ name: 'Shazia Parveen', gender: 'Female', designation: 'Librarian', department: 'Library', type: 'Non-Teaching', qual: 'MLIS (Punjab University)', basic: 55000 });
    const receptionist = addStaff({ name: 'Ayesha Siddiqui', gender: 'Female', designation: 'Receptionist', department: 'Administration', type: 'Non-Teaching', qual: 'BA', basic: 45000 });
    const transportMgr = addStaff({ name: 'Ghulam Mustafa', gender: 'Male', designation: 'Transport Manager', department: 'Transport', type: 'Non-Teaching', qual: 'FA', basic: 60000 });
    const warden = addStaff({ name: 'Rashid Mehmood', gender: 'Male', designation: 'Hostel Warden', department: 'Hostel', type: 'Non-Teaching', qual: 'MA Islamiat', basic: 50000 });
    const girlsWarden = addStaff({ name: 'Nasreen Akhtar', gender: 'Female', designation: 'Hostel Warden', department: 'Hostel', type: 'Non-Teaching', qual: 'BA', basic: 48000 });
    addStaff({ name: 'Naveed Anjum', gender: 'Male', designation: 'Clerk', department: 'Accounts', type: 'Non-Teaching', qual: 'I.Com', basic: 42000 });
    addStaff({ name: 'Tanveer Ahmed', gender: 'Male', designation: 'Lab Assistant', department: 'Science', type: 'Non-Teaching', qual: 'FSc', basic: 40000 });
    const drivers = ['Muhammad Riaz', 'Allah Ditta', 'Sajid Hussain', 'Liaquat Ali'].map((name) => addStaff({ name, gender: 'Male', designation: 'Driver', department: 'Transport', type: 'Non-Teaching', qual: 'Matric', basic: 38000 }));
    for (const [name, gender, designation] of [['Gul Khan', 'Male', 'Security Guard'], ['Sher Zaman', 'Male', 'Security Guard'], ['Muhammad Bashir', 'Male', 'Peon'], ['Parveen Bibi', 'Female', 'Aya'], ['Zarina Bibi', 'Female', 'Aya'], ['Shaukat Masih', 'Male', 'Sweeper']]) {
      addStaff({ name, gender, designation, department: 'Support Staff', type: 'Non-Teaching', qual: 'Primary', basic: 37000 });
    }
  
    // teachers: [name, gender, designation, qualification, basic, subjects, levels, role-in-class]
    const T = (name, gender, designation, qual, basic, subjects, levels, extra = {}) => addStaff({ name, gender, designation, qual, basic, subjects, levels, department: extra.department || 'Secondary', ...extra });
    const preTeachers = [['Sadia Noreen', 'Female'], ['Rubina Kausar', 'Female'], ['Farzana Bibi', 'Female'], ['Mehreen Fatima', 'Female']]
      .map(([n, g]) => T(n, g, 'Teacher', 'BA, Montessori Diploma', randint(38, 45) * 1000, [], [], { department: 'Pre-Primary' }));
    const priTeachers = [['Nighat Parveen', 'Female'], ['Samina Akram', 'Female'], ['Uzma Shaheen', 'Female'], ['Tahira Yasmeen', 'Female'], ['Asma Javed', 'Female'], ['Kiran Shahzadi', 'Female'], ['Robina Tabassum', 'Female'], ['Shagufta Nazir', 'Female'], ['Abida Sultana', 'Female'], ['Muhammad Arshad', 'Male']]
      .map(([n, g]) => T(n, g, chance(0.3) ? 'Senior Teacher' : 'Teacher', pick(['MA English, B.Ed', 'M.Sc Mathematics, B.Ed', 'MA Urdu, B.Ed', 'BS Education']), randint(45, 62) * 1000, [], [], { department: 'Primary' }));
    const ahmed = T('Ahmed Raza', 'Male', 'Senior Teacher', 'M.Phil Physics (GCU Lahore), B.Ed', 92000, ['PHY'], ['Secondary', 'Higher Secondary'], { email: 'ahmed.raza@cmsc-demo.pk', department: 'Science' });
    const specialists = [
      ahmed,
      T('Bushra Naz', 'Female', 'Lecturer', 'M.Sc Physics', 98000, ['PHY'], ['Secondary', 'Higher Secondary'], { department: 'Science' }),
      T('Dr. Shahid Iqbal', 'Male', 'Lecturer', 'PhD Chemistry', 120000, ['CHE'], ['Higher Secondary'], { department: 'Science' }),
      T('Sumaira Khan', 'Female', 'Senior Teacher', 'M.Sc Chemistry, B.Ed', 78000, ['CHE'], ['Secondary', 'Higher Secondary'], { department: 'Science' }),
      T('Dr. Hina Tariq', 'Female', 'Lecturer', 'PhD Zoology', 118000, ['BIO'], ['Secondary', 'Higher Secondary'], { department: 'Science' }),
      T('Muhammad Asghar', 'Male', 'Senior Teacher', 'M.Sc Mathematics', 85000, ['MTH'], ['Secondary', 'Higher Secondary'], { department: 'Mathematics' }),
      T('Usman Ali', 'Male', 'Lecturer', 'M.Phil Mathematics', 96000, ['MTH', 'BMT'], ['Higher Secondary', 'Secondary'], { department: 'Mathematics' }),
      T('Saima Mushtaq', 'Female', 'Lecturer', 'MA English Literature', 95000, ['ENG', 'EN101', 'EN201'], ['Secondary', 'Higher Secondary', 'Undergraduate'], { department: 'English' }),
      T('Faisal Nadeem', 'Male', 'Teacher', 'MA English, B.Ed', 65000, ['ENG'], ['Secondary', 'Higher Secondary'], { department: 'English' }),
      T('Prof. Tanveer Abbas', 'Male', 'Lecturer', 'MA Urdu (Gold Medal)', 99000, ['URD'], ['Secondary', 'Higher Secondary'], { department: 'Urdu' }),
      T('Rukhsana Kausar', 'Female', 'Teacher', 'MA Urdu, B.Ed', 62000, ['URD'], ['Secondary', 'Higher Secondary'], { department: 'Urdu' }),
      T('Zahid Mahmood', 'Male', 'Lecturer', 'MA Islamiat, MA Pakistan Studies', 88000, ['ISL', 'PST', 'IS101'], ['Secondary', 'Higher Secondary', 'Undergraduate'], { department: 'Islamiat' }),
      T('Qari Muhammad Idrees', 'Male', 'Teacher', 'Shahadat-ul-Aalmia, Qirat', 52000, ['QUR', 'TQ'], ['Primary', 'Middle', 'Secondary', 'Higher Secondary'], { department: 'Islamiat' }),
      T('Hafiz Abdul Basit', 'Male', 'Teacher', 'Hafiz-e-Quran, MA Islamiat', 50000, ['QUR', 'TQ'], ['Primary', 'Middle', 'Secondary', 'Higher Secondary'], { department: 'Islamiat' }),
      T('Hafiza Saima Batool', 'Female', 'Teacher', 'MA Islamiat, B.Ed', 55000, ['ISL'], ['Primary', 'Middle'], { department: 'Islamiat' }),
      T('Nusrat Jabeen', 'Female', 'Teacher', 'MA Islamiat', 52000, ['ISL'], ['Primary', 'Middle'], { department: 'Islamiat' }),
      T('Muhammad Waseem', 'Male', 'Teacher', 'BS IT', 60000, ['CMP'], ['Primary', 'Middle'], { department: 'Computer Science' }),
      T('Faiza Rasheed', 'Female', 'Lecturer', 'MCS', 90000, ['CS', 'CMP'], ['Middle', 'Secondary', 'Higher Secondary'], { department: 'Computer Science' }),
      T('Nadia Gul', 'Female', 'Teacher', 'MA English, B.Ed', 58000, ['ENG'], ['Middle'], { department: 'Middle' }),
      T('Shabana Riaz', 'Female', 'Teacher', 'MA Urdu, B.Ed', 56000, ['URD'], ['Middle'], { department: 'Middle' }),
      T('Muhammad Akram', 'Male', 'Senior Teacher', 'M.Sc Mathematics, B.Ed', 72000, ['MTH'], ['Middle'], { department: 'Middle' }),
      T('Rehana Sultana', 'Female', 'Teacher', 'M.Sc Botany, B.Ed', 60000, ['SCI'], ['Middle'], { department: 'Middle' }),
      T('Khalid Mehmood', 'Male', 'Teacher', 'MA History', 58000, ['HGE'], ['Middle'], { department: 'Humanities' }),
      T('Kashif Mehmood', 'Male', 'Lecturer', 'M.Com, ACMA (Inter)', 94000, ['ACC', 'COM', 'ECO'], ['Higher Secondary'], { department: 'Commerce' }),
      T('Dr. Kamran Shahzad', 'Male', 'Assistant Professor', 'PhD Computer Science (FAST-NU)', 185000, ['CS101', 'CS201', 'CS202'], ['Undergraduate'], { department: 'Computer Science' }),
      T('Rida Fatima', 'Female', 'Lecturer', 'MS Computer Science (UET Lahore)', 115000, ['CS102', 'CS203', 'CS202'], ['Undergraduate'], { department: 'Computer Science' }),
      T('Dr. Ayesha Malik', 'Female', 'Assistant Professor', 'PhD Mathematics', 178000, ['MT101', 'MT201'], ['Undergraduate'], { department: 'Mathematics' }),
    ];
  
    // ── allocations ──
    let preIdx = 0; let priIdx = 0;
    const allocBySection = new Map();
    const ahmedSection = sections.find((s) => s.className === 'Class 9' && s.name === 'Biology');
    for (const sec of sections) {
      let classTeacher = null;
      if (sec.level === 'Pre-Primary') classTeacher = preTeachers[preIdx++];
      if (sec.level === 'Primary') classTeacher = priTeachers[priIdx++];
      const list = [];
      for (const [code, ppw] of Object.entries(sec.curriculum)) {
        let teacher = null;
        if (sec.level === 'Pre-Primary' || (sec.level === 'Primary' && ['ENG', 'URD', 'MTH', 'SCI', 'SST'].includes(code))) teacher = classTeacher;
        else {
          const eligible = specialists.filter((t) => t.subjects.includes(code) && t.levels.includes(sec.level));
          eligible.sort((a, b) => a.load - b.load);
          if (sec === ahmedSection && code === 'PHY') teacher = ahmed;
          else teacher = eligible.find((t) => t.load + ppw <= 35) || eligible[0] || null;
        }
        if (teacher) teacher.load += ppw;
        const id = ins('allocations', { section_id: sec.id, subject_id: subjectId[code], teacher_id: teacher?.id ?? null, periods_per_week: ppw });
        list.push({ id, code, subject: subjectId[code], teacher: teacher?.id ?? null, ppw });
      }
      allocBySection.set(sec.id, list);
      if (!classTeacher) {
        if (sec === ahmedSection) classTeacher = ahmed;
        else {
          const teaching = list.map((a) => staffRows.find((s) => s.id === a.teacher)).filter((t) => t && !t.classTeacher && t !== ahmed);
          classTeacher = teaching.sort((a, b) => b.load - a.load)[0] || null;
        }
      }
      if (classTeacher) {
        classTeacher.classTeacher = true;
        run('UPDATE sections SET class_teacher_id = ? WHERE id = ?', classTeacher.id, sec.id);
        sec.classTeacher = classTeacher.id;
      }
    }
  
    // ── timetable (greedy, no teacher double-booking) ──
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const TIMES = [['08:00', '08:40'], ['08:40', '09:20'], ['09:20', '10:00'], ['10:00', '10:40'], ['11:10', '11:50'], ['11:50', '12:30'], ['12:30', '13:10']];
    const busy = new Set();
    const ordered = [...sections].sort((a, b) => ({ Undergraduate: 0, 'Higher Secondary': 1, Secondary: 2, Middle: 3, Primary: 4, 'Pre-Primary': 5 }[a.level] - { Undergraduate: 0, 'Higher Secondary': 1, Secondary: 2, Middle: 3, Primary: 4, 'Pre-Primary': 5 }[b.level]));
    for (const sec of ordered) {
      const remaining = new Map(allocBySection.get(sec.id).map((a) => [a.id, a.ppw]));
      const allocs = allocBySection.get(sec.id);
      DAYS.forEach((day, di) => {
        const usedToday = new Map();
        TIMES.forEach(([start, end], pi) => {
          const candidates = allocs.filter((a) => remaining.get(a.id) > 0 && (usedToday.get(a.id) || 0) < 2 && (!a.teacher || !busy.has(`${a.teacher}|${day}|${pi}`)));
          candidates.sort((a, b) => (remaining.get(b.id) - (usedToday.get(b.id) || 0) * 3) - (remaining.get(a.id) - (usedToday.get(a.id) || 0) * 3) || ((a.id + di + pi) % 3) - ((b.id + di + pi) % 3));
          const a = candidates[0];
          if (!a) { ins('timetable', { section_id: sec.id, day, period: pi + 1, start_time: start, end_time: end, room: 'Library / Games' }); return; }
          remaining.set(a.id, remaining.get(a.id) - 1);
          usedToday.set(a.id, (usedToday.get(a.id) || 0) + 1);
          if (a.teacher) busy.add(`${a.teacher}|${day}|${pi}`);
          ins('timetable', { section_id: sec.id, day, period: pi + 1, start_time: start, end_time: end, subject_id: a.subject, teacher_id: a.teacher, room: null });
        });
      });
    }
  
    // ── transport & hostels ──
    const vehicles = [
      ['LEA-17-4521', 'Toyota Hiace 2018', 'Hiace', 15, 'Active'], ['LES-19-8890', 'Toyota Coaster 2019', 'Coaster', 29, 'Active'],
      ['LED-21-3342', 'Suzuki Every 2021', 'Van', 8, 'Active'], ['LEB-16-1209', 'Hino Bus 2016', 'Bus', 52, 'In Workshop'],
    ].map(([reg_no, model, type, capacity, status], i) => ins('vehicles', { reg_no, model, type, capacity, status, driver_name: drivers[i].name, driver_phone: phone(), driver_license: `LHR-${randint(100000, 999999)}`, conductor_name: pick(['Akbar', 'Naeem', 'Shafiq', 'Rafique']) }));
    const routes = [
      ['Route 1 – Johar Town / Wapda Town', 'Khokhar Chowk → Emporium Mall → Wapda Town Roundabout → Shaukat Khanum', '06:50', '13:45', 4500],
      ['Route 2 – Model Town / Garden Town', 'Model Town Link Road → Kalma Chowk → Barkat Market → Garden Town', '06:45', '13:50', 5000],
      ['Route 3 – Township / Green Town', 'Township Sector B2 → Akbar Chowk → Green Town → Peco Road', '06:55', '13:40', 4000],
      ['Route 4 – DHA / Bahria Town', 'DHA Phase 5 → Lalik Jan Chowk → Bahria Town Main Gate', '06:30', '14:05', 6500],
    ].map(([name, stops, pickup_time, drop_time, monthly_fare], i) => ins('routes', { name, stops, pickup_time, drop_time, monthly_fare, vehicle_id: vehicles[i] }));
    const boysHostel = ins('hostels', { name: 'Jinnah Boys Hostel', type: 'Boys', warden_id: warden.id, address: 'Campus Block C, Johar Town' });
    const girlsHostel = ins('hostels', { name: 'Fatima Jinnah Girls Hostel', type: 'Girls', warden_id: girlsWarden.id, address: 'Campus Block D, Johar Town' });
    const rooms = [];
    for (let i = 1; i <= 6; i++) { const cap = i <= 2 ? 3 : 2; rooms.push({ id: ins('hostel_rooms', { hostel_id: boysHostel, room_no: `B-${pad(i)}`, room_type: cap === 3 ? 'Triple' : 'Double', capacity: cap, monthly_fee: cap === 3 ? 9000 : 12000 }), gender: 'Male', cap, used: 0 }); }
    for (let i = 1; i <= 5; i++) { const cap = i <= 2 ? 3 : 2; rooms.push({ id: ins('hostel_rooms', { hostel_id: girlsHostel, room_no: `G-${pad(i)}`, room_type: cap === 3 ? 'Triple' : 'Double', capacity: cap, monthly_fee: cap === 3 ? 9000 : 12000 }), gender: 'Female', cap, used: 0 }); }
  
    // ── fee heads & structure ──
    const head = {};
    for (const [name, frequency, concession_applies, description] of [
      ['Tuition Fee', 'Monthly', 1, 'Monthly tuition'], ['Admission Fee', 'One-time', 0, 'Charged once at admission'],
      ['Security Deposit (Refundable)', 'One-time', 0, 'Refunded when the student leaves with no dues'],
      ['Annual Charges', 'Annual', 0, 'Charged every April'], ['Examination Fee', 'Annual', 0, 'Charged every September'],
      ['Computer Lab Fee', 'Monthly', 0, 'Class 1 – 10'], ['Science Lab Fee', 'Monthly', 0, 'Class 9 – 12'],
      ['Transport Fee', 'Monthly', 0, 'From the student’s route'], ['Hostel Fee', 'Monthly', 0, 'From the student’s room'],
      ['Late Payment Fine', 'One-time', 0, 'Added automatically after the due date'],
    ]) head[name] = ins('fee_heads', { name, frequency, concession_applies, description });
    const tuition = { 'Pre-Primary': 4500, Primary: 5500, Middle: 6500, Secondary: 8000, 'Higher Secondary': 9500, Undergraduate: 15000 };
    for (const [name, level] of CLASSES.map((c) => [c[0], c[1]])) {
      const cid = classIdOf[name];
      const college = ['Higher Secondary', 'Undergraduate'].includes(level);
      const add = (h, amount, due_month = null) => ins('fee_structures', { class_id: cid, fee_head_id: head[h], amount, due_month });
      add('Tuition Fee', tuition[level]);
      add('Admission Fee', level === 'Undergraduate' ? 25000 : college ? 15000 : 10000);
      add('Security Deposit (Refundable)', college ? 7500 : 5000);
      add('Annual Charges', level === 'Undergraduate' ? 10000 : college ? 8000 : 6000, 4);
      add('Examination Fee', level === 'Undergraduate' ? 3000 : college ? 2000 : 1500, 9);
      if (['Primary', 'Middle', 'Secondary'].includes(level)) add('Computer Lab Fee', 500);
      if (['Secondary', 'Higher Secondary'].includes(level)) add('Science Lab Fee', 800);
    }
  
    // ── parents & students ──
    const parents = [];
    const userRows = [];
    const newParent = (surname, demo = {}) => {
      const fn = demo.father_name || `${pick(FATHER)} ${surname}`;
      const id = ins('parents', {
        father_name: fn, father_cnic: demo.father_cnic || cnic(true), father_phone: demo.father_phone || phone(), father_occupation: pick(OCCUPATION),
        mother_name: `${pick(MOTHER)} ${pick(['Bibi', 'Begum', surname, 'Kausar', 'Parveen'])}`, mother_phone: chance(0.6) ? phone() : null,
        email: chance(0.35) ? `${fn.split(' ')[0].toLowerCase()}.${surname.toLowerCase()}${randint(1, 99)}@gmail.com` : null,
        address: demo.address || address(), city: 'Lahore',
      });
      const p = { id, surname, father_name: fn, children: [], cnic: get('SELECT father_cnic c FROM parents WHERE id = ?', id).c };
      parents.push(p);
      return p;
    };
    const students = [];
    let admSeq = 0;
    function addStudent(sec, rollNo, opts = {}) {
      let gender = opts.gender || (sec.name === 'Boys' ? 'Male' : sec.name === 'Girls' ? 'Female' : chance(0.5) ? 'Male' : 'Female');
      let parent = opts.parent;
      if (!parent) {
        const candidates = parents.filter((p) => p.children.length < 3 && !p.children.some((c) => c.classId === sec.classId) && !p.demo);
        parent = candidates.length && chance(0.22) ? pick(candidates) : newParent(pick(SURNAME));
      }
      const first = opts.first || (gender === 'Male' ? pick(MALE) : pick(FEMALE));
      const name = opts.name || `${first} ${parent.surname}`;
      const yearsHere = sec.level === 'Undergraduate' ? (sec.className.includes('Sem 1') ? 0 : 1) : Math.min(randint(0, 6), sec.age - 3);
      let admission = `${SY - yearsHere}-04-${pad(randint(1, 12))}`;
      if (opts.recent != null) admission = `${monthAdd(-opts.recent)}-${pad(randint(2, 8))}`;
      if (admission > NOW) admission = NOW;
      admSeq++;
      const admissionNo = `ADM-${admission.slice(0, 4)}-${pad(admSeq, 4)}`;
      let concession = 0; let reason = null;
      if (parent.children.length >= 1) { concession = 10; reason = 'Sibling'; }
      else if (chance(0.03)) { concession = 25; reason = 'Hafiz-e-Quran'; }
      else if (chance(0.02)) { concession = 50; reason = 'Staff Child'; }
      else if (chance(0.01)) { concession = 100; reason = 'Orphan'; }
      else if (['Higher Secondary', 'Undergraduate'].includes(sec.level) && chance(0.05)) { concession = 25; reason = 'Merit Scholarship'; }
      let room = null;
      if (['Higher Secondary', 'Undergraduate'].includes(sec.level) && chance(0.22)) {
        const r = rooms.find((x) => x.gender === gender && x.used < x.cap);
        if (r) { r.used++; room = r.id; }
      }
      const route = !room && sec.level !== 'Undergraduate' && chance(0.22) ? pick(routes) : null;
      const id = ins('students', {
        admission_no: admissionNo, roll_no: String(rollNo), name, father_name: parent.father_name, gender,
        dob: `${SY - sec.age - (chance(0.3) ? 1 : 0)}-${pad(randint(1, 12))}-${pad(randint(1, 28))}`, b_form: cnic(gender === 'Male'),
        religion: chance(0.03) ? 'Christianity' : 'Islam', blood_group: pick(['A+', 'B+', 'B+', 'O+', 'O+', 'AB+', 'A-', 'O-']),
        phone: get('SELECT father_phone p FROM parents WHERE id = ?', parent.id).p, address: get('SELECT address a FROM parents WHERE id = ?', parent.id).a,
        city: 'Lahore', section_id: sec.id, parent_id: parent.id, admission_date: admission, status: 'Active',
        previous_school: yearsHere === 0 && sec.level !== 'Pre-Primary' ? pick(['Beaconhouse School System', 'The City School', 'Govt. High School', 'Dar-e-Arqam School', 'Allied School', 'The Educators', 'Punjab Group of Colleges']) : null,
        concession_percent: concession, concession_reason: reason, route_id: route, room_id: room,
        board_reg_no: ['Secondary', 'Higher Secondary'].includes(sec.level) ? `${randint(100000, 999999)}` : null,
      });
      const st = { id, sec, gender, parent, ability: clamp(normal(66, 14), 22, 98), presence: clamp(normal(0.93, 0.04), 0.75, 0.995), defaulter: chance(0.08), admission };
      parent.children.push({ id, classId: sec.classId });
      students.push(st);
      return st;
    }
    const PER_SECTION = { 'Pre-Primary': 8, Primary: 9, Middle: 9, Secondary: 10, 'Higher Secondary': 8, Undergraduate: 12 };
    // demo family first: Ali Raza Khan with Hamza (Class 9 Biology) and Zainab (Class 5 A)
    const demoParent = newParent('Khan', { father_name: 'Ali Raza Khan', father_cnic: '35202-1234567-1', father_phone: '0300-1234567', address: 'House 45, Block G, Johar Town' });
    demoParent.demo = true;
    usedCnic.add('35202-1234567-1');
    const class5A = sections.find((s) => s.className === 'Class 5' && s.name === 'A');
    const recentPlan = new Map([[2, 3], [1, 4], [0, 3]]); // months back → new admissions
    for (const sec of sections) {
      let roll = 1;
      if (sec === ahmedSection) addStudent(sec, roll++, { parent: demoParent, gender: 'Male', name: 'Hamza Ali Khan' }).demoStudent = true;
      if (sec === class5A) addStudent(sec, roll++, { parent: demoParent, gender: 'Female', name: 'Zainab Ali Khan' });
      const n = PER_SECTION[sec.level];
      while (roll <= n) {
        let recent = null;
        for (const [k, left] of recentPlan) if (left > 0 && chance(0.03)) { recent = k; recentPlan.set(k, left - 1); break; }
        addStudent(sec, roll++, recent != null ? { recent } : {});
      }
    }
  
    // ── users / logins ──
    const addUser = (username, role, full_name, extra = {}) => ins('users', { username, password_hash: PW[role], role, full_name, active: 1, ...extra });
    addUser('admin', 'admin', 'System Administrator', { staff_id: itAdmin.id, email: 'it@cmsc-demo.pk' });
    addUser('principal', 'principal', principal.name, { staff_id: principal.id, email: 'principal@cmsc-demo.pk' });
    addUser('accountant', 'accountant', accountant.name, { staff_id: accountant.id });
    addUser('librarian', 'librarian', librarian.name, { staff_id: librarian.id });
    addUser('reception', 'receptionist', receptionist.name, { staff_id: receptionist.id });
    addUser('transport', 'transport', transportMgr.name, { staff_id: transportMgr.id });
    addUser('warden', 'warden', warden.name, { staff_id: warden.id });
    for (const t of [...preTeachers, ...priTeachers, ...specialists]) {
      addUser(t === ahmed ? 'teacher' : t.empNo.toLowerCase(), 'teacher', t.name, { staff_id: t.id });
    }
    for (const st of students) {
      const adm = get('SELECT admission_no, name FROM students WHERE id = ?', st.id);
      addUser(st.demoStudent ? 'student' : adm.admission_no.toLowerCase(), 'student', adm.name, { student_id: st.id });
    }
    for (const p of parents) addUser(p.demo ? 'parent' : p.cnic.replace(/\D/g, ''), 'parent', p.father_name, { parent_id: p.id });
  
    // ── events & holidays ──
    const events = [
      ['Labour Day', 'Holiday', `${SY}-05-01`], ['Youm-e-Takbeer', 'Holiday', `${SY}-05-28`],
      ['Summer Vacation', 'Holiday', `${SY}-06-01`, `${SY}-07-31`], ['Independence Day', 'Holiday', `${SY}-08-14`],
      ['Iqbal Day', 'Holiday', `${SY}-11-09`], ['Winter Vacation', 'Holiday', `${SY}-12-22`, `${SY}-12-31`],
      ['Quaid-e-Azam Day / Christmas', 'Holiday', `${SY}-12-25`], ['Kashmir Solidarity Day', 'Holiday', `${SY + 1}-02-05`],
      ['Pakistan Day', 'Holiday', `${SY + 1}-03-23`],
    ];
    if (SY === 2026) {
      events.push(['Eid-ul-Adha (tentative – moon sighting)', 'Holiday', '2026-05-27', '2026-05-29'], ['Ashura (tentative)', 'Holiday', '2026-06-25', '2026-06-26'],
        ['Eid Milad-un-Nabi (tentative)', 'Holiday', '2026-08-26'], ['Eid-ul-Fitr (tentative – moon sighting)', 'Holiday', '2027-03-10', '2027-03-12']);
    }
    const ptm = nextWeekday(addDays(NOW, 8));
    const midStart = nextWeekday(addDays(NOW, 10 - ((dow(NOW) + 9) % 7)));
    events.push(
      ['Parent-Teacher Meeting', 'Meeting', ptm, null, 'Parents are requested to meet class teachers between 9:00 am and 12:00 pm to discuss First Term results.'],
      ['Mid Term Examinations', 'Exam', midStart, addDays(midStart, 9), 'Date sheet is available in the portal.'],
      ['Annual Sports Day', 'Sports', addDays(NOW, -12), null, 'Inter-house athletics, tug of war and cricket final at the main ground.'],
      ['Science & Computer Exhibition', 'Event', `${SY + 1}-01-21`, null, 'Projects by Class 6 – 2nd Year and BS students.'],
      ['Send-up Examinations (Class 10 & 2nd Year)', 'Exam', `${SY + 1}-02-08`, `${SY + 1}-02-20`],
    );
    for (const [title, type, start_date, end_date = null, description = null] of events) ins('events', { title, type, start_date, end_date, description });
    const holidaySet = new Set();
    for (const e of all("SELECT start_date, COALESCE(end_date, start_date) AS end_date FROM events WHERE type = 'Holiday'")) {
      for (let d = e.start_date; d <= e.end_date; d = addDays(d, 1)) holidaySet.add(d);
    }
    const schoolDays = [];
    for (let d = NOW; schoolDays.length < 55; d = addDays(d, -1)) if (![0, 6].includes(dow(d)) && !holidaySet.has(d)) schoolDays.push(d);
    schoolDays.reverse();
  
    // ── attendance ──
    const unmarkedToday = new Set([ahmedSection.id, ...sections.filter((s, i) => i % 9 === 4).map((s) => s.id)]);
    const adminUser = get("SELECT id FROM users WHERE username = 'admin'").id;
    const attStmt = db.connection.prepare('INSERT INTO student_attendance (student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)');
    for (const st of students) {
      for (const d of schoolDays) {
        if (d < st.admission) continue;
        if (d === NOW && unmarkedToday.has(st.sec.id)) continue;
        let status = 'P';
        if (!chance(st.presence)) { const r = rnd(); status = r < 0.6 ? 'A' : r < 0.85 ? 'L' : 'Lt'; }
        attStmt.run(st.id, st.sec.id, d, status, status === 'L' ? pick(['Sick', 'Family wedding', 'Fever', 'Out of city']) : null, adminUser);
      }
    }
    const staffAtt = db.connection.prepare('INSERT INTO staff_attendance (staff_id, date, status, check_in, check_out) VALUES (?, ?, ?, ?, ?)');
    for (const s of staffRows) {
      for (const d of schoolDays) {
        const r = rnd();
        const status = r < 0.93 ? 'P' : r < 0.95 ? 'A' : r < 0.98 ? 'L' : 'Lt';
        staffAtt.run(s.id, d, status, ['P', 'Lt'].includes(status) ? `07:${status === 'Lt' ? randint(50, 59) : pad(randint(20, 44))}` : null, ['P', 'Lt'].includes(status) && d !== NOW ? `13:${pad(randint(35, 59))}` : null);
      }
    }
  
    // ── exams, date sheets & marks ──
    const firstStart = nextWeekday(addDays(NOW, -80));
    const firstTerm = ins('exams', { name: `First Term ${SY}`, term: 'First Term', session_id: sessionId, start_date: firstStart, end_date: addDays(firstStart, 11), is_published: 1 });
    const mtStart = nextWeekday(`${monthAdd(-1)}-18`);
    const monthly = ins('exams', { name: `Monthly Test – ${monthName(monthAdd(-1))}`, term: 'Monthly Test', session_id: sessionId, start_date: mtStart, end_date: addDays(mtStart, 4), is_published: 1 });
    const midTerm = ins('exams', { name: `Mid Term ${SY}`, term: 'Mid Term', session_id: sessionId, start_date: midStart, end_date: addDays(midStart, 9), is_published: 0 });
    const semStart = nextWeekday(addDays(NOW, -45));
    const semMid = ins('exams', { name: `Semester Mid – Fall ${SY}`, term: 'Semester Mid', session_id: sessionId, start_date: semStart, end_date: addDays(semStart, 6), is_published: 1 });
  
    const classSubjects = new Map();
    for (const sec of sections) {
      const set = classSubjects.get(sec.classId) || new Set();
      Object.keys(sec.curriculum).forEach((c) => set.add(c));
      classSubjects.set(sec.classId, set);
    }
    const dateSheet = (examId, start, undergrad) => {
      for (const [classId, codes] of classSubjects) {
        const isUg = sections.find((s) => s.classId === classId).level === 'Undergraduate';
        if (isUg !== undergrad) continue;
        let d = start;
        for (const code of codes) {
          d = nextWeekday(d);
          ins('exam_schedule', { exam_id: examId, class_id: classId, subject_id: subjectId[code], date: d, start_time: '08:30', end_time: isUg ? '10:00' : '11:30', total_marks: isUg ? 30 : 100, room: isUg ? 'Exam Hall B' : 'Exam Hall A' });
          d = addDays(d, 1);
        }
      }
    };
    dateSheet(firstTerm, firstStart, false);
    dateSheet(midTerm, midStart, false);
    dateSheet(semMid, semStart, true);
    const markStmt = db.connection.prepare('INSERT INTO marks (exam_id, student_id, subject_id, total, obtained, is_absent, entered_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const st of students) {
      const ug = st.sec.level === 'Undergraduate';
      const exams = ug ? [[semMid, 30, 2]] : [[firstTerm, 100, 0], [monthly, 25, 1]];
      for (const [examId, total] of exams) {
        if (st.admission > (examId === firstTerm ? firstStart : examId === monthly ? mtStart : semStart)) continue;
        for (const a of allocBySection.get(st.sec.id)) {
          const absent = chance(0.01) ? 1 : 0;
          const pct = clamp(normal(st.ability, 10), 4, 100);
          markStmt.run(examId, st.id, a.subject, total, absent ? null : Math.round((pct / 100) * total), absent, a.teacher ? get('SELECT id FROM users WHERE staff_id = ?', a.teacher)?.id ?? null : null);
        }
      }
    }
  
    // ── homework diary ──
    const HW = {
      ENG: ['Exercise {n}: Q1 – Q{m}', 'Learn spellings of Unit {n}', "Write a paragraph on 'My Favourite Teacher'", 'Read Lesson {n} and underline new words'],
      URD: ['سبق نمبر {n} کے سوالات حل کریں', 'Write essay: علامہ اقبال', 'Learn poem from Lesson {n} by heart', 'Grammar: مذکر مؤنث exercise {n}'],
      MTH: ['Exercise {n}.{m}: all questions', 'Review questions {m} – {n}', 'Practice word problems from Unit {n}'],
      SCI: ['Draw and label the parts of a plant', 'Unit {n} short questions', 'Bring a leaf specimen for Friday'],
      PHY: ['Numericals {n}.{m} – {n}.{m}0', 'Practical notebook: Experiment {n}', 'Derive equations of motion (Unit {n})'],
      CHE: ['Balance the equations in Exercise {n}', 'Practical: Titration report', 'Unit {n} MCQs'],
      BIO: ['Diagram of human heart with labelling', 'Unit {n} long questions', 'Practical notebook: slide {n}'],
      CS: ['Write a program to find factorial (C++)', 'Unit {n} short questions', 'Flowchart for largest of three numbers'],
      ISL: ['Memorise Hadith No. {n} with translation', 'Seerat-un-Nabi ﷺ: Lesson {n} questions'],
      TQ: ['Memorise translation of Surah Al-Asr', 'Revise Para {n} translation'],
      QUR: ['Recite Sabaq {n} three times', 'Revise Noorani Qaida page {m}'],
    };
    const hwStmt = db.connection.prepare('INSERT INTO homework (section_id, subject_id, teacher_id, date, due_date, title, details) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const sec of sections) {
      for (const d of schoolDays.slice(-8)) {
        const allocs = allocBySection.get(sec.id).filter((a) => HW[a.code]);
        for (let k = 0; k < randint(1, 2); k++) {
          const a = pick(allocs.length ? allocs : allocBySection.get(sec.id));
          const tpl = pick(HW[a.code] || ['Revise today’s lesson and complete the class notes']);
          const title = tpl.replaceAll('{n}', String(randint(2, 9))).replaceAll('{m}', String(randint(1, 6)));
          hwStmt.run(sec.id, a.subject, a.teacher, d, addDays(d, pick([1, 2, 3])), title, pick(['Complete in the homework copy.', 'Will be checked in the next class.', 'Neat and clean work please.', null]));
        }
      }
    }
  
    // ── fee challans & payments (same logic as the app) ──
    const accUserId = get("SELECT id FROM users WHERE username = 'accountant'").id;
    const accUser = { id: accUserId, username: 'accountant' };
    const METHODS = ['Cash', 'Cash', 'Cash', 'Bank Deposit', 'Bank Deposit', '1Bill / Kuickpay', 'JazzCash', 'Easypaisa'];
    const defaulters = new Set(students.filter((s) => s.defaulter).map((s) => s.id));
    for (let k = -3; k <= 0; k++) {
      const month = monthAdd(k);
      generateChallans({ month, due_date: `${month}-10`, user: accUser });
      for (const inv of all("SELECT id, student_id, net FROM fee_invoices WHERE month = ? AND status = 'Unpaid'", month)) {
        const isDef = defaulters.has(inv.student_id);
        let date; let amount = null;
        const r = rnd();
        if (k === 0) {
          if (r > 0.35) continue;
          date = `${month}-${pad(randint(1, Number(NOW.slice(8, 10))))}`;
        } else if (isDef ? r < 0.3 : r < 0.82) date = `${month}-${pad(randint(1, 9))}`;
        else if (isDef ? r < 0.35 : r < 0.9) date = `${month}-${pad(randint(12, 26))}`;
        else if (isDef ? r < 0.45 : r < 0.95) { date = `${month}-${pad(randint(3, 9))}`; amount = Math.round(inv.net / 2 / 100) * 100; }
        else continue;
        if (date > NOW) continue;
        if (amount !== null && amount <= 0) amount = null;
        recordPayment({ invoiceId: inv.id, amount, method: pick(METHODS), reference: null, paid_on: date, user: accUser });
      }
    }
    for (const p of all('SELECT id, method FROM fee_payments')) {
      if (p.method !== 'Cash') run('UPDATE fee_payments SET reference = ? WHERE id = ?', `${p.method === 'Bank Deposit' ? 'DS' : 'TXN'}${randint(10000000, 99999999)}`, p.id);
    }
  
    // ── payroll for the last three months (paid) ──
    for (let k = -3; k <= -1; k++) {
      const month = monthAdd(k);
      generatePayroll(month, accUser);
      const payDay = `${monthAdd(k + 1)}-0${randint(1, 3)}`;
      for (const p of all("SELECT * FROM payroll WHERE month = ? AND status = 'Unpaid'", month)) paySalary(p, 'Bank Deposit', payDay > NOW ? NOW : payDay, accUser);
    }
  
    // ── accounts: expenses & other income (salaries come from payroll) ──
    let voucherSeq = 0;
    for (let k = -8; k <= 0; k++) {
      const month = monthAdd(k);
      const mm = Number(month.slice(5, 7));
      const summer = [5, 6, 7, 8, 9].includes(mm);
      const winter = [11, 12, 1, 2].includes(mm);
      const day = (d) => { const x = `${month}-${pad(d)}`; return x > NOW ? NOW : x; };
      const exp = (date, category, description, amount, paid_to, method = 'Bank Deposit') => ins('expenses', { voucher_no: `EV-${month.replace('-', '')}-${pad(++voucherSeq, 4)}`, date, category, description, amount, paid_to, method, created_by: accUserId });
      if (k < 0 || Number(NOW.slice(8, 10)) >= 5) exp(day(5), 'Electricity Bill', `LESCO bill ${monthName(month)}`, summer ? randint(260, 340) * 1000 : randint(110, 160) * 1000, 'LESCO');
      if (k < 0 || Number(NOW.slice(8, 10)) >= 6) exp(day(6), 'Gas Bill', `SNGPL bill ${monthName(month)}`, winter ? randint(45, 70) * 1000 : randint(12, 20) * 1000, 'SNGPL');
      if (k < 0) {
        exp(day(7), 'Water Bill', 'WASA water & sewerage', randint(5, 8) * 1000, 'WASA Lahore');
        exp(day(8), 'Internet & Phone', 'Fibre internet + PTCL lines', 18500, 'Nayatel / PTCL');
        exp(day(randint(10, 20)), 'Transport Fuel', 'Diesel & petrol for school vehicles', randint(140, 190) * 1000, 'PSO Petrol Pump', 'Cash');
        exp(day(randint(10, 25)), 'Stationery & Printing', pick(['Exam papers printing', 'Registers & chalk/markers', 'Report card printing', 'Photocopy toner']), randint(15, 45) * 1000, pick(['Urdu Bazar Printers', 'Hafeez Centre', 'Ferozsons']), 'Cash');
        exp(day(randint(10, 25)), 'Repair & Maintenance', pick(['AC servicing', 'Plumbing work Block B', 'Generator service', 'Classroom fans repair', 'Whitewash of corridors']), randint(12, 60) * 1000, pick(['Ali Electric Works', 'Bismillah Plumbers', 'Al-Madina Traders']), 'Cash');
        exp(day(randint(10, 25)), 'Cleaning', 'Cleaning material & washroom supplies', randint(8, 15) * 1000, 'Metro Cash & Carry', 'Cash');
        if (chance(0.5)) exp(day(randint(12, 26)), 'Events & Functions', pick(['Annual Sports Day arrangements', 'Independence Day function', 'Quiz competition prizes', 'Parents day refreshments']), randint(25, 90) * 1000, pick(['Shaheen Decorators', 'Bundu Khan Caterers']), 'Cash');
        ins('income', { date: day(3), category: 'Canteen Rent', description: `Canteen rent ${monthName(month)}`, amount: 60000, received_from: 'Al-Rehman Canteen', created_by: accUserId });
        if (chance(0.6)) ins('income', { date: day(randint(5, 25)), category: pick(['Uniform Sale', 'Book Sale', 'Admission Forms']), description: 'Counter sales', amount: randint(20, 80) * 1000, received_from: 'Counter', created_by: accUserId });
      }
    }
  
    // ── library ──
    const BOOKS = [
      ['Bang-e-Dra', 'Allama Muhammad Iqbal', 'Iqbal Academy Pakistan', 'Urdu Literature', 'Urdu', 4], ['Bal-e-Jibril', 'Allama Muhammad Iqbal', 'Iqbal Academy Pakistan', 'Urdu Literature', 'Urdu', 3],
      ['Aag Ka Darya', 'Qurratulain Hyder', 'Sang-e-Meel Publications', 'Urdu Literature', 'Urdu', 2], ['Raja Gidh', 'Bano Qudsia', 'Sang-e-Meel Publications', 'Urdu Literature', 'Urdu', 2],
      ['Udas Naslain', 'Abdullah Hussain', 'Sang-e-Meel Publications', 'Urdu Literature', 'Urdu', 2], ['Shahab Nama', 'Qudrat Ullah Shahab', 'Sang-e-Meel Publications', 'Urdu Literature', 'Urdu', 3],
      ['Peer-e-Kamil', 'Umera Ahmed', 'Ferozsons', 'Fiction', 'Urdu', 3], ['Zavia', 'Ashfaq Ahmed', 'Sang-e-Meel Publications', 'Urdu Literature', 'Urdu', 2],
      ['Jinnah of Pakistan', 'Stanley Wolpert', 'Oxford University Press', 'History', 'English', 2], ['The Reluctant Fundamentalist', 'Mohsin Hamid', 'Penguin', 'English Literature', 'English', 2],
      ['Ice Candy Man', 'Bapsi Sidhwa', 'Penguin', 'English Literature', 'English', 1], ['Animal Farm', 'George Orwell', 'Penguin', 'English Literature', 'English', 4],
      ['The Alchemist', 'Paulo Coelho', 'HarperCollins', 'Fiction', 'English', 3], ['To Kill a Mockingbird', 'Harper Lee', 'Harper Perennial', 'English Literature', 'English', 2],
      ['Physics 9 (Punjab Textbook Board)', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Textbook', 'English', 10], ['Chemistry 10 (Punjab Textbook Board)', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Textbook', 'English', 10],
      ['Biology 11', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Textbook', 'English', 8], ['Mathematics 12', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Textbook', 'English', 8],
      ['Computer Science 9', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Textbook', 'English', 8], ['Pakistan Studies 10', 'PCTB', 'Punjab Curriculum & Textbook Board', 'Pakistan Studies', 'Urdu', 8],
      ['Oxford Advanced Learner’s Dictionary', 'A. S. Hornby', 'Oxford University Press', 'Reference', 'English', 5], ['Ferozsons Urdu Lughat', 'Maulvi Feroz-ud-Din', 'Ferozsons', 'Reference', 'Urdu', 4],
      ['Tafheem-ul-Quran (Vol 1)', 'Syed Abul Ala Maududi', 'Islamic Publications', 'Islamic Studies', 'Urdu', 2], ['Seerat-un-Nabi ﷺ', 'Allama Shibli Nomani', 'Maktaba-e-Rehmania', 'Islamic Studies', 'Urdu', 3],
      ['Ar-Raheeq Al-Makhtum', 'Safiur Rahman Mubarakpuri', 'Darussalam', 'Islamic Studies', 'English', 3], ['Introduction to Algorithms', 'Cormen, Leiserson, Rivest & Stein', 'MIT Press', 'Computer', 'English', 3],
      ['Database System Concepts', 'Silberschatz, Korth & Sudarshan', 'McGraw-Hill', 'Computer', 'English', 3], ['Calculus', 'Howard Anton', 'Wiley', 'Mathematics', 'English', 3],
      ['Discrete Mathematics and Its Applications', 'Kenneth Rosen', 'McGraw-Hill', 'Mathematics', 'English', 2], ['Linear Algebra and Its Applications', 'David C. Lay', 'Pearson', 'Mathematics', 'English', 2],
      ['A Brief History of Time', 'Stephen Hawking', 'Bantam', 'Science', 'English', 2], ['Pakistan: A Modern History', 'Ian Talbot', 'Hurst', 'Pakistan Studies', 'English', 2],
      ['Umro Ayyar Series (Set)', 'Maqbool Jahangir', 'Ferozsons', 'Children', 'Urdu', 5], ['Taleem-o-Tarbiat (Monthly)', 'Ferozsons', 'Ferozsons', 'Magazine', 'Urdu', 6],
      ['Harry Potter and the Philosopher’s Stone', 'J. K. Rowling', 'Bloomsbury', 'Fiction', 'English', 3], ['Wings of Fire', 'A. P. J. Abdul Kalam', 'Universities Press', 'Science', 'English', 2],
    ];
    const bookIds = BOOKS.map(([title, author, publisher, category, language, copies], i) => ins('books', {
      accession_no: `LIB-${pad(i + 1, 5)}`, isbn: `978-${randint(0, 9)}-${randint(100, 999)}-${randint(10000, 99999)}-${randint(0, 9)}`, title, author, publisher,
      category, language, rack: `${pick(['A', 'B', 'C', 'D'])}-${randint(1, 8)}`, copies, available: copies,
    }));
    const borrowers = students.filter((s) => !['Pre-Primary'].includes(s.sec.level));
    for (let i = 0; i < 38; i++) {
      const book = pick(bookIds);
      if (get('SELECT available FROM books WHERE id = ?', book).available < 1) continue;
      const issueDate = addDays(NOW, -randint(1, 40));
      const due = addDays(issueDate, 14);
      const returned = due < NOW && chance(0.6);
      const staffBorrow = chance(0.15);
      const retDate = returned ? addDays(issueDate, randint(5, 18)) : null;
      const fine = returned && retDate > due ? Math.round((new Date(retDate) - new Date(due)) / 86400000) * 10 : 0;
      ins('book_issues', { book_id: book, borrower_type: staffBorrow ? 'Staff' : 'Student', student_id: staffBorrow ? null : pick(borrowers).id, staff_id: staffBorrow ? pick(specialists).id : null, issue_date: issueDate, due_date: due, return_date: retDate, fine, status: returned ? 'Returned' : 'Issued' });
      if (!returned) run('UPDATE books SET available = available - 1 WHERE id = ?', book);
    }
  
    // ── front office ──
    const CLASSES_SOUGHT = ['Playgroup', 'Nursery', 'Class 1', 'Class 3', 'Class 6', 'Class 9', '1st Year (Pre-Medical)', '1st Year (ICS)', 'BS Computer Science'];
    for (let i = 0; i < 18; i++) {
      const g = chance(0.5);
      const st = pick(['New', 'New', 'Follow-up', 'Test Scheduled', 'Admitted', 'Not Interested']);
      ins('enquiries', { date: addDays(NOW, -randint(0, 30)), student_name: `${g ? pick(MALE) : pick(FEMALE)} ${pick(SURNAME)}`, father_name: `${pick(FATHER)} ${pick(SURNAME)}`, phone: phone(), class_sought: pick(CLASSES_SOUGHT), previous_school: chance(0.6) ? pick(['Beaconhouse', 'The City School', 'Allied School', 'Govt. Model School']) : null, source: pick(['Walk-in', 'Phone', 'Facebook', 'Website', 'Referral', 'Banner / Flex']), status: st, follow_up_date: ['New', 'Follow-up', 'Test Scheduled'].includes(st) ? addDays(NOW, randint(-2, 7)) : null, notes: pick(['Asked about transport to DHA', 'Wants sibling discount', 'Entry test on Saturday', 'Fee structure shared on WhatsApp', null]) });
    }
    for (let i = 0; i < 26; i++) {
      const d = i < 4 ? NOW : addDays(NOW, -randint(1, 12));
      const h = randint(8, 12);
      ins('visitors', { date: d, name: `${pick(MALE)} ${pick(SURNAME)}`, cnic: chance(0.7) ? cnic(true) : null, phone: phone(), purpose: pick(['Fee query', 'Meet class teacher', 'Admission enquiry', 'Collect result card', 'Vendor – stationery', 'Interview', 'Leaving certificate']), to_meet: pick(['Principal', 'Accounts Office', 'Class Teacher', 'Admin Office', 'Vice Principal']), persons: randint(1, 3), in_time: `${pad(h)}:${pad(randint(0, 59))}`, out_time: d === NOW && i < 2 ? null : `${pad(h + 1)}:${pad(randint(0, 59))}` });
    }
    const parentUser = get("SELECT id FROM users WHERE username = 'parent'").id;
    for (const [complainant, type, category, description, status, action, user_id] of [
      ['Ali Raza Khan', 'Parent', 'Transport', 'Route 1 van arrives 15–20 minutes late in the morning for the last week. Please look into it.', 'In Progress', 'Driver warned; route timing being revised.', parentUser],
      ['Ali Raza Khan', 'Parent', 'Academic', 'Zainab’s maths homework copy was not checked for two weeks.', 'Open', null, parentUser],
      [`${pick(FATHER)} ${pick(SURNAME)}`, 'Parent', 'Fee', 'Late fine was charged although we paid at Meezan Bank on the 9th.', 'Resolved', 'Bank deposit slip verified; fine reversed.', null],
      [`${pick(FATHER)} ${pick(SURNAME)}`, 'Parent', 'Facility', 'Drinking water cooler on the 2nd floor is not working.', 'Resolved', 'Cooler repaired and filter replaced.', null],
      [`${pick(MALE)} ${pick(SURNAME)}`, 'Student', 'Discipline', 'Bullying incident reported in Class 8 Boys during break.', 'In Progress', 'Counselling session arranged with both students and parents.', null],
      [`${pick(FATHER)} ${pick(SURNAME)}`, 'Parent', 'Teacher', 'Request to change the seat of my son, he cannot see the board.', 'Open', null, null],
    ]) ins('complaints', { date: addDays(NOW, -randint(0, 20)), complainant, complainant_type: type, phone: phone(), category, description, status, action_taken: action, user_id });
  
    // ── notices ──
    const principalUser = get("SELECT id FROM users WHERE username = 'principal'").id;
    for (const [title, body, audience, ago, pinned] of [
      ['Mid Term Examinations – Date Sheet', `Mid Term examinations will start on ${midStart}. The date sheet is available in the portal. Students must bring their roll-number slips; no student will be allowed without clearing dues.`, 'All', 1, 1],
      ['Winter Vacation', `The school will remain closed for winter vacation from ${SY}-12-22 to ${SY}-12-31 as per the Punjab School Education Department notification. Classes resume on ${SY + 1}-01-01.`, 'All', 3, 1],
      ['Parent-Teacher Meeting', `A Parent-Teacher Meeting will be held on ${ptm} from 9:00 am to 12:00 pm. Parents are requested to collect First Term result cards from class teachers.`, 'Parents', 2, 0],
      ['Smog Advisory', 'Due to high AQI in Lahore, morning assembly and outdoor games are suspended. Students must wear face masks on campus and in school vans.', 'All', 6, 0],
      ['Fee Submission Reminder', 'Monthly fee is due by the 10th of every month. A late fine is charged after the due date. Pay at any Meezan Bank branch, via 1Bill/Kuickpay, JazzCash or Easypaisa using the consumer number on the challan.', 'Parents', 4, 0],
      ['Staff Meeting', 'All teaching staff are requested to attend a meeting in the conference room on Monday after school to finalise Mid Term question papers.', 'Teachers', 1, 0],
      ['Submission of Question Papers', 'Teachers must submit Mid Term question papers (with marking scheme) to the Examination Cell by Thursday.', 'Teachers', 5, 0],
      ['Science & Computer Exhibition', 'Registration for the annual Science & Computer Exhibition is open. Submit project proposals to your class teacher by the end of this month.', 'Students', 8, 0],
      ['Uniform Policy – Winter', 'Winter uniform (navy blue sweater/blazer) is compulsory from 1 December. Coloured jackets are not allowed.', 'Students', 10, 0],
    ]) ins('notices', { title, body, audience, publish_date: addDays(NOW, -ago), is_pinned: pinned, posted_by: principalUser });
  
    // ── leave requests ──
    const staffUser = (staffId) => get('SELECT id FROM users WHERE staff_id = ?', staffId)?.id;
    const bushra = specialists[1]; const akram = specialists.find((s) => s.name === 'Muhammad Akram');
    for (const [uid, name, type, sid, leave, from, to, reason, status] of [
      [staffUser(bushra.id), bushra.name, 'Staff', null, 'Sick', addDays(NOW, 1), addDays(NOW, 2), 'Viral fever, doctor advised two days rest.', 'Pending'],
      [staffUser(akram.id), akram.name, 'Staff', null, 'Casual', addDays(NOW, 6), addDays(NOW, 6), 'Brother’s wedding (Mehndi).', 'Pending'],
      [staffUser(ahmed.id), ahmed.name, 'Staff', null, 'Casual', addDays(NOW, -20), addDays(NOW, -20), 'Bank work for house loan.', 'Approved'],
      [parentUser, 'Zainab Ali Khan', 'Student', students.find((s) => s.sec === class5A && s.parent === demoParent).id, 'Other', addDays(NOW, 3), addDays(NOW, 4), 'Family travelling to Faisalabad for a wedding.', 'Pending'],
    ]) ins('leave_requests', { user_id: uid, applicant_name: name, applicant_type: type, student_id: sid, leave_type: leave, from_date: from, to_date: to, reason, status, reviewed_by: status === 'Pending' ? null : principalUser });
  
    // ── SMS log samples ──
    for (let i = 0; i < 12; i++) {
      const st = pick(students);
      const p = get('SELECT father_name, father_phone FROM parents WHERE id = ?', st.parent.id);
      const n = get('SELECT name FROM students WHERE id = ?', st.id).name;
      ins('sms_log', { created_at: `${addDays(NOW, -randint(0, 10))} 0${randint(8, 9)}:${pad(randint(0, 59))}:00`, recipient: p.father_name, phone: p.father_phone, category: 'Attendance', message: `Dear Parent, ${n} was absent from school today. Please contact the class teacher if this is unexpected. - CMSC Lahore`, sent_by: adminUser });
    }
  
    // ── certificates & inventory ──
    const twoYear = students.filter((s) => s.sec.className === '2nd Year');
    ins('certificates', { serial_no: `CC-${Y}-0001`, type: 'Character', student_id: twoYear[0].id, issued_on: addDays(NOW, -15), remarks: 'For university admission', issued_by: principalUser });
    ins('certificates', { serial_no: `BC-${Y}-0001`, type: 'Bonafide', student_id: twoYear[1].id, issued_on: addDays(NOW, -6), remarks: 'For passport application', issued_by: principalUser });
    for (const [name, category, unit, quantity, reorder_level, unit_price, location] of [
      ['Whiteboard markers (box of 10)', 'Stationery', 'box', 42, 20, 650, 'Main Store'], ['A4 paper (rim)', 'Stationery', 'rim', 18, 25, 1450, 'Main Store'],
      ['Student chairs', 'Furniture', 'pcs', 35, 10, 6500, 'Store Room B'], ['Student desks (double)', 'Furniture', 'pcs', 12, 5, 14500, 'Store Room B'],
      ['Beakers 250 ml', 'Lab Equipment', 'pcs', 60, 30, 380, 'Chemistry Lab'], ['Microscope', 'Lab Equipment', 'pcs', 9, 4, 28000, 'Biology Lab'],
      ['Cricket kit', 'Sports', 'set', 3, 2, 18500, 'Sports Room'], ['Footballs', 'Sports', 'pcs', 7, 5, 3200, 'Sports Room'],
      ['Desktop computers', 'IT Equipment', 'pcs', 4, 2, 95000, 'Computer Lab'], ['Multimedia projector', 'IT Equipment', 'pcs', 2, 1, 120000, 'IT Store'],
      ['Floor cleaner (5 L)', 'Cleaning', 'can', 6, 8, 1900, 'Janitor Room'], ['School ties', 'Uniform', 'pcs', 120, 50, 450, 'Uniform Counter'],
      ['School badges', 'Uniform', 'pcs', 30, 50, 150, 'Uniform Counter'], ['Attendance registers', 'Stationery', 'pcs', 15, 10, 550, 'Admin Office'],
    ]) ins('inventory_items', { name, category, unit, quantity, reorder_level, unit_price, location });
  });
  
  const count = (t) => get(`SELECT COUNT(*) n FROM ${t}`).n;
  return `Done in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${['students', 'parents', 'staff', 'users', 'sections', 'timetable', 'student_attendance', 'marks', 'fee_invoices', 'fee_payments', 'payroll', 'books'].map((t) => `${t}=${count(t)}`).join(' ')}`;
}
