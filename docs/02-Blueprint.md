# 02 — Blueprint: Taleem360 School & College Management System

This blueprint turns the market survey ([01-Market-Survey.md](01-Market-Survey.md)) into the product that is built in this folder. It covers who uses the system, what each module does, the Pakistan-specific rules, the data model, the architecture and the roadmap.

**Product:** Taleem360 ("taleem" means education).
**Scope:** one campus, from Playgroup through Matric, Intermediate and BS.
**Clients:** a Next.js web portal (installable as a PWA) and a Flutter app for Windows, macOS, Linux and Android, all served by one API.

> Version 2.2, 2026-12-09. The full documentation set (charter, requirements, design, testing, deployment and maintenance) is indexed in [docs/README.md](README.md). This blueprint stays as the product overview.

---

## 1. Design principles (from the survey)

| Principle | What the survey found | How Taleem360 applies it |
|---|---|---|
| Fees come first | Pakistani buyers choose software for its challans, reconciliation and defaulter lists | Three-part bank challan with Kuickpay/1Bill consumer number, arrears carried forward, capped late fine, defaulters counted only on overdue dues, one-click SMS reminders |
| Rules are data, not code | IBCC moved the pass mark from 33% to 40% during 2026–27, HEC tables differ by university, and tax slabs change every Finance Act | Grading scales, the late-fee cap, the Kuickpay prefix, EOBI share and income-tax slabs are all editable settings or tables |
| Print what parents ask for | Every local competitor prints SLCs, character certificates, DMCs, ID cards and slips | Printable challans, receipts, DMC result cards, payslips, ID cards and certificates with the school letterhead and Urdu name |
| Dues gate the SLC | Schools hold the School Leaving Certificate until arrears are paid (Punjab 2020 directive) | Issuing an SLC is blocked while dues are outstanding; an admin can override, and the override is audited |
| One login per person, scoped data | Parents, teachers and staff must see only their own records | Role-based menus plus row-level scopes enforced on the server, not only hidden in the UI |
| Works on a phone | Mobile-first competitors win on adoption | The same Next.js app runs in the browser, as a PWA and inside the Flutter app, with a drawer menu and safe-area support |

## 2. Users and portals

| Role | Portal | Main jobs |
|---|---|---|
| Administrator | Full system | Setup, users & logins, settings, backups, audit log |
| Principal | Management | Dashboards, approvals (leave, complaints), results publishing, reports |
| Teacher | Teacher portal | Mark attendance for own sections, enter marks, homework diary, own timetable, payslips, leave |
| Accountant | Finance | Fee structures, challan generation, collection, defaulters, expenses/income, payroll, reports |
| Librarian | Library | Catalogue, issue/return, fines |
| Front office (receptionist) | Front office | Enquiries, visitors, admissions, certificates, SMS, complaints |
| Transport manager | Transport | Routes, vehicles, students on routes |
| Hostel warden | Hostel | Hostels, rooms, residents |
| Parent | Parent portal / app | Child switcher, attendance calendar, results/DMC, fee challans, homework, timetable, date sheet, notices, leave, complaints |
| Student | Student portal / app | The same views for themselves |

Permissions are enforced by the API on every request:

- **Module level:** each resource lists the roles that can read it and the roles that can write it.
- **Row level:**
  - A teacher sees only the sections they teach or are class teacher of.
  - Transport and hostel staff see only students on routes or in rooms.
  - Parents see only their own children, and a student sees only themself.

## 3. Modules

1. **Front office.** Admission enquiries with follow-up dates, a visitor book and complaints.
2. **Admissions & student information.** Admissions:
   - Admission with automatic admission numbers.
   - The parent is found by father CNIC or created new.
   - B-Form/CNIC and mobile numbers are validated and normalised to Pakistani formats.
   - Fee concession with a reason: sibling, Hafiz-e-Quran, staff child, orphan, merit, need-based or sports.

   Student records:
   - Transport and hostel assignment.
   - Board registration number.
   - Student profile with tabs for attendance, results, fees, library and certificates.
   - Promotion between sections, and ID cards.
3. **Academics.** Sessions, classes (Playgroup → BS), sections, subjects, teacher allocation, the weekly timetable and the homework diary.
4. **Attendance.** Daily student attendance (Present / Absent / Leave / Late) per section, with SMS to parents of absent students. A monthly register, staff attendance and dashboards.
5. **Examinations.** Exams, date sheets and marks entry with absent flags. Results are calculated with the scale configured for the class level:
   - "IBCC 2026 (40% pass)" by default.
   - "Legacy BISE (33%)" is kept for older cohorts.
   - "HEC (BS)" GPA for degree classes.

   Tabulation sheets include positions. Results are published to the portal, and DMC result cards are printable.
6. **Fees.** Fee heads and per-class structures, plus monthly challan generation that:
   - skips students admitted after that month,
   - applies concessions,
   - carries arrears forward into the next challan.

   Collection, printing and reports:
   - Part and full payments by cash, bank, JazzCash, Easypaisa, 1Bill/Kuickpay, cheque or online transfer.
   - Receipts, and a three-part challan print.
   - A late fine with a percentage cap.
   - Defaulters with SMS reminders, and collection reports.
