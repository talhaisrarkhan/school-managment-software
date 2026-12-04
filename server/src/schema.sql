-- Taleem360 database schema (SQLite)
-- Money is stored in Pakistani Rupees (PKR) as REAL. Dates are ISO strings (YYYY-MM-DD).

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- ───────────── People ─────────────
CREATE TABLE IF NOT EXISTS staff (
  id            INTEGER PRIMARY KEY,
  employee_no   TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  father_name   TEXT,
  gender        TEXT CHECK (gender IN ('Male','Female')),
  dob           TEXT,
  cnic          TEXT UNIQUE,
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
  created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parents (
  id                INTEGER PRIMARY KEY,
  father_name       TEXT NOT NULL,
  father_cnic       TEXT UNIQUE,
  father_phone      TEXT,
  father_occupation TEXT,
  mother_name       TEXT,
  mother_phone      TEXT,
  email             TEXT,
  address           TEXT,
  city              TEXT,
  created_at        TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ───────────── Academics ─────────────
CREATE TABLE IF NOT EXISTS academic_sessions (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  start_date TEXT NOT NULL,
  end_date   TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS classes (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  level      TEXT NOT NULL CHECK (level IN ('Pre-Primary','Primary','Middle','Secondary','Higher Secondary','Undergraduate')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sections (
  id               INTEGER PRIMARY KEY,
  class_id         INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  class_teacher_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  room             TEXT,
  capacity         INTEGER NOT NULL DEFAULT 40,
  UNIQUE (class_id, name)
);
CREATE INDEX IF NOT EXISTS idx_sections_teacher ON sections(class_teacher_id);

CREATE TABLE IF NOT EXISTS subjects (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL UNIQUE,
  kind        TEXT NOT NULL DEFAULT 'Theory' CHECK (kind IN ('Theory','Practical','Theory + Practical')),
  credit_hours INTEGER NOT NULL DEFAULT 3
);

CREATE TABLE IF NOT EXISTS allocations (
  id               INTEGER PRIMARY KEY,
  section_id       INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id       INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id       INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  periods_per_week INTEGER NOT NULL DEFAULT 5,
  UNIQUE (section_id, subject_id)
);
CREATE INDEX IF NOT EXISTS idx_alloc_teacher ON allocations(teacher_id);

CREATE TABLE IF NOT EXISTS timetable (
  id         INTEGER PRIMARY KEY,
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
CREATE INDEX IF NOT EXISTS idx_tt_teacher ON timetable(teacher_id);

-- ───────────── Transport & Hostel (referenced by students) ─────────────
CREATE TABLE IF NOT EXISTS vehicles (
  id             INTEGER PRIMARY KEY,
  reg_no         TEXT NOT NULL UNIQUE,
  model          TEXT,
  type           TEXT NOT NULL DEFAULT 'Van' CHECK (type IN ('Van','Hiace','Coaster','Bus','Car')),
  capacity       INTEGER NOT NULL DEFAULT 15,
  driver_name    TEXT,
  driver_phone   TEXT,
  driver_license TEXT,
  conductor_name TEXT,
  status         TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','In Workshop','Retired'))
);

CREATE TABLE IF NOT EXISTS routes (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL UNIQUE,
  vehicle_id   INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  stops        TEXT,
  pickup_time  TEXT,
  drop_time    TEXT,
  monthly_fare REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hostels (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  type      TEXT NOT NULL CHECK (type IN ('Boys','Girls')),
  warden_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  address   TEXT
);

CREATE TABLE IF NOT EXISTS hostel_rooms (
  id          INTEGER PRIMARY KEY,
  hostel_id   INTEGER NOT NULL REFERENCES hostels(id) ON DELETE CASCADE,
  room_no     TEXT NOT NULL,
  room_type   TEXT NOT NULL DEFAULT 'Double' CHECK (room_type IN ('Single','Double','Triple','Dormitory')),
  capacity    INTEGER NOT NULL DEFAULT 2,
  monthly_fee REAL NOT NULL DEFAULT 0,
  UNIQUE (hostel_id, room_no)
);

CREATE TABLE IF NOT EXISTS students (
  id                 INTEGER PRIMARY KEY,
  admission_no       TEXT NOT NULL UNIQUE,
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
  created_at         TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_students_section ON students(section_id);
CREATE INDEX IF NOT EXISTS idx_students_parent ON students(parent_id);
CREATE INDEX IF NOT EXISTS idx_students_route ON students(route_id);
CREATE INDEX IF NOT EXISTS idx_students_room ON students(room_id);

-- ───────────── Users / logins ─────────────
CREATE TABLE IF NOT EXISTS users (
  id                   INTEGER PRIMARY KEY,
  username             TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash        TEXT NOT NULL,
  role                 TEXT NOT NULL CHECK (role IN ('admin','principal','teacher','accountant','librarian','receptionist','transport','warden','student','parent')),
  full_name            TEXT NOT NULL,
  email                TEXT,
  phone                TEXT,
  staff_id             INTEGER REFERENCES staff(id) ON DELETE CASCADE,
  student_id           INTEGER REFERENCES students(id) ON DELETE CASCADE,
  parent_id            INTEGER REFERENCES parents(id) ON DELETE CASCADE,
  active               INTEGER NOT NULL DEFAULT 1,
  last_login           TEXT,
  created_at           TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ───────────── Attendance & leave ─────────────
CREATE TABLE IF NOT EXISTS student_attendance (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL,
  date       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('P','A','L','Lt')),
  remarks    TEXT,
  marked_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (student_id, date)
);
CREATE INDEX IF NOT EXISTS idx_satt_section_date ON student_attendance(section_id, date);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id        INTEGER PRIMARY KEY,
  staff_id  INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  date      TEXT NOT NULL,
  status    TEXT NOT NULL CHECK (status IN ('P','A','L','Lt')),
  check_in  TEXT,
  check_out TEXT,
  UNIQUE (staff_id, date)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id             INTEGER PRIMARY KEY,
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

-- ───────────── Exams ─────────────
CREATE TABLE IF NOT EXISTS exams (
  id           INTEGER PRIMARY KEY,
  name         TEXT NOT NULL,
  term         TEXT NOT NULL DEFAULT 'Mid Term' CHECK (term IN ('Monthly Test','First Term','Mid Term','Send-up','Final Term','Semester Mid','Semester Final')),
  session_id   INTEGER REFERENCES academic_sessions(id) ON DELETE SET NULL,
  start_date   TEXT,
  end_date     TEXT,
  is_published INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exam_schedule (
  id         INTEGER PRIMARY KEY,
  exam_id    INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  start_time TEXT,
  end_time   TEXT,
  total_marks REAL NOT NULL DEFAULT 100,
  room       TEXT,
  UNIQUE (exam_id, class_id, subject_id)
);

CREATE TABLE IF NOT EXISTS marks (
  id         INTEGER PRIMARY KEY,
  exam_id    INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  total      REAL NOT NULL DEFAULT 100 CHECK (total > 0),
  obtained   REAL CHECK (obtained IS NULL OR obtained >= 0),
  is_absent  INTEGER NOT NULL DEFAULT 0,
  entered_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (exam_id, student_id, subject_id)
);
CREATE INDEX IF NOT EXISTS idx_marks_student ON marks(student_id);

CREATE TABLE IF NOT EXISTS homework (
  id         INTEGER PRIMARY KEY,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  teacher_id INTEGER REFERENCES staff(id) ON DELETE SET NULL,
  date       TEXT NOT NULL,
  due_date   TEXT,
  title      TEXT NOT NULL,
  details    TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hw_section ON homework(section_id, date);

-- ───────────── Fees ─────────────
CREATE TABLE IF NOT EXISTS fee_heads (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  frequency   TEXT NOT NULL DEFAULT 'Monthly' CHECK (frequency IN ('Monthly','Annual','One-time')),
  concession_applies INTEGER NOT NULL DEFAULT 0,
  description TEXT
);

CREATE TABLE IF NOT EXISTS fee_structures (
  id          INTEGER PRIMARY KEY,
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  fee_head_id INTEGER NOT NULL REFERENCES fee_heads(id) ON DELETE CASCADE,
  amount      REAL NOT NULL CHECK (amount >= 0),
  due_month   INTEGER CHECK (due_month IS NULL OR due_month BETWEEN 1 AND 12),
  UNIQUE (class_id, fee_head_id)
);

CREATE TABLE IF NOT EXISTS fee_invoices (
  id          INTEGER PRIMARY KEY,
  challan_no  TEXT NOT NULL UNIQUE,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  month       TEXT NOT NULL,             -- YYYY-MM
  issue_date  TEXT NOT NULL,
  due_date    TEXT NOT NULL,
  gross       REAL NOT NULL DEFAULT 0,
  concession  REAL NOT NULL DEFAULT 0,
  arrears     REAL NOT NULL DEFAULT 0,
  fine        REAL NOT NULL DEFAULT 0,
  net         REAL NOT NULL DEFAULT 0,  -- gross - concession + arrears + fine
  paid        REAL NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'Unpaid' CHECK (status IN ('Unpaid','Partial','Paid','Carried Forward','Cancelled')),
  carried_to  INTEGER REFERENCES fee_invoices(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_id, month)
);
CREATE INDEX IF NOT EXISTS idx_inv_month_status ON fee_invoices(month, status);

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
  receipt_no  TEXT NOT NULL UNIQUE,
  invoice_id  INTEGER NOT NULL REFERENCES fee_invoices(id) ON DELETE CASCADE,
  amount      REAL NOT NULL CHECK (amount > 0),
  method      TEXT NOT NULL DEFAULT 'Cash' CHECK (method IN ('Cash','Bank Deposit','JazzCash','Easypaisa','1Bill / Kuickpay','Cheque','Online Transfer')),
  reference   TEXT,
  paid_on     TEXT NOT NULL,
  received_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_pay_date ON fee_payments(paid_on);

-- ───────────── Accounts & payroll ─────────────
CREATE TABLE IF NOT EXISTS expenses (
  id          INTEGER PRIMARY KEY,
  voucher_no  TEXT UNIQUE,
  date        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT,
  amount      REAL NOT NULL CHECK (amount > 0),
  paid_to     TEXT,
  method      TEXT NOT NULL DEFAULT 'Cash',
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS income (
  id            INTEGER PRIMARY KEY,
  date          TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT,
  amount        REAL NOT NULL CHECK (amount > 0),
  received_from TEXT,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payroll (
  id               INTEGER PRIMARY KEY,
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

-- ───────────── Library ─────────────
CREATE TABLE IF NOT EXISTS books (
  id           INTEGER PRIMARY KEY,
  accession_no TEXT NOT NULL UNIQUE,
  isbn         TEXT,
  title        TEXT NOT NULL,
  author       TEXT,
  publisher    TEXT,
  category     TEXT,
  language     TEXT NOT NULL DEFAULT 'English',
  rack         TEXT,
  copies       INTEGER NOT NULL DEFAULT 1 CHECK (copies >= 0),
  available    INTEGER NOT NULL DEFAULT 1 CHECK (available >= 0)
);

CREATE TABLE IF NOT EXISTS book_issues (
  id            INTEGER PRIMARY KEY,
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
CREATE INDEX IF NOT EXISTS idx_issues_student ON book_issues(student_id);

-- ───────────── Front office ─────────────
CREATE TABLE IF NOT EXISTS enquiries (
  id              INTEGER PRIMARY KEY,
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

CREATE TABLE IF NOT EXISTS visitors (
  id       INTEGER PRIMARY KEY,
  date     TEXT NOT NULL,
  name     TEXT NOT NULL,
  cnic     TEXT,
  phone    TEXT,
  purpose  TEXT,
  to_meet  TEXT,
  in_time  TEXT,
  out_time TEXT,
  persons  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS complaints (
  id               INTEGER PRIMARY KEY,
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

-- ───────────── Communication ─────────────
CREATE TABLE IF NOT EXISTS notices (
  id           INTEGER PRIMARY KEY,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  audience     TEXT NOT NULL DEFAULT 'All' CHECK (audience IN ('All','Staff','Teachers','Students','Parents')),
  publish_date TEXT NOT NULL,
  expires_on   TEXT,
  is_pinned    INTEGER NOT NULL DEFAULT 0,
  posted_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY,
  title       TEXT NOT NULL,
  start_date  TEXT NOT NULL,
  end_date    TEXT,
  type        TEXT NOT NULL DEFAULT 'Event' CHECK (type IN ('Holiday','Event','Exam','Meeting','Sports')),
  description TEXT
);

CREATE TABLE IF NOT EXISTS sms_log (
  id         INTEGER PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  recipient  TEXT,
  phone      TEXT NOT NULL,
  message    TEXT NOT NULL,
  category   TEXT,
  status     TEXT NOT NULL DEFAULT 'Sent (simulated)',
  sent_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- ───────────── Store / certificates / audit ─────────────
CREATE TABLE IF NOT EXISTS inventory_items (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  category      TEXT,
  unit          TEXT DEFAULT 'pcs',
  quantity      INTEGER NOT NULL DEFAULT 0,
  reorder_level INTEGER NOT NULL DEFAULT 0,
  unit_price    REAL NOT NULL DEFAULT 0,
  location      TEXT
);

CREATE TABLE IF NOT EXISTS certificates (
  id         INTEGER PRIMARY KEY,
  serial_no  TEXT NOT NULL UNIQUE,
  type       TEXT NOT NULL CHECK (type IN ('School Leaving','Character','Bonafide','Provisional')),
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  issued_on  TEXT NOT NULL,
  remarks    TEXT,
  issued_by  INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id        INTEGER PRIMARY KEY,
  at        TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username  TEXT,
  action    TEXT NOT NULL,
  entity    TEXT,
  entity_id INTEGER,
  details   TEXT
);

-- ───────────── Grading (editable; boards change their scales) ─────────────
CREATE TABLE IF NOT EXISTS grading_scales (
  id          INTEGER PRIMARY KEY,
  scheme      TEXT NOT NULL,
  min_percent REAL NOT NULL CHECK (min_percent BETWEEN 0 AND 100),
  grade       TEXT NOT NULL,
  remarks     TEXT,
  grade_point REAL,
  is_fail     INTEGER NOT NULL DEFAULT 0,
  UNIQUE (scheme, grade)
);
