# Software Requirements Specification (SRS)

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |
| Status | Ready for sign-off |
| Related | [BRD](BRD.md) · [RBAC matrix](rbac-matrix.md) · [Use cases](use-cases.md) · [Traceability](../05-testing/test-cases-and-traceability.md) · [API spec](../../apps/api/src/docs/openapi.yaml) |

## 1. Introduction

### 1.1 Purpose
This document states what Taleem360 must do (functional requirements) and how well (non-functional requirements). Every requirement has an ID. Tests name the ID they prove, so a failing test points straight at a requirement.

### 1.2 Scope
A multi-tenant web application with a public school marketplace and a management system per school. Clients: Next.js web app (also installable as a PWA) and a Flutter wrapper for Windows, macOS, Linux and Android.

### 1.3 Conventions
- **Shall** = mandatory. **Should** = expected unless there is a reason. **May** = optional.
- **Status:** ✅ implemented and tested · 🟡 implemented, manual test only · ⏳ planned (see [roadmap](../07-maintenance/roadmap.md)).
- Roles: `superadmin`, `admin`, `principal`, `teacher`, `accountant`, `librarian`, `receptionist`, `transport`, `warden`, `student`, `parent`. "Management" means admin and principal.

### 1.4 References
[Market survey](../01-Market-Survey.md) · [Blueprint](../02-Blueprint.md) · [Glossary](glossary.md) · OWASP ASVS 4.0.3 · Pakistan PDP Bill (draft) · PECA 2016.

## 2. Overall description

### 2.1 Product perspective
Browser or app → Next.js (Vercel) → `/api/*` proxied → NestJS API (Render) → PostgreSQL (Neon). See the [software architecture](../03-design/SAD.md).

### 2.2 User classes
See the [stakeholder register](../00-idea/stakeholder-register.md) and the [RBAC matrix](rbac-matrix.md).

### 2.3 Operating environment
Any current browser (Chrome, Edge, Firefox, Safari) on phone or desktop; Android 8+; Windows 10+, macOS 12+, Linux with the Flutter app. Server: Node.js 22.13+ and PostgreSQL 15+ (17 in CI).

