-- The SQLite schema used before the move to PostgreSQL (kept to test the one-time import, src/database/legacy-import.ts).
-- Money was stored as REAL. Dates are ISO strings (YYYY-MM-DD).

-- ───────────── Marketplace & Institutions (multi-school / academy directory) ─────────────
CREATE TABLE IF NOT EXISTS schools (
  id                    INTEGER PRIMARY KEY,
  slug                  TEXT NOT NULL UNIQUE,
  name                  TEXT NOT NULL,
  short_name            TEXT,
  type                  TEXT NOT NULL DEFAULT 'School' CHECK (type IN ('School','Academy','College','School & College','Coaching Center')),
  city                  TEXT NOT NULL,
  province              TEXT DEFAULT 'Punjab',
  address               TEXT,
  phone                 TEXT,
  email                 TEXT,
  website               TEXT,
  principal_name        TEXT,
  tagline               TEXT,
  description           TEXT,
  affiliation           TEXT,
  emis_code             TEXT,
  established           TEXT,
  levels                TEXT,
  fee_range             TEXT,
  student_count         INTEGER NOT NULL DEFAULT 0,
  staff_count           INTEGER NOT NULL DEFAULT 0,
  logo_color            TEXT DEFAULT '#0f5257',
  logo_url              TEXT,
  cover_image_url       TEXT,
  gallery               TEXT,
  source_url            TEXT,
  is_claimed            INTEGER NOT NULL DEFAULT 1,
  status                TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected','Suspended')),
  is_featured           INTEGER NOT NULL DEFAULT 0,
  admin_name            TEXT,
  admin_username        TEXT,
  admin_phone           TEXT,
  admin_email           TEXT,
  pending_password_hash TEXT,
  rejection_reason      TEXT,
  approved_by           INTEGER,
  approved_at           TEXT,
  created_at            TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_schools_city_status ON schools(city, status);
CREATE INDEX IF NOT EXISTS idx_schools_status ON schools(status);

CREATE TABLE IF NOT EXISTS school_inquiries (
  id             INTEGER PRIMARY KEY,
  school_id      INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  sender_name    TEXT NOT NULL,
  sender_phone   TEXT NOT NULL,
  sender_email   TEXT,
  program_sought TEXT,
  message        TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Contacted','Resolved')),
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_inquiries_school ON school_inquiries(school_id, status);

CREATE TABLE IF NOT EXISTS school_settings (
  school_id INTEGER NOT NULL DEFAULT 0,
  key       TEXT NOT NULL,
  value     TEXT,
  PRIMARY KEY (school_id, key)
);

-- ───────────── People ─────────────
CREATE TABLE IF NOT EXISTS staff (
  id            INTEGER PRIMARY KEY,
  school_id     INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  employee_no   TEXT NOT NULL,
  name          TEXT NOT NULL,
  father_name   TEXT,
  gender        TEXT CHECK (gender IN ('Male','Female')),
  dob           TEXT,
  cnic          TEXT,
  phone         TEXT,
  email         TEXT,
  address       TEXT,
  designation   TEXT NOT NULL,
  department    TEXT,
  staff_type    TEXT NOT NULL DEFAULT 'Teaching' CHECK (staff_type IN ('Teaching','Non-Teaching')),
  qualification TEXT,
  joining_date  TEXT,
  basic_salary  REAL NOT NULL DEFAULT 0,
  house_rent    REAL NOT NULL DEFAULT 0,
  medical       REAL NOT NULL DEFAULT 0,
  conveyance    REAL NOT NULL DEFAULT 0,
  bank_name     TEXT,
  account_no    TEXT,
  eobi_no       TEXT,
  status        TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','On Leave','Resigned','Terminated')),
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (school_id, employee_no),
  UNIQUE (school_id, cnic)
);
CREATE INDEX IF NOT EXISTS idx_staff_school ON staff(school_id, status);

CREATE TABLE IF NOT EXISTS parents (
  id                INTEGER PRIMARY KEY,
  school_id         INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  father_name       TEXT NOT NULL,
  father_cnic       TEXT,
  father_phone      TEXT,
  father_occupation TEXT,
  mother_name       TEXT,
  mother_phone      TEXT,
  email             TEXT,
  address           TEXT,
  city              TEXT,
  created_at        TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (school_id, father_cnic)
);
CREATE INDEX IF NOT EXISTS idx_parents_school ON parents(school_id);

-- ───────────── Academics ─────────────
CREATE TABLE IF NOT EXISTS academic_sessions (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date   TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0,
  UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_sessions_school ON academic_sessions(school_id);

CREATE TABLE IF NOT EXISTS classes (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  level      TEXT NOT NULL CHECK (level IN ('Pre-Primary','Primary','Middle','Secondary','Higher Secondary','Undergraduate')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);

CREATE TABLE IF NOT EXISTS sections (
  id               INTEGER PRIMARY KEY,
  school_id        INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id         INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  class_teacher_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  room             TEXT,
  capacity         INTEGER NOT NULL DEFAULT 40,
  UNIQUE (class_id, name)
);
CREATE INDEX IF NOT EXISTS idx_sections_school ON sections(school_id);
CREATE INDEX IF NOT EXISTS idx_sections_teacher ON sections(class_teacher_id);

CREATE TABLE IF NOT EXISTS subjects (
  id           INTEGER PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  code         TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'Theory' CHECK (kind IN ('Theory','Practical','Theory + Practical')),
  credit_hours INTEGER NOT NULL DEFAULT 3,
  UNIQUE (school_id, code)
);
CREATE INDEX IF NOT EXISTS idx_subjects_school ON subjects(school_id);

CREATE TABLE IF NOT EXISTS allocations (
  id               INTEGER PRIMARY KEY,
  school_id        INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  section_id       INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id       INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id       INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  periods_per_week INTEGER NOT NULL DEFAULT 5,
  UNIQUE (section_id, subject_id)
);
CREATE INDEX IF NOT EXISTS idx_alloc_school ON allocations(school_id);
CREATE INDEX IF NOT EXISTS idx_alloc_teacher ON allocations(teacher_id);

CREATE TABLE IF NOT EXISTS timetable (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  day        TEXT NOT NULL CHECK (day IN ('Mon','Tue','Wed','Thu','Fri','Sat')),
  period     INTEGER NOT NULL,
  start_time TEXT,
  end_time   TEXT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  teacher_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  room       TEXT,
  UNIQUE (section_id, day, period)
);
CREATE INDEX IF NOT EXISTS idx_tt_school ON timetable(school_id);
CREATE INDEX IF NOT EXISTS idx_tt_teacher ON timetable(teacher_id);

-- ───────────── Transport & Hostel ─────────────
CREATE TABLE IF NOT EXISTS vehicles (
  id             INTEGER PRIMARY KEY,
  school_id      INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  reg_no         TEXT NOT NULL,
  model          TEXT,
  type           TEXT NOT NULL DEFAULT 'Van' CHECK (type IN ('Van','Hiace','Coaster','Bus','Car')),
  capacity       INTEGER NOT NULL DEFAULT 15,
  driver_name    TEXT,
  driver_phone   TEXT,
  driver_license TEXT,
  conductor_name TEXT,
  status         TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','In Workshop','Retired')),
  UNIQUE (school_id, reg_no)
);
CREATE INDEX IF NOT EXISTS idx_vehicles_school ON vehicles(school_id);

CREATE TABLE IF NOT EXISTS routes (
  id           INTEGER PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  vehicle_id   INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  stops        TEXT,
  pickup_time  TEXT,
  drop_time    TEXT,
  monthly_fare REAL NOT NULL DEFAULT 0,
  UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_routes_school ON routes(school_id);

CREATE TABLE IF NOT EXISTS hostels (
  id        INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  type      TEXT NOT NULL CHECK (type IN ('Boys','Girls')),
  warden_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  address   TEXT,
  UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_hostels_school ON hostels(school_id);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  hostel_id   INTEGER NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  room_no     TEXT NOT NULL,
  room_type   TEXT NOT NULL DEFAULT 'Double' CHECK (room_type IN ('Single','Double','Triple','Dormitory')),
  capacity    INTEGER NOT NULL DEFAULT 2,
  monthly_fee REAL NOT NULL DEFAULT 0,
  UNIQUE (hostel_id, room_no)
);
CREATE INDEX IF NOT EXISTS idx_hrooms_school ON hostel_rooms(school_id);

CREATE TABLE IF NOT EXISTS students (
  id                 INTEGER PRIMARY KEY,
  school_id          INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  admission_no       TEXT NOT NULL,
  roll_no            TEXT,
  name               TEXT NOT NULL,
  father_name        TEXT,
  gender             TEXT NOT NULL CHECK (gender IN ('Male','Female')),
  dob                TEXT,
  b_form             TEXT,
  religion           TEXT DEFAULT 'Islam',
  blood_group        TEXT,
  phone              TEXT,
  address            TEXT,
  city               TEXT,
  section_id         INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  parent_id          INTEGER REFERENCES parents(id) ON DELETE SET NULL,
  admission_date     TEXT,
  status             TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Left','Graduated','Struck Off')),
  previous_school    TEXT,
  concession_percent REAL NOT NULL DEFAULT 0 CHECK (concession_percent BETWEEN 0 AND 100),
  concession_reason  TEXT,
  route_id           INTEGER REFERENCES routes(id) ON DELETE SET NULL,
  room_id            INTEGER REFERENCES hostel_rooms(id) ON DELETE SET NULL,
  board_reg_no       TEXT,
  leaving_date       TEXT,
  created_at         TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (school_id, admission_no)
);
CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id, status);
CREATE INDEX IF NOT EXISTS idx_students_section ON students(section_id);
CREATE INDEX IF NOT EXISTS idx_students_parent ON students(parent_id);
CREATE INDEX IF NOT EXISTS idx_students_route ON students(route_id);
CREATE INDEX IF NOT EXISTS idx_students_room ON students(room_id);

-- ───────────── Users / logins ─────────────
CREATE TABLE IF NOT EXISTS users (
  id                   INTEGER PRIMARY KEY,
  username             TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash        TEXT NOT NULL,
  role                 TEXT NOT NULL CHECK (role IN ('superadmin','admin','principal','teacher','accountant','librarian','receptionist','transport','warden','student','parent')),
  full_name            TEXT NOT NULL,
  email                TEXT,
  phone                TEXT,
  school_id            INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  staff_id             INTEGER REFERENCES staff(id) ON DELETE CASCADE,
  student_id           INTEGER REFERENCES students(id) ON DELETE CASCADE,
  parent_id            INTEGER REFERENCES parents(id) ON DELETE CASCADE,
  active               INTEGER NOT NULL DEFAULT 1,
  last_login           TEXT,
  created_at           TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id);

-- ───────────── Attendance & leave ─────────────
CREATE TABLE IF NOT EXISTS student_attendance (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  date       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('P','A','L','Lt')),
  remarks    TEXT,
  marked_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (student_id, date)
);
CREATE INDEX IF NOT EXISTS idx_satt_school ON student_attendance(school_id, date);
CREATE INDEX IF NOT EXISTS idx_satt_section_date ON student_attendance(section_id, date);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id        INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_id  INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  date      TEXT NOT NULL,
  status    TEXT NOT NULL CHECK (status IN ('P','A','L','Lt')),
  check_in  TEXT,
  check_out TEXT,
  UNIQUE (staff_id, date)
);
CREATE INDEX IF NOT EXISTS idx_staff_att_school ON staff_attendance(school_id, date);

CREATE TABLE IF NOT EXISTS leave_requests (
  id             INTEGER PRIMARY KEY,
  school_id      INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  applicant_name TEXT NOT NULL,
  applicant_type TEXT NOT NULL CHECK (applicant_type IN ('Staff','Student')),
  student_id     INTEGER REFERENCES students(id) ON DELETE CASCADE,
  leave_type     TEXT NOT NULL DEFAULT 'Casual' CHECK (leave_type IN ('Casual','Sick','Earned','Maternity','Other')),
  from_date      TEXT NOT NULL,
  to_date        TEXT NOT NULL,
  reason         TEXT,
  status         TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  reviewed_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at    TEXT,
  review_remarks TEXT,
  created_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_leaves_school ON leave_requests(school_id, status);

-- ───────────── Exams ─────────────
CREATE TABLE IF NOT EXISTS exams (
  id           INTEGER PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  term         TEXT NOT NULL DEFAULT 'Mid Term' CHECK (term IN ('Monthly Test','First Term','Mid Term','Send-up','Final Term','Semester Mid','Semester Final')),
  session_id   INTEGER REFERENCES academic_sessions(id) ON DELETE SET NULL,
  start_date   TEXT,
  end_date     TEXT,
  is_published INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_exams_school ON exams(school_id);

CREATE TABLE IF NOT EXISTS exam_schedule (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id     INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id  INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  start_time  TEXT,
  end_time    TEXT,
  total_marks REAL NOT NULL DEFAULT 100,
  room        TEXT,
  UNIQUE (exam_id, class_id, subject_id)
);
CREATE INDEX IF NOT EXISTS idx_exsched_school ON exam_schedule(school_id);

CREATE TABLE IF NOT EXISTS marks (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id    INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  total      REAL NOT NULL DEFAULT 100 CHECK (total > 0),
  obtained   REAL CHECK (obtained IS NULL OR obtained >= 0),
  is_absent  INTEGER NOT NULL DEFAULT 0,
  entered_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (exam_id, student_id, subject_id)
);
CREATE INDEX IF NOT EXISTS idx_marks_school ON marks(school_id);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);

CREATE TABLE IF NOT EXISTS homework (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  teacher_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  date       TEXT NOT NULL,
  due_date   TEXT,
  title      TEXT NOT NULL,
  details    TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hw_school ON homework(school_id);
CREATE INDEX IF NOT EXISTS idx_hw_section ON homework(section_id, date);

-- ───────────── Fees ─────────────
CREATE TABLE IF NOT EXISTS fee_heads (
  id                 INTEGER PRIMARY KEY,
  school_id          INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name               TEXT NOT NULL,
  frequency          TEXT NOT NULL DEFAULT 'Monthly' CHECK (frequency IN ('Monthly','Annual','One-time')),
  concession_applies INTEGER NOT NULL DEFAULT 0,
  description        TEXT,
  UNIQUE (school_id, name)
);
CREATE INDEX IF NOT EXISTS idx_fee_heads_school ON fee_heads(school_id);

CREATE TABLE IF NOT EXISTS fee_structures (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  fee_head_id INTEGER NOT NULL REFERENCES fee_heads(id) ON DELETE CASCADE,
  amount      REAL NOT NULL CHECK (amount >= 0),
  due_month   INTEGER CHECK (due_month IS NULL OR due_month BETWEEN 1 AND 12),
  UNIQUE (class_id, fee_head_id)
);
CREATE INDEX IF NOT EXISTS idx_fee_struct_school ON fee_structures(school_id);

CREATE TABLE IF NOT EXISTS fee_invoices (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  challan_no TEXT NOT NULL,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  month      TEXT NOT NULL,             -- YYYY-MM
  issue_date TEXT NOT NULL,
  due_date   TEXT NOT NULL,
  gross      REAL NOT NULL DEFAULT 0,
  concession REAL NOT NULL DEFAULT 0,
  arrears    REAL NOT NULL DEFAULT 0,
  fine       REAL NOT NULL DEFAULT 0,
  net        REAL NOT NULL DEFAULT 0,  -- gross - concession + arrears + fine
  paid       REAL NOT NULL DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'Unpaid' CHECK (status IN ('Unpaid','Partial','Paid','Carried Forward','Cancelled')),
  carried_to INTEGER REFERENCES fee_invoices(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (school_id, challan_no),
  UNIQUE (student_id, month)
);
CREATE INDEX IF NOT EXISTS idx_inv_school_month ON fee_invoices(school_id, month, status);

CREATE TABLE IF NOT EXISTS fee_invoice_items (
  id          INTEGER PRIMARY KEY,
  invoice_id  INTEGER NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  fee_head_id INTEGER REFERENCES fee_heads(id) ON DELETE SET NULL,
  label       TEXT NOT NULL,
  amount      REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_invoice ON fee_invoice_items(invoice_id);

CREATE TABLE IF NOT EXISTS fee_payments (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  receipt_no  TEXT NOT NULL,
  invoice_id  INTEGER NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  amount      REAL NOT NULL CHECK (amount > 0),
  method      TEXT NOT NULL DEFAULT 'Cash' CHECK (method IN ('Cash','Bank Deposit','JazzCash','Easypaisa','1Bill / Kuickpay','Cheque','Online Transfer')),
  reference   TEXT,
  paid_on     TEXT NOT NULL,
  received_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (school_id, receipt_no)
);
CREATE INDEX IF NOT EXISTS idx_pay_school_date ON fee_payments(school_id, paid_on);

-- ───────────── Accounts & payroll ─────────────
CREATE TABLE IF NOT EXISTS expenses (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  voucher_no  TEXT,
  date        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT,
  amount      REAL NOT NULL CHECK (amount > 0),
  paid_to     TEXT,
  method      TEXT NOT NULL DEFAULT 'Cash',
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (school_id, voucher_no)
);
CREATE INDEX IF NOT EXISTS idx_expenses_school ON expenses(school_id, date);

CREATE TABLE IF NOT EXISTS income (
  id            INTEGER PRIMARY KEY,
  school_id     INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT,
  amount        REAL NOT NULL CHECK (amount > 0),
  received_from TEXT,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_income_school ON income(school_id, date);

CREATE TABLE IF NOT EXISTS payroll (
  id               INTEGER PRIMARY KEY,
  school_id        INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_id         INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  month            TEXT NOT NULL,
  basic            REAL NOT NULL DEFAULT 0,
  allowances       REAL NOT NULL DEFAULT 0,
  bonus            REAL NOT NULL DEFAULT 0,
  absent_days      INTEGER NOT NULL DEFAULT 0,
  absent_deduction REAL NOT NULL DEFAULT 0,
  eobi             REAL NOT NULL DEFAULT 0,
  income_tax       REAL NOT NULL DEFAULT 0,
  advance          REAL NOT NULL DEFAULT 0,
  gross            REAL NOT NULL DEFAULT 0,
  net              REAL NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'Unpaid' CHECK (status IN ('Unpaid','Paid')),
  paid_on          TEXT,
  method           TEXT,
  UNIQUE (staff_id, month)
);
CREATE INDEX IF NOT EXISTS idx_payroll_school ON payroll(school_id, month);

-- ───────────── Library ─────────────
CREATE TABLE IF NOT EXISTS books (
  id           INTEGER PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  accession_no TEXT NOT NULL,
  isbn         TEXT,
  title        TEXT NOT NULL,
  author       TEXT,
  publisher    TEXT,
  category     TEXT,
  language     TEXT NOT NULL DEFAULT 'English',
  rack         TEXT,
  copies       INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 0),
  available    INTEGER NOT NULL DEFAULT 1 CHECK (available >= 0),
  UNIQUE (school_id, accession_no)
);
CREATE INDEX IF NOT EXISTS idx_books_school ON books(school_id);

CREATE TABLE IF NOT EXISTS book_issues (
  id            INTEGER PRIMARY KEY,
  school_id     INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  book_id       INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  borrower_type TEXT NOT NULL CHECK (borrower_type IN ('Student','Staff')),
  student_id    INTEGER REFERENCES students(id) ON DELETE CASCADE,
  staff_id      INTEGER REFERENCES staff(id) ON DELETE CASCADE,
  issue_date    TEXT NOT NULL,
  due_date      TEXT NOT NULL,
  return_date   TEXT,
  fine          REAL NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued','Returned','Lost'))
);
CREATE INDEX IF NOT EXISTS idx_issues_school ON book_issues(school_id, status);
CREATE INDEX IF NOT EXISTS idx_issues_student ON book_issues(student_id);

-- ───────────── Front office ─────────────
CREATE TABLE IF NOT EXISTS enquiries (
  id              INTEGER PRIMARY KEY,
  school_id       INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  date            TEXT NOT NULL,
  student_name    TEXT NOT NULL,
  father_name     TEXT,
  phone           TEXT NOT NULL,
  class_sought    TEXT,
  previous_school TEXT,
  source          TEXT DEFAULT 'Walk-in',
  status          TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Follow-up','Test Scheduled','Admitted','Not Interested')),
  follow_up_date  TEXT,
  notes           TEXT
);
CREATE INDEX IF NOT EXISTS idx_enquiries_school ON enquiries(school_id, status);

CREATE TABLE IF NOT EXISTS visitors (
  id        INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  date      TEXT NOT NULL,
  name      TEXT NOT NULL,
  cnic      TEXT,
  phone     TEXT,
  purpose   TEXT,
  to_meet   TEXT,
  in_time   TEXT,
  out_time  TEXT,
  persons   INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_visitors_school ON visitors(school_id, date);

CREATE TABLE IF NOT EXISTS complaints (
  id               INTEGER PRIMARY KEY,
  school_id        INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  date             TEXT NOT NULL,
  complainant      TEXT NOT NULL,
  complainant_type TEXT NOT NULL DEFAULT 'Parent' CHECK (complainant_type IN ('Parent','Student','Staff','Other')),
  phone            TEXT,
  category         TEXT NOT NULL DEFAULT 'Other',
  description      TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In Progress','Resolved')),
  action_taken     TEXT,
  user_id          INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_complaints_school ON complaints(school_id, status);

-- ───────────── Communication ─────────────
CREATE TABLE IF NOT EXISTS notices (
  id           INTEGER PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  audience     TEXT NOT NULL DEFAULT 'All' CHECK (audience IN ('All','Staff','Teachers','Students','Parents')),
  publish_date TEXT NOT NULL,
  expires_on   TEXT,
  is_pinned    INTEGER NOT NULL DEFAULT 0,
  posted_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_notices_school ON notices(school_id, publish_date);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  start_date  TEXT NOT NULL,
  end_date    TEXT,
  type        TEXT NOT NULL DEFAULT 'Event' CHECK (type IN ('Holiday','Event','Exam','Meeting','Sports')),
  description TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_school ON events(school_id, start_date);

CREATE TABLE IF NOT EXISTS sms_log (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipient  TEXT,
  phone      TEXT NOT NULL,
  message    TEXT NOT NULL,
  category   TEXT,
  status     TEXT NOT NULL DEFAULT 'Sent (simulated)',
  sent_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_sms_school ON sms_log(school_id);

-- ───────────── Store / certificates / audit ─────────────
CREATE TABLE IF NOT EXISTS inventory_items (
  id            INTEGER PRIMARY KEY,
  school_id     INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  category      TEXT,
  unit          TEXT DEFAULT 'pcs',
  quantity      INTEGER NOT NULL DEFAULT 0,
  reorder_level INTEGER NOT NULL DEFAULT 0,
  unit_price    REAL NOT NULL DEFAULT 0,
  location      TEXT
);
CREATE INDEX IF NOT EXISTS idx_inventory_school ON inventory_items(school_id);

CREATE TABLE IF NOT EXISTS certificates (
  id         INTEGER PRIMARY KEY,
  school_id  INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  serial_no  TEXT NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('School Leaving','Character','Bonafide','Provisional')),
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  issued_on  TEXT NOT NULL,
  remarks    TEXT,
  issued_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (school_id, serial_no)
);
CREATE INDEX IF NOT EXISTS idx_cert_school ON certificates(school_id);

CREATE TABLE IF NOT EXISTS audit_log (
  id        INTEGER PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id) ON DELETE SET NULL,
  at        TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username  TEXT,
  action    TEXT NOT NULL,
  entity    TEXT,
  entity_id INTEGER,
  details   TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_school ON audit_log(school_id, id DESC);

-- ───────────── Grading (editable per school) ─────────────
CREATE TABLE IF NOT EXISTS grading_scales (
  id          INTEGER PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  scheme      TEXT NOT NULL,
  min_percent REAL NOT NULL CHECK (min_percent BETWEEN 0 AND 100),
  grade       TEXT NOT NULL,
  remarks     TEXT,
  grade_point REAL,
  is_fail     INTEGER NOT NULL DEFAULT 0,
  UNIQUE (school_id, scheme, grade)
);
CREATE INDEX IF NOT EXISTS idx_grading_school ON grading_scales(school_id, scheme);

-- Marketplace directory imports (src/modules/platform/directory/*.json): one row per listing ever imported, so a
-- listing the Superadmin edits or deletes is never imported again.
CREATE TABLE IF NOT EXISTS directory_imports (
  slug        TEXT PRIMARY KEY,
  source_url  TEXT,
  imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