7. **Accounts.** Expenses with sequential voucher numbers, other income, and a store/inventory with reorder levels.
8. **HR & payroll.**
   - Staff records (teaching and support).
   - Leave requests with approval.
   - Monthly payroll with allowances, deductions, EOBI (employee share), and income tax from editable slabs.
   - Pay one or pay all, payslips, and a "My payslips" page for staff.
9. **Library.** Catalogue with accession numbers, issue/return for students and staff, per-day fines and lost-book fines.
10. **Transport & hostel.** Routes with fares and vehicles, with capacity occupancy. Hostels and rooms with occupancy.
11. **Communication.** Notice board by audience (pinned or expiring), events & holidays, and SMS compose with templates and a character/part counter. SMS sending is simulated and logged until a gateway is connected.
12. **Reports & administration.** Overview reports with charts and table views. Users & logins, including bulk login generation for students, parents and staff, and password resets. School settings, a one-click database backup and the audit log.

## 4. Pakistan-specific rules implemented

| Rule | Implementation |
|---|---|
| CNIC / B-Form `#####-#######-#` | Validated and normalised on save |
| Mobile `03xx-xxxxxxx` | Normalised from +92, 92 or plain input |
| IBCC 40% pass, U grade | Default "IBCC 2026" scale; editable in Grading Scales |
| Legacy 33% BISE scale | Kept as a selectable scheme |
| HEC GPA for BS | "HEC (BS)" scale with grade points |
| Kuickpay / 1Bill consumer number | The prefix setting plus the challan number, printed on every challan |
| Late fee with cap | `late_fee` setting, capped at `late_fee_cap_percent` of the challan |
| SLC blocked on dues | Server check with an audited admin override |
| EOBI employee share | `eobi_employee_share` setting (Rs 400 by default) |
| Income tax (salaried) | Editable JSON slab table; the Tax Year 2026 default is seeded |
| Session April–March, 6-day week | Session dates and timetable days Mon–Sat are configurable |
| Urdu | School name in Nastaliq on the letterhead and print documents; SMS counter handles Urdu (UCS-2) |

## 5. Data model (PostgreSQL, 48 tables)

```
settings ─ grading_scales ─ academic_sessions
classes ─< sections ─< students >─ parents
   │          │  └─< student_attendance, marks, fee_invoices ─< fee_invoice_items, fee_payments
   │          └─< timetable, allocations >─ subjects, staff
   └─< fee_structures >─ fee_heads
staff ─< staff_attendance, payroll, leave_requests, homework
exams ─< exam_schedule, marks
books ─< book_issues >─ students | staff
routes >─ vehicles ; hostels ─< hostel_rooms ─< students
enquiries, visitors, complaints, notices, events, sms_log, inventory_items,
expenses, income, certificates, users (→ staff | student | parent), audit_log
```

- Money is stored in whole rupees, and dates are ISO `YYYY-MM-DD`.
- Every create, update and delete writes an `audit_log` row with the user, action, entity, client IP and, for updates, old and new values (deletes keep the deleted row).
- Full dictionary, ERD and indexes: [03-design/database.md](03-design/database.md).
- Unique and foreign-key constraints are mapped to friendly 409 messages.

## 6. Architecture

```
┌────────────────── Clients ──────────────────┐
│ Browser / PWA        Flutter app             │
│                      (Win · macOS · Linux ·  │
│                       Android, web view)     │
└──────────────────────┬──────────────────────┘
                       │ HTTPS
┌──────────────────────▼──────────────────────┐
│ Next.js 16 web app (Vercel)                  │
│  /api/* rewritten to the API (same origin)   │
└──────────────────────┬──────────────────────┘
                       │ HTTPS + JSON, Bearer JWT
┌──────────────────────▼──────────────────────┐
│ NestJS 12 API (Render, Docker, :5050)        │
│  • guards: throttle → JWT (+token version)   │
│    → roles; zod validation; error filter     │
│  • declarative resource registry → generic   │
│    CRUD with tenant and row scopes           │
│  • workflow modules: admissions, fees,       │
│    exams, payroll, portal, platform …        │
└──────────────────────┬──────────────────────┘
                       │ pg pool (TLS) or embedded PGlite
             PostgreSQL: Neon in production
```

Details, C4 diagrams and the request lifecycle: [03-design/SAD.md](03-design/SAD.md). Decisions: [03-design/adr/](03-design/adr/).

- **Auth.** bcrypt password hashes (8+ characters with a letter and a digit) and 12-hour HS256 JWTs carrying a token version, so a password change, reset, deactivation, role change or "sign out everywhere" ends sessions at once. Eight failed sign-ins lock the username/IP pair for 10 minutes. No cookies: the browser only talks to its own origin.
- **Generic modules.** About 35 resources are defined once in `apps/api/src/modules/resources/resource.definitions.ts`:
  - Each definition holds its fields, validation, read/write roles, row scope, filters and in-use checks.
  - The web app reads `/api/meta` and builds the list screens and forms from it.
  - Adding a field takes one line.
