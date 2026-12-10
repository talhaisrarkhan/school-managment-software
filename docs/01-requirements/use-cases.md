# Use Cases

| | |
|---|---|
| Phase | 1: Requirements |
| Version | 2.2 |
| Date | 2026-12-09 |

Each use case lists the main flow, the alternative and error flows, and the requirements it covers. Diagrams use Mermaid.

## Overview

```mermaid
flowchart LR
  V([Visitor]) --> UC1[UC-01 Find and contact a school]
  SchoolAdmin([School admin]) --> UC2[UC-02 Register a school]
  SA([Superadmin]) --> UC3[UC-03 Approve a school]
  Rec([Front office]) --> UC4[UC-04 Admit a student]
  T([Teacher]) --> UC5[UC-05 Mark attendance]
  T --> UC6[UC-06 Enter marks]
  P([Principal]) --> UC7[UC-07 Publish results]
  Acc([Accountant]) --> UC8[UC-08 Generate challans]
  Acc --> UC9[UC-09 Collect a payment]
  SchoolAdmin --> UC10[UC-10 Reverse a payment]
  Acc --> UC11[UC-11 Run payroll]
  Staff([Staff]) --> UC12[UC-12 Apply for and review leave]
  P --> UC12
  Lib([Librarian]) --> UC13[UC-13 Issue and return a book]
  Par([Parent]) --> UC14[UC-14 Follow a child]
  Rec --> UC15[UC-15 Issue a leaving certificate]
  Any([Any user]) --> UC16[UC-16 Change password / sign out everywhere]
```

---

### UC-01 Find and contact a school
- **Actor:** visitor. **Pre:** none. **Covers:** PLT-001..003.
- **Main flow:** 1) Visitor opens `/` and filters by city and level. 2) Opens a school page. 3) Fills the contact form. 4) The school's enquiries list and the superadmin see the enquiry.
- **Alternatives:** 3a) Unclaimed directory listing: the form is not offered; the visitor uses phone/WhatsApp links.
- **Errors:** invalid phone or short message → field errors; more than 15 sends a minute → 429.

### UC-02 Register a school
- **Actor:** school admin (not yet a user). **Covers:** PLT-004, AUTH-006.
- **Main flow:** fills `/signup` with school profile and admin login → status Pending → sees "awaiting approval".
- **Errors:** weak password → "At least 8 characters, with a letter and a number"; username taken → 409; 8 a minute limit.

### UC-03 Approve a school
- **Actor:** superadmin. **Covers:** PLT-005.
- **Main flow:** opens *Schools & Approvals* → reviews → Approve → admin login becomes active, default fee heads are created, the school appears on the marketplace.
- **Alternatives:** Reject with a reason (the applicant sees it at sign-in); Suspend (sessions end, listing hidden); Delete (all data removed).

### UC-04 Admit a student
- **Actor:** front office or management. **Covers:** ADM-001..005.
- **Main flow:** 1) *New Admission*. 2) Enter student, B-Form, class/section, concession. 3) Enter father CNIC → existing parent found or new one created. 4) Save → admission number, optional logins.
- **Errors:** section full → "Class 5 – A is full (40 of 40 seats taken)…"; invalid CNIC/mobile → field error.

### UC-05 Mark attendance
- **Actor:** teacher. **Covers:** ATT-001..004.
- **Main flow:** picks own section and today → marks P/A/L/Late → Save → parents of newly absent students get one SMS each.
- **Alternatives:** re-save after a correction: no repeat SMS for students already absent.
- **Errors:** another teacher's section → 403; future date → 400; holiday → warning shown.

### UC-06 Enter marks
- **Actor:** teacher. **Covers:** EXM-002, EXM-004.
- **Main flow:** chooses exam, section, then a subject from the list of subjects they teach → enters marks/absent → Save.
- **Errors:** marks out of range → per-student errors; exam published → locked for teachers.

### UC-07 Publish results
- **Actor:** principal. **Covers:** EXM-003, EXM-005, EXM-006.
- **Main flow:** checks the tabulation sheet → Publish → parents see results; DMCs printable.

### UC-08 Generate challans
- **Actor:** accountant. **Covers:** FEE-002..005, LIB-005.
- **Main flow:** chooses month, due date and classes → Preview → Generate → challans with arrears, concessions, library fines (if enabled) and consumer numbers.
- **Alternatives:** a challan already exists for the month → that student is skipped.

### UC-09 Collect a payment
- **Actor:** accountant. **Covers:** FEE-006, FEE-007, FEE-011, FEE-012.
- **Main flow:** opens the challan → Record payment (amount, method, reference, date) → receipt printed.
- **Alternatives:** the network drops and the cashier presses Save again → the same `Idempotency-Key` is sent → the first receipt is returned, nothing is recorded twice.
- **Errors:** amount above balance, future date → 400.

### UC-10 Reverse a payment
- **Actor:** admin. **Covers:** FEE-013, SEC-AUD-01.
- **Main flow:** opens the challan → Reverse on the receipt → enters reason → the payment moves to the reversal log, balance and status recalculated, audit entry written. The collection report lists it under "Reversed payments".
- **Errors:** accountant tries → 403; reason too short → 400; challan cancelled → 400.

### UC-11 Run payroll
- **Actor:** accountant. **Covers:** HR-003, HR-004, HR-006.
- **Main flow:** Generate month → review/adjust slips → Pay all (or one) → staff see slips in *My Payslips*.

### UC-12 Apply for and review leave
- **Actors:** staff/student/parent, principal. **Covers:** HR-005, HR-006.
- **Main flow:** applicant submits dates and reason → principal approves → for staff, those days (not Sundays) become Leave in staff attendance.
- **Errors:** reviewing an already reviewed request → 400.

### UC-13 Issue and return a book
- **Actor:** librarian. **Covers:** LIB-002, LIB-003, LIB-005, LIB-006.
- **Main flow:** issue to an Active student → return late → fine worked out → billed on the next challan (or paid at the desk, by setting).
- **Errors:** no copies available; borrower Left/Graduated → 400.

### UC-14 Follow a child
- **Actor:** parent. **Covers:** PRT-001, PRT-002.
- **Main flow:** signs in → chooses a child → sees attendance calendar, homework, results (once published), challans, library.
- **Errors:** another family's child ID → 403/404.

### UC-15 Issue a leaving certificate
- **Actor:** front office. **Covers:** ADM-007.
- **Main flow:** chooses student and SLC → no dues → printed, student optionally marked Left.
- **Alternatives:** dues outstanding → refused; an admin may override, which is audited.

### UC-16 Change password / sign out everywhere
- **Actor:** any user. **Covers:** AUTH-006..008.
- **Main flow:** *My account* → current + new password → saved; other devices are signed out, this one stays signed in.
- **Alternative:** *Sign out everywhere* → confirm → every device including this one is signed out.
