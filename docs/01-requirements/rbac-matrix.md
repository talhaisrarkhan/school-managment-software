# Role-Based Access Control (RBAC) Matrix

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |
| Source of truth | `apps/api/src/modules/resources/resource.definitions.ts` and the `@Roles(...)` decorators in each controller |

This matrix is generated from the code. If they ever disagree, the code wins and this file is regenerated. The security test suite checks that every private route refuses anonymous calls and that a teacher cannot reach admin, finance or platform endpoints ([SEC-RBAC-01](SRS.md#41-security-sec)).

**Legend:** `RW` read and write · `R` read only · blank: no access. Role abbreviations: SA = `superadmin`, Adm = `admin`, Prn = `principal`, Tch = `teacher`, Acc = `accountant`, Lib = `librarian`, Rec = `receptionist`, Trn = `transport`, Wdn = `warden`, Stu = `student`, Par = `parent`.

The superadmin manages schools, not their records: it has no access to a school's management data except the audit log and the full backup ([PLT-006](SRS.md#31-platform-and-marketplace-plt)).

## 1. Generic modules (`/api/r/{resource}`)

| Resource | SA | Adm | Prn | Tch | Acc | Lib | Rec | Trn | Wdn | Stu | Par | Row scope |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `academic_sessions` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `classes` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `sections` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `subjects` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `allocations` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `timetable` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `staff` |  | RW | RW |  | R |  |  |  |  |  |  |  |
| `parents` |  | RW | RW |  | R |  | RW |  |  |  |  |  |
| `students` |  | RW | RW | R | R | R | RW | R | R |  |  | teacher: own sections; transport: students on routes; warden: residents |
| `users` |  | RW |  |  |  |  |  |  |  |  |  |  |
| `fee_heads` |  | RW | R |  | RW |  |  |  |  |  |  |  |
| `fee_structures` |  | RW | R |  | RW |  | R |  |  |  |  |  |
| `expenses` |  | RW | R |  | RW |  |  |  |  |  |  |  |
| `income` |  | RW | R |  | RW |  |  |  |  |  |  |  |
| `books` |  | RW | RW | R | R | RW | R | R | R | R | R |  |
| `book_issues` |  | R | R |  |  | R |  |  |  |  |  |  |
| `vehicles` |  | RW | RW |  | R |  |  | RW |  |  |  |  |
| `routes` |  | RW | RW |  | R |  | R | RW |  |  |  |  |
| `hostels` |  | RW | RW |  | R |  |  |  | RW |  |  |  |
| `hostel_rooms` |  | RW | RW |  | R |  |  |  | RW |  |  |  |
| `enquiries` |  | RW | RW |  |  |  | RW |  |  |  |  |  |
| `visitors` |  | RW | RW |  |  |  | RW |  |  |  |  |  |
| `complaints` |  | RW | RW |  |  |  | RW |  |  |  |  |  |
| `notices` |  | RW | RW | R | R | R | RW | R | R |  |  |  |
| `events` |  | RW | RW | R | R | R | R | R | R | R | R |  |
| `exams` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `exam_schedule` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `homework` |  | RW | RW | RW |  |  |  |  |  |  |  | teacher: own sections |
| `leave_requests` |  | R | R |  |  |  |  |  |  |  |  |  |
| `sms_log` |  | R | R |  | R |  | R |  |  |  |  |  |
| `inventory_items` |  | RW | RW |  | RW |  |  |  |  |  |  |  |
| `grading_scales` |  | RW | RW | R | R | R | R | R | R |  |  |  |
| `certificates` |  | R | R |  |  |  | R |  |  |  |  |  |
| `audit_log` | R | R |  |  |  |  |  |  |  |  |  | admin: own school; superadmin: all |

Read-only resources (`book_issues`, `leave_requests`, `sms_log`, `certificates`, `audit_log`) are written only by their workflow endpoints below.

## 2. Workflow endpoints

| Action | Endpoint | SA | Adm | Prn | Tch | Acc | Lib | Rec | Trn | Wdn | Stu | Par |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Settings: read | `GET /settings` |  | ✔ | ✔ |  | ✔ |  |  |  |  |  |  |
| Settings: change | `PUT /settings` |  | ✔ |  |  |  |  |  |  |  |  |  |
| Reset a password, generate logins | `POST /users/…` |  | ✔ |  |  |  |  |  |  |  |  |  |
| Full backup | `GET /admin/backup` | ✔ |  |  |  |  |  |  |  |  |  |  |
| Admission | `POST /admissions` |  | ✔ | ✔ |  |  |  | ✔ |  |  |  |  |
| Promote students | `POST /students/promote` |  | ✔ | ✔ |  |  |  |  |  |  |  |  |
| ID cards | `GET /students/cards` |  | ✔ | ✔ | ✔ |  |  | ✔ |  |  |  |  |
| Certificates | `POST /certificates` |  | ✔ | ✔ |  |  |  | ✔ |  |  |  |  |
| Student attendance | `GET/POST /attendance/sheet` |  | ✔ | ✔ | ✔ |  |  |  |  |  |  |  |
| Staff attendance | `GET/POST /attendance/staff` |  | ✔ | ✔ |  |  |  |  |  |  |  |  |
| Marks entry | `GET/POST /marks/sheet` |  | ✔ | ✔ | ✔ |  |  |  |  |  |  |  |
| Publish exam | `POST /exams/{id}/publish` |  | ✔ | ✔ |  |  |  |  |  |  |  |  |
| Generate challans | `POST /fees/generate` |  | ✔ |  |  | ✔ |  |  |  |  |  |  |
| List challans, collection, summary | `GET /fees/invoices, /fees/collection, /fees/summary` |  | ✔ | ✔ |  | ✔ |  |  |  |  |  |  |
| Record payment, cancel challan, remind defaulters | `POST /fees/invoices/{id}/pay …` |  | ✔ |  |  | ✔ |  |  |  |  |  |  |
| Reverse a payment | `POST /fees/receipt/{no}/reverse` |  | ✔ |  |  |  |  |  |  |  |  |  |
| Defaulters | `GET /fees/defaulters` |  | ✔ | ✔ |  | ✔ |  | ✔ |  |  |  |  |
| Library issue/return | `POST /library/…` |  | ✔ | ✔ |  |  | ✔ |  |  |  |  |  |
| Generate, edit, pay payroll | `POST/PUT /payroll…` |  | ✔ |  |  | ✔ |  |  |  |  |  |  |
| View payroll | `GET /payroll` |  | ✔ | ✔ |  | ✔ |  |  |  |  |  |  |
| Own payslips | `GET /me/payslips` |  | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |  |  |
| Send SMS | `POST /sms/send` |  | ✔ | ✔ |  |  |  | ✔ |  |  |  |  |
| Review leave | `POST /leaves/{id}/review` |  | ✔ | ✔ |  |  |  |  |  |  |  |  |
| Apply for leave | `POST /leaves` |  | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Portal | `GET /portal/…` |  |  |  |  |  |  |  |  |  | ✔ | ✔ |
| Reports overview | `GET /reports/overview` |  | ✔ | ✔ |  | ✔ |  |  |  |  |  |  |
| Marketplace enquiries to the school | `GET/PUT /school-inquiries` |  | ✔ | ✔ |  |  |  | ✔ |  |  |  |  |
| Platform: schools, approvals, enquiries, analytics | `/superadmin/…` | ✔ |  |  |  |  |  |  |  |  |  |  |

Row-level rules in workflows: a teacher works only in sections they teach or are class teacher of (attendance, marks, homework); a parent or student only sees their own children; a payslip is visible to its staff member and to finance roles.

## 3. Segregation of duties

| Control | Why |
|---|---|
| Accountant records payments, only admin reverses them | A cashier cannot hide money by reversing their own receipt ([FEE-013](SRS.md#37-fees-fee)) |
| Only admin manages users and roles; an admin cannot create a superadmin or change their own role | Privilege escalation |
| SLC with dues needs an admin override, which is audited | Dues policy |
| Principal reviews leave; staff cannot approve their own | Payroll integrity |
| Superadmin cannot read school records | Tenant privacy |