- **Payments.** Idempotency keys, a per-school receipt counter, row locks and an admin-only reversal log ([ADR-0007](03-design/adr/0007-payment-idempotency-and-reversal.md)).
- **Apps.** `apps/flutter` wraps the live website for desktop and Android; releases are built from `app-v*` tags. The older Capacitor shells are kept in `legacy/` for reference only.
- **Operations.** `/api/health` (liveness), `/api/health/ready` (database), `X-Request-Id` on every response, OpenAPI contract at `/api/docs/openapi.yaml`.
- **Design system (Crimson Noir layout, grass-green palette).** One set of `--cn-*` CSS tokens in `styles/tokens.css`. The older token names map onto them, so every screen follows:
  - A dark-first look: near-black `#050303` background, a grass-green brand accent (`#4FC34A`, deep `#13521F` glows), and teal `#3FB9A5` for status.
  - Red (`--cn-danger`, `#EA2845`) is reserved for errors, deletes and absences, so it never reads as the brand colour.
  - Type (public pages): Manrope for headings and UI (display weight 500, tight tracking) and Geist Mono for body copy, metadata and `{ EYEBROWS }`.
  - Signed-in dashboard (`styles/dashboard.css`, scoped to `.app`): Inter for all UI text with tabular numbers; Geist Mono only for codes and keyboard hints; sentence-case labels; plain surfaces with 1px borders; colour for state, not decoration; compact tables with sticky headers and right-aligned amounts.
  - Shapes: 20px radius on cards, buttons and nav; 32px rounded green-glow panels with film grain for heroes. CTAs are white blocks next to a ghost link.
  - Motion (`lib/cn-motion.js`, `styles/effects.css`):
    - blur-in reveals and staggered screen entrances;
    - scroll-lit headline words;
    - typing eyebrows;
    - a cursor spotlight on cards.
    All of it is turned off under `prefers-reduced-motion`.
  - Charts use green, grey and amber series with one axis, fixed series order, a legend and a table view.
  - Printed documents (challans, result cards, slips) keep light ink-on-paper tokens scoped to `.doc`.
- **Appearance (light / dark mode and accent colour).**
  - Everyone can switch mode and accent from the appearance menu (`components/ThemeMenu.jsx`). It sits in the dashboard top bar, the public nav and the login page.
  - **Modes:** Light, Dark (the default) and System, which follows the device setting.
  - **Accents:** Grass (the default), Crimson, Ocean, Violet and Amber.
  - **How it works:**
    - The choice is a device preference saved in `localStorage` (`taleem360.theme`). It is never sent to the API and holds no school or user data.
    - `lib/theme-boot.js` applies `data-theme` and `data-accent` to `<html>` before the first paint, so pages don't flash, and only ever writes whitelisted values. `lib/theme.js` keeps open tabs in sync.
    - `styles/tokens.css` has three layers: fixed tokens, accent sets (five raw colours each, with every glow, gradient, tint and chart colour derived through `color-mix()`), and dark/light ink sets.
    - Brand panels (heroes, highlight cards) stay "dark islands" with white type in light mode.
    - Red stays reserved for errors and absences in every accent.
    - Printed documents always use the light ink.
  - Tests: `apps/web/test/theme.test.mjs`. Run `npm test` in `apps/web`, or `npm test` at the root, which runs the API and web suites.

## 7. Non-functional

- **Low bandwidth.** The app is about 100 KB gzipped plus lazy-loaded pages, the PWA caches its shell offline, and the API returns compact JSON.
- **Backups.** Neon keeps point-in-time history; the superadmin can download every table as compressed JSON (`GET /api/admin/backup`).
- **Privacy.** Parents and students cannot reach other families' records, which is enforced server-side and tested. Logins are audited.
- **Reliability.** Every multi-row write runs in a transaction, for example challan generation, payroll, promotion and attendance.

## 8. Roadmap (not in this release)

| Item | Why it is deferred |
|---|---|
| Real SMS / WhatsApp gateway (e.g. Jazz/Telenor bulk SMS, WhatsApp Cloud API) | Needs the school's gateway account and keys; the sending code is isolated so it can be plugged in |
| Raast QR on challans and automatic 1Bill/Kuickpay reconciliation | Needs a bank / aggregator agreement and its callback or file format |
| BS credit-hour semester engine with CGPA transcripts | Current BS support covers GPA grading of exams; semester registration is a larger module |
| Multi-campus / multi-shift per school | Each campus registers as its own school today |
| BISE registration export, question-paper generator, early-warning alerts | Listed as differentiators in the survey; planned next |
| Push notifications in the apps | Needs Firebase / APNs credentials |
| Two-factor sign-in, online admission form, Urdu interface, offline attendance | See [07-maintenance/roadmap.md](07-maintenance/roadmap.md) |