### 2.4 Constraints and assumptions
See [BRD §4–5](BRD.md#4-constraints).

## 3. Functional requirements

### 3.1 Platform and marketplace (PLT)

| ID | Requirement | Status |
|---|---|---|
| PLT-001 | A visitor shall be able to search approved schools by city, level and text, without signing in. | ✅ |
| PLT-002 | Public school pages shall never show private fields (admin login, internal notes, pending/rejected schools). | ✅ |
| PLT-003 | A visitor shall be able to send an enquiry to a school; only that school and the superadmin see it. Rate limit 15 a minute per client. | ✅ |
| PLT-004 | A school shall be able to register itself; it stays Pending and cannot sign in until a superadmin approves it. Rate limit 8 a minute. | ✅ |
| PLT-005 | The superadmin shall approve (creating the admin login and default fee heads), reject with a reason, suspend (ending open sessions and hiding the listing) or delete a school. | ✅ |
| PLT-006 | The superadmin shall see platform analytics and all enquiries, but shall not read a school's management data directly. | ✅ |
| PLT-007 | Directory listings may be imported unclaimed; giving one an admin login claims it. | ✅ |
| PLT-008 | The superadmin shall be able to download a full backup. | ✅ |

### 3.2 Authentication and sessions (AUTH)

| ID | Requirement | Status |
|---|---|---|
| AUTH-001 | Users shall sign in with username and password; usernames are case-insensitive. | ✅ |
| AUTH-002 | Passwords shall be stored as bcrypt hashes; never returned by any endpoint. | ✅ |
| AUTH-003 | After 8 failed sign-ins for a username from one address, that pair shall be locked for 10 minutes. Login is limited to 10 requests a minute. | ✅ |
| AUTH-004 | Every private endpoint shall require a valid HS256 bearer token (default life 12 h); forged, `alg=none` or malformed tokens get 401. | ✅ |
| AUTH-005 | A user of a suspended, rejected or deleted school shall not be able to sign in or use an old token. | ✅ |
| AUTH-006 | Every password a person chooses shall have at least 8 characters, a letter and a digit, at most 200 characters, and shall not contain the username. Generated passwords shall be 10 random characters with upper, lower and digit. | ✅ |
| AUTH-007 | Changing one's own password shall end every other session and return a fresh token for the current device. The new password shall differ from the current one. | ✅ |
| AUTH-008 | A user shall be able to sign out of every device at once. | ✅ |
| AUTH-009 | An admin password reset, a deactivation or a role change shall end that user's sessions immediately. | ✅ |
| AUTH-010 | Two-factor sign-in for admin and superadmin. | ⏳ |

### 3.3 Admissions and student information (ADM)

| ID | Requirement | Status |
|---|---|---|
| ADM-001 | Admission shall create the student with an automatic admission number (`ADM-YYYY-NNNN`). | ✅ |
| ADM-002 | The parent shall be found by father CNIC or created; student and parent logins may be created at admission. | ✅ |
| ADM-003 | CNIC/B-Form (`#####-#######-#`) and mobile (`03xx-xxxxxxx`) shall be validated and normalised. | ✅ |
| ADM-004 | Concessions shall have a type from the list (sibling, Hafiz-e-Quran, staff child, orphan, merit, need-based, sports) and an amount or percentage. | ✅ |
| ADM-005 | Admission, promotion, and moving a student into a section shall be refused when the section is at capacity. | ✅ |
| ADM-006 | Students shall be promoted or moved between sections in bulk, in one transaction. | ✅ |
| ADM-007 | Certificates (SLC, character, bonafide) shall print on the school letterhead; an SLC shall be refused while dues are outstanding unless an admin overrides, and the override is audited. | ✅ |
| ADM-008 | ID cards shall print for a section. | ✅ |
| ADM-009 | A public online admission form that feeds the enquiry list. | ⏳ |

### 3.4 Academics (ACD)

| ID | Requirement | Status |
|---|---|---|
| ACD-001 | Management shall maintain sessions, classes, sections (with capacity and class teacher), subjects and subject allocations. | ✅ |
| ACD-002 | A weekly timetable shall be kept per section; a teacher sees their own timetable. | ✅ |
| ACD-003 | Teachers shall post homework only for sections they teach; parents see it in the portal. | ✅ |

### 3.5 Attendance (ATT)

| ID | Requirement | Status |
|---|---|---|
| ATT-001 | A teacher shall mark attendance (P/A/L/Late) only for sections they teach or are class teacher of. | ✅ |
| ATT-002 | Attendance shall not be marked for a future date. | ✅ |
| ATT-003 | When a student is marked absent, the parent shall get an SMS (if the school enables it). | ✅ |
| ATT-004 | Re-saving a sheet shall text only parents of students who were not already absent that day. | ✅ |
| ATT-005 | A monthly register and a staff attendance sheet shall be available to management. | ✅ |
| ATT-006 | Marking attendance offline and syncing later. | ⏳ |

### 3.6 Examinations (EXM)

| ID | Requirement | Status |
|---|---|---|
| EXM-001 | Management shall create exams and the date sheet. | ✅ |
| EXM-002 | Marks shall be entered per exam, section and subject, with an absent flag, and cannot exceed total marks. | ✅ |
| EXM-003 | Results shall use the grading scale of the class level (IBCC 2026 40% pass by default, legacy BISE 33%, HEC GPA for BS); scales are editable. | ✅ |
| EXM-004 | A teacher shall be offered, and allowed to save, only subjects allocated to them in that section (class teacher: all subjects of their class). | ✅ |
| EXM-005 | Publishing an exam shall make results visible in the portal and lock marks for teachers (management may still correct them). | ✅ |
| EXM-006 | Result cards (DMC) with position shall be printable. | ✅ |

### 3.7 Fees (FEE)

| ID | Requirement | Status |
|---|---|---|
| FEE-001 | Fee heads and per-class fee structures shall be maintained by admin or accountant. New schools get default heads. | ✅ |
| FEE-002 | Monthly challans shall be generated per class or for all, skipping students admitted after that month and duplicates for the same month. | ✅ |
| FEE-003 | Concessions shall be applied, and unpaid balances carried forward as arrears. | ✅ |
| FEE-004 | A late fine shall apply after the due date, capped at a percentage of the challan; it may be waived at payment. | ✅ |
| FEE-005 | Every challan shall carry a Kuickpay/1Bill consumer number (prefix setting + challan number) and print as three parts. | ✅ |
| FEE-006 | Part and full payments shall be recorded with method (cash, bank, JazzCash, Easypaisa, 1Bill/Kuickpay, cheque, online transfer) and reference; amount cannot exceed the balance. | ✅ |
| FEE-007 | Each payment shall get a printable receipt with a number unique within the school. | ✅ |
| FEE-008 | Defaulters shall be listed only for overdue amounts, with SMS reminders. | ✅ |
| FEE-009 | Collection reports shall list receipts for a date range with totals. | ✅ |
| FEE-010 | An unpaid challan shall be cancellable. | ✅ |
| FEE-011 | Payment dates shall not be in the future. | ✅ |
| FEE-012 | Recording a payment shall accept an `Idempotency-Key`; a retry with the same key shall return the first result and record nothing new. The same key used on another challan is a 409. Receipt numbers come from a per-school counter. | ✅ |
| FEE-013 | Only an admin shall reverse a payment, giving a reason (5+ characters). The reversal is kept in a log, the challan balance and status are recalculated, the receipt number is never reused, and reversals show on the challan and collection report. | ✅ |
| FEE-014 | Raast QR on challans and online payment callbacks (JazzCash, Easypaisa, 1Bill). | ⏳ |

### 3.8 Accounts (ACC)

| ID | Requirement | Status |
|---|---|---|
| ACC-001 | Expenses with sequential voucher numbers, and other income, shall be recorded by admin or accountant. | ✅ |
| ACC-002 | Inventory items shall have stock and reorder levels. | ✅ |

### 3.9 HR and payroll (HR)

| ID | Requirement | Status |
|---|---|---|
| HR-001 | Staff records (teaching and support) with CNIC, designation, salary and bank details. | ✅ |
| HR-002 | Staff attendance per day. | ✅ |
| HR-003 | Monthly payslips with allowances, deductions, unpaid absence, EOBI employee share and income tax from editable slabs. | ✅ |
| HR-004 | Pay one or all payslips; printable slip; staff see only their own slips. | ✅ |
| HR-005 | Staff, students and parents shall apply for leave; management reviews. | ✅ |
| HR-006 | A leave request shall be reviewed only once (Pending → Approved/Rejected). Approving a staff leave shall mark those days (except Sundays) as Leave in staff attendance, so payroll does not deduct them. | ✅ |

### 3.10 Library (LIB)

| ID | Requirement | Status |
|---|---|---|
| LIB-001 | Catalogue with accession numbers and copies. | ✅ |
| LIB-002 | Issue to students or staff with a due date; a copy must be available. | ✅ |
| LIB-003 | Return works out a per-day late fine; a lost book is charged its price. | ✅ |
| LIB-004 | Parents see books on loan and fines in the portal. | ✅ |
| LIB-005 | Unbilled library fines shall be added once to the student's next fee challan (item "Library fine"), unless the school sets fines to be paid at the library desk. Cancelling the challan releases them. | ✅ |
| LIB-006 | Books shall be issued only to students and staff who are Active or On Leave. | ✅ |

### 3.11 Transport and hostel (TRN, HST)

| ID | Requirement | Status |
|---|---|---|
| TRN-001 | Routes with fares and vehicles with capacity; students assigned to routes; transport staff see only those students. | ✅ |
| HST-001 | Hostels and rooms with capacity; students assigned to rooms; the warden sees only residents. | ✅ |

### 3.12 Communication (COM)

| ID | Requirement | Status |
|---|---|---|
| COM-001 | Notices by audience, with pin and expiry; events and holidays. | ✅ |
| COM-002 | SMS compose with recipient preview, segment count (Urdu UCS-2 aware) and a log. Sending is simulated until a gateway is connected. | ✅ |
| COM-003 | Parents and students raise complaints; front office follows up. | ✅ |
| COM-004 | Real SMS / WhatsApp gateway. | ⏳ |
| COM-005 | Push notifications in the apps. | ⏳ |

### 3.13 Parent and student portal (PRT)

| ID | Requirement | Status |
|---|---|---|
| PRT-001 | A parent shall switch between their own children and see overview, attendance, timetable, homework, published results, fees, library and date sheet. | ✅ |
| PRT-002 | A parent or student shall never open another family's child, even by changing the ID in the address. | ✅ |

### 3.14 Reports and administration (RPT, SET)

| ID | Requirement | Status |
|---|---|---|
| RPT-001 | Dashboards per role and an overview report (enrolment, fee, attendance, expenses). | ✅ |
| SET-001 | Admin shall manage users: create, deactivate, change role, reset password, bulk-create logins for students, parents and staff. | ✅ |
| SET-002 | School settings (letterhead, fine rules, Kuickpay prefix, SMS switches, EOBI, tax slabs, `library_fines_on_challan`) shall be editable by admin. | ✅ |
| SET-003 | Generic modules shall be described by `/api/meta` so the web app builds forms and tables from one definition. | ✅ |

## 4. Non-functional requirements

### 4.1 Security (SEC)

| ID | Requirement | Status |
|---|---|---|
| SEC-TEN-01 | Every query shall be scoped to the user's school; `school_id` in a request body shall be ignored; references to another school's rows are refused. | ✅ |
| SEC-RBAC-01 | Role checks shall run on the server for every route (module level) and row scopes for teacher, transport, warden, parent and student. | ✅ |
| SEC-INP-01 | All input shall be validated (zod or resource field rules); SQL shall use bound parameters; malformed JSON and bodies over 2 MB get clean 4xx. | ✅ |
| SEC-OUT-01 | Error responses shall not show stack traces or SQL; stored text is returned as data. | ✅ |
| SEC-HDR-01 | Security headers via helmet; CORS only for configured origins; the framework is not advertised. | ✅ |
| SEC-RATE-01 | 300 requests a minute per client; tighter limits on login, signup and contact. | ✅ |
| SEC-AUD-01 | Every create, update and delete shall be audited with user, time, client IP, and, for updates, the changed fields with old and new values (secrets masked); for deletes, the deleted row. | ✅ |
| SEC-PRIV-01 | Personal data of children shall be visible only to roles that need it; backups are superadmin-only. | ✅ |

### 4.2 Operations (NFR-OPS)

| ID | Requirement | Status |
|---|---|---|
| NFR-OPS-01 | `GET /api/health` shall answer while the process is up (liveness). | ✅ |
| NFR-OPS-02 | `GET /api/health/ready` shall check the database and answer 503 when it is unreachable. The OpenAPI 3.1 contract shall be served at `/api/docs/openapi.yaml` and list every route. | ✅ |
| NFR-OPS-03 | Every response shall carry `X-Request-Id` (a well-formed incoming one is kept); server errors are logged with it. | ✅ |
| NFR-OPS-04 | The schema shall be applied idempotently at every start; no manual migration step. | ✅ |
| NFR-OPS-05 | Backups: Neon point-in-time history plus on-demand JSON export. | ✅ |

### 4.3 Performance and capacity (NFR-PERF)

| ID | Requirement | Target |
|---|---|---|
| NFR-PERF-01 | API p95 latency for list and detail endpoints | < 500 ms at 50 concurrent users per school |
| NFR-PERF-02 | Challan generation for 1,000 students | < 30 s |
| NFR-PERF-03 | Lists are paged; no list endpoint returns unbounded rows | Default 25 a page, capped per resource |
| NFR-PERF-04 | First load of a signed-in page | < 200 KB JS gzipped |

### 4.4 Reliability and availability (NFR-REL)

| ID | Requirement | Target |
|---|---|---|
| NFR-REL-01 | Multi-row writes (challans, payroll, promotion, attendance, payment, reversal) run in one transaction | Always |
| NFR-REL-02 | Monthly availability (business hours, Pakistan time) | 99.5% once on paid hosting; best-effort on free tier |
| NFR-REL-03 | Recovery point / recovery time objectives | RPO ≤ 24 h (export) or minutes (Neon PITR); RTO ≤ 4 h |

### 4.5 Usability and accessibility (NFR-UX)

| ID | Requirement |
|---|---|
| NFR-UX-01 | Every screen works on a 360 px wide phone. |
| NFR-UX-02 | Light, dark and system themes; motion off under `prefers-reduced-motion`. |
| NFR-UX-03 | Error messages are full sentences a user can act on. |
| NFR-UX-04 | Keyboard reachable controls, visible focus, labels on every input (WCAG 2.1 AA as the target). |
| NFR-UX-05 | Urdu interface. ⏳ |

### 4.6 Maintainability (NFR-MNT)

| ID | Requirement |
|---|---|
| NFR-MNT-01 | Automated tests run on every push (embedded PostgreSQL and real PostgreSQL 17). |
| NFR-MNT-02 | Simple modules are declared once in `resource.definitions.ts`. |
| NFR-MNT-03 | Rules that change by law (grading, tax slabs, EOBI, fine cap) are data, not code. |

## 5. External interfaces

| Interface | Direction | Status |
|---|---|---|
| REST/JSON API under `/api` ([OpenAPI](../../apps/api/src/docs/openapi.yaml), [API design](../03-design/api-design.md)) | Clients → API | ✅ |
| SMS gateway | API → provider | Simulated, ⏳ live |
| Payment gateways / 1Bill / Raast | Provider → API | ⏳ |
| Vercel Blob (legacy data import only) | API → Vercel | ✅ |

## 6. Data requirements

See the [database design](../03-design/database.md). Money in whole rupees; dates as `YYYY-MM-DD`; all tenant tables carry `school_id`.

## 7. Change control

Changes to approved requirements use the [change request template](change-request-template.md) and are recorded in the [decision log](../02-planning/decision-log.md).
